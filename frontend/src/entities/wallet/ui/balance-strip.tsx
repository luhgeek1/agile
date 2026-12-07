import type { AppState } from '@/shared/api/contracts'
import { money } from '@/shared/lib/money'

import { categories, categoryKeys } from '../model/categories'
import { Mascot } from './mascot'

export function BalanceStrip({ state }: { state: AppState }) {
  return (
    <div className="balance-strip">
      {categoryKeys.map((category) => (
        <div className={category} key={category}>
          <Mascot category={category} />
          <span>{categories[category].title}</span>
          <strong>{money(state.balances[category])}</strong>
        </div>
      ))}
    </div>
  )
}
