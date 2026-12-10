'use client'

import { Check } from 'lucide-react'
import { useTourProgress, isOwnPocket, tourRows, type TourRowState } from '@/hooks/useSetupProgress'
import { accountTitle } from '@/lib/accounts/accountTitle'
import { isSetUpAccount } from '@/lib/accounts/kinds'
import { useTourCopy, type TourCopy } from '@/lib/i18n/tourCopy'
import { useFinanceStore } from '@/lib/store/useFinanceStore'
import type { FinanceStore, TourRecord, TourStopId } from '@/lib/store/types'
import { cn } from '@/lib/utils'
import { BrandedPopup } from './BrandedPopup'

const names = (list: { name: string }[]) => list.slice(0, 2).map((x) => x.name).filter(Boolean).join(', ')

/** What a done stop holds, in a few words: the first two names it saved, or what it is. */
function heldLine(id: TourStopId, s: FinanceStore, held: TourCopy['done']['held'], tour: TourRecord | undefined): string {
  const named = (() => {
    switch (id) {
      case 'flow': return held.flow
      case 'sms': return held.sms
      case 'budget': return held.budget
      case 'accounts': return s.paymentMethods.filter(isSetUpAccount).slice(0, 2).map(accountTitle).join(', ')
      case 'income': return names(s.incomeSources.filter((i) => i.isRecurring))
      case 'subs': return names(s.subscriptions)
      case 'savings': return names(s.savingsAccounts.filter(isOwnPocket))
      case 'debts': return names(s.debts)
      case 'goals': return names(s.goals)
    }
  })()
  return named || (tour?.status[id] === 'none' ? held.none : held.done)
}

/** The finish line: one compact row per stop with what it holds; a skipped stop shows "Later" and does not count. */
export function TourDone({ onNext }: { onNext: () => void }) {
  const copy = useTourCopy()
  const progress = useTourProgress()
  const tour = useFinanceStore((s) => s.profile.financialProfile?.onboarding?.tour)
  const name = useFinanceStore((s) => s.profile.name?.split(' ')[0] ?? '')
  const store = useFinanceStore.getState()
  const rows = tourRows(progress, tour)
  const status = (id: TourStopId, state: TourRowState) => (state === 'done' ? heldLine(id, store, copy.done.held, tour) : copy.later)

  return (
    <BrandedPopup title={copy.done.title(name)} body={copy.done.body} size="full" mood="happy" primary={{ label: copy.done.start, onClick: onNext }}>
      <ul className="native-scroll min-h-0 w-full flex-1 overflow-y-auto px-5">
        {rows.map((r) => {
          const done = r.state === 'done'
          return (
            <li key={r.id} className="flex min-h-9 items-center gap-2.5 border-b border-[var(--color-brand-border)] py-1.5 text-[0.84375rem] last:border-b-0">
              <span
                className={cn(
                  'flex size-5 shrink-0 items-center justify-center rounded-full',
                  done ? 'bg-[var(--color-brand-green)] text-[var(--color-brand-on-primary)]' : 'border border-dashed border-[var(--color-brand-border-strong)]',
                )}
              >
                {done ? <Check className="size-3" strokeWidth={3} aria-hidden /> : null}
              </span>
              <span className="shrink-0 font-semibold">{copy.stops[r.id]}</span>
              <span dir="auto" className={cn('min-w-0 flex-1 truncate text-end', done ? 'text-[var(--color-brand-text-secondary)]' : 'text-[var(--color-brand-text-muted)]')}>
                {status(r.id, r.state)}
              </span>
            </li>
          )
        })}
      </ul>
    </BrandedPopup>
  )
}
