import { api } from '@/shared/api'
import type { Category, Kind, Transaction } from '@/shared/api/contracts'
import { keepPreviousData, useInfiniteQuery } from '@tanstack/react-query'

export const historyKey = ['transactions'] as const
const pageSize = 5

type HistoryPage = { items: Transaction[]; has_more: boolean }

export function useTransactionHistory(category: Category | '', kind: Kind | '') {
  return useInfiniteQuery({
    queryKey: [...historyKey, category, kind],
    initialPageParam: 0,
    placeholderData: keepPreviousData,
    queryFn: ({ pageParam, signal }) => {
      const params = new URLSearchParams({ offset: String(pageParam), limit: String(pageSize) })
      if (category) params.set('category', category)
      if (kind) params.set('kind', kind)
      return api<HistoryPage>(`/transactions?${params}`, { signal })
    },
    getNextPageParam: (lastPage, _, offset) =>
      lastPage.has_more ? offset + lastPage.items.length : undefined,
  })
}
