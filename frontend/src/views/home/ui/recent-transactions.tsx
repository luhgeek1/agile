'use client'

import type { Kind, Transaction } from '@/entities/transaction'
import { TransactionJournal } from '@/entities/transaction'
import { categories, categoryKeys, type Category } from '@/entities/wallet'
import { api } from '@/shared/api'
import { Button, Card, EmptyState, ErrorState, Loading, SegmentedControl } from '@/shared/ui'
import { useProduct } from '@/widgets/product-shell'
import { keepPreviousData, useInfiniteQuery } from '@tanstack/react-query'
import { ChevronDown, Plus } from 'lucide-react'
import { useSearchParams } from 'next/navigation'
import { useEffect, useRef } from 'react'

export function RecentTransactions() {
  const { add } = useProduct()
  const params = useSearchParams()
  const section = useRef<HTMLElement>(null)
  const list = useRef<HTMLDivElement>(null)
  const endOfList = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (window.location.hash === '#recent') {
      section.current?.scrollIntoView()
    }
  }, [])
  const category = categoryKeys.includes(params.get('category') as Category)
    ? params.get('category')!
    : ''
  const kind = ['deposit', 'withdraw', 'transfer'].includes(params.get('kind') as Kind)
    ? params.get('kind')!
    : ''
  const pageSize = 5
  const query = useInfiniteQuery({
    queryKey: ['transactions', category, kind],
    initialPageParam: 0,
    placeholderData: keepPreviousData,
    queryFn: ({ pageParam, signal }) =>
      api<{ items: Transaction[]; has_more: boolean }>(
        `/transactions?offset=${pageParam}&limit=${pageSize}${category ? `&category=${category}` : ''}${kind ? `&kind=${kind}` : ''}`,
        { signal },
      ),
    getNextPageParam: (lastPage, pages) =>
      lastPage.has_more ? pages.length * pageSize : undefined,
  })
  const changeFilter = (key: string, value: string) => {
    const next = new URLSearchParams(window.location.search)
    if (value) next.set(key, value)
    else next.delete(key)
    const search = next.toString()
    window.history.pushState(null, '', `/app${search ? `?${search}` : ''}#recent`)
  }
  const items = query.data?.pages.flatMap((p) => p.items) ?? []
  const { fetchNextPage, hasNextPage, isFetching, isPlaceholderData, isError } = query
  useEffect(() => {
    if (!hasNextPage || isFetching || isPlaceholderData || isError) return
    const root = list.current
    const end = endOfList.current
    if (!root || !end) return
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) void fetchNextPage({ cancelRefetch: false })
      },
      { root, rootMargin: '0px 0px 16px' },
    )
    observer.observe(end)
    return () => observer.disconnect()
  }, [category, kind, fetchNextPage, hasNextPage, isFetching, isPlaceholderData, isError])
  return (
    <section id="recent" className="home-recent" aria-labelledby="recent-title" ref={section}>
      <div className="section-heading home-panel-heading">
        <h2 id="recent-title">Последние шаги</h2>
        <label className="history-kind">
          <select
            aria-label="Тип операции"
            value={kind}
            onChange={(event) => changeFilter('kind', event.target.value)}
          >
            <option value="">Все действия</option>
            <option value="deposit">Пополнения</option>
            <option value="withdraw">Траты и помощь</option>
            <option value="transfer">Переносы</option>
          </select>
          <ChevronDown size={15} aria-hidden="true" />
        </label>
      </div>
      <Card className="history-card">
        <div className="history-filters">
          <SegmentedControl
            label="Отсек"
            value={category}
            onChange={(value) => changeFilter('category', value)}
            options={[
              { value: '', label: 'Все отсеки' },
              ...categoryKeys.map((value) => ({ value, label: categories[value].title })),
            ]}
          />
        </div>
        <p className="sr-only" role="status">
          {query.isPending || query.isFetchingNextPage
            ? 'Загружаем записи…'
            : query.isError
              ? 'Записи пока недоступны'
              : query.isPlaceholderData
                ? 'Обновляем записи…'
                : `Показано записей: ${items.length}`}
        </p>
        {query.isPending ? (
          <Loading />
        ) : query.isError && !query.isFetchNextPageError ? (
          <ErrorState
            message={query.error.message}
            retry={() => {
              void query.refetch()
            }}
          />
        ) : items.length ? (
          <div
            key={`${category}:${kind}`}
            ref={list}
            className="history-results"
            role="region"
            aria-label="Записи по операциям"
            tabIndex={0}
            aria-busy={isPlaceholderData || query.isFetchingNextPage}
          >
            <TransactionJournal items={items} />
            {hasNextPage && <div ref={endOfList} className="history-end" aria-hidden="true" />}
            {query.isFetchNextPageError && (
              <ErrorState
                message={query.error.message}
                retry={() => void fetchNextPage({ cancelRefetch: false })}
              />
            )}
          </div>
        ) : (
          <EmptyState
            title={category || kind ? 'Таких записей пока нет' : 'Записей пока нет'}
            description={
              category || kind
                ? 'Попробуй другие фильтры.'
                : 'Добавь первую запись о деньгах в копилке.'
            }
          >
            <Button onClick={() => add(category ? { category: category as Category } : {})}>
              <Plus size={19} />
              Добавить действие
            </Button>
            {(category || kind) && (
              <Button
                variant="ghost"
                onClick={() => window.history.pushState(null, '', '/app#recent')}
              >
                Сбросить фильтры
              </Button>
            )}
          </EmptyState>
        )}
      </Card>
    </section>
  )
}
