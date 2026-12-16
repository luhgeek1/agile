'use client'

import { stateKey } from '@/entities/demo-session'
import { historyKey } from '@/entities/transaction'
import { useSave } from '@/shared/api'
import { Button, Card, Confirm, FieldError, Page, PageHeading } from '@/shared/ui'
import { useProduct } from '@/widgets/product-shell'
import { Info, Leaf, RotateCcw, ShieldCheck } from 'lucide-react'
import { toast } from 'sonner'

export function SettingsPage() {
  const { state } = useProduct()
  const reset = useSave<{ seeded: boolean }>('/demo/reset', { invalidate: [stateKey, historyKey] })
  const resetDemo = async (seeded: boolean) => {
    try {
      await reset.mutateAsync({ seeded })
      toast.success(seeded ? 'Пример восстановлен' : 'Копилка теперь пуста')
    } catch {
      /* shown inline */
    }
  }
  return (
    <Page>
      <PageHeading
        title="Справка и настройки"
        description="Здесь можно узнать, как работает копилка, и начать заново."
      />
      <div className="settings-layout">
        <div>
          <Card>
            <h2>
              <Info size={23} />
              Как это работает
            </h2>
            <div className="faq">
              <details open>
                <summary>Где лежат деньги?</summary>
                <p>
                  Деньги лежат в твоей настоящей копилке. Здесь ты записываешь, сколько положил или
                  взял. В демо можно попробовать на учебных суммах.
                </p>
              </details>
              <details>
                <summary>Сколько я накопил на мечту?</summary>
                <p>
                  Посмотри, сколько в отсеке «Коплю». Если отложил 50 ₽ на книгу за 100 ₽, ты уже на
                  полпути.
                </p>
              </details>
              <details>
                <summary>Сохранятся ли мои действия?</summary>
                <p>
                  Да. Ты можешь вернуться в эту копилку из того же браузера в течение 30 дней. В
                  другом браузере или после удаления cookie откроется отдельная копилка.
                </p>
              </details>
              <details>
                <summary>Кто видит данные?</summary>
                <p>
                  Копилку видит тот, кто откроет её в этом браузере. Пиши в заметках только о
                  покупках и планах. Имя, адрес и телефон лучше оставить в секрете.
                </p>
              </details>
              <details>
                <summary>Что делать, если запись не сохранилась?</summary>
                <p>Проверь интернет и ещё раз нажми «Сохранить действие».</p>
              </details>
            </div>
          </Card>
          <Card className="about-card">
            <Leaf size={25} />
            <div>
              <h2>Коплю — Трачу — Помогаю</h2>
              <p>Учебный прототип по материалам «Умной копилки» НЦФГ.</p>
            </div>
          </Card>
        </div>
        <div>
          <Card className="demo-settings">
            <span className="tip-icon save">
              <ShieldCheck size={25} />
            </span>
            <h2>Твоя демо-копилка</h2>
            <p>
              Профиль «{state.nickname}» · Записей в копилке: {state.transaction_count}
            </p>
            <div className="settings-action">
              <h3>Вернуть пример</h3>
              <p>Снова появятся начальные суммы, цель и первое выполненное задание.</p>
              <Confirm
                trigger={
                  <Button variant="secondary" busy={reset.isPending}>
                    <RotateCcw size={18} />
                    Сбросить демо
                  </Button>
                }
                title="Вернуть начальный пример?"
                description="Записи, цель, выполненные задания и отзывы только этой демо-сессии будут заменены начальными. Это нельзя отменить."
                onConfirm={() => {
                  void resetDemo(true)
                }}
                busy={reset.isPending}
              />
            </div>
            <div className="settings-action">
              <h3>Попробовать с нуля</h3>
              <Confirm
                trigger={
                  <Button variant="ghost" busy={reset.isPending}>
                    Начать с пустой копилкой
                  </Button>
                }
                title="Начать с чистой копилки?"
                description="Все записи, цель, отметки заданий и отзывы только этой демо-сессии будут удалены. Отменить это действие нельзя."
                onConfirm={() => {
                  void resetDemo(false)
                }}
                busy={reset.isPending}
              />
            </div>
            <FieldError message={reset.error?.message} />
          </Card>
        </div>
      </div>
    </Page>
  )
}
