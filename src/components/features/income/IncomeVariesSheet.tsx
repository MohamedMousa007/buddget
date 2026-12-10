'use client'

import { useState } from 'react'
import { Gift, Pause, TrendingUp, type LucideIcon } from 'lucide-react'
import { AmountField } from '@/components/ui/AmountField'
import { Button } from '@/components/ui/button'
import { PickerSheet } from '@/components/ui/PickerSheet'
import { SelectableCard } from '@/components/ui/SelectableCard'
import { useTourCopy } from '@/lib/i18n/tourCopy'
import { useFinanceStore } from '@/lib/store/useFinanceStore'
import type { IncomeVaries, IncomeVariesKind } from '@/lib/store/types'
import { cn } from '@/lib/utils'

const KINDS: readonly [IncomeVariesKind, LucideIcon][] = [
  ['varies', TrendingUp],
  ['not_earning', Pause],
  ['supported', Gift],
]

/** "What's your income like?": for someone with no fixed payday. Picks a kind and an optional rough monthly average; saves nothing itself. */
export function IncomeVariesSheet({ open, initial, onClose, onDone }: {
  open: boolean
  initial?: IncomeVaries
  onClose: () => void
  onDone: (choice: IncomeVaries) => void
}) {
  const c = useTourCopy().varies
  const base = useFinanceStore((s) => s.settings.baseCurrency)
  const [kind, setKind] = useState<IncomeVariesKind>(initial?.kind ?? 'varies')
  const [average, setAverage] = useState(initial?.average ? String(initial.average) : '')
  const done = () => {
    const n = Number(average)
    onDone(n > 0 ? { kind, average: n } : { kind })
  }

  return (
    <PickerSheet open={open} onClose={onClose} title={c.title} footer={<Button size="cta-block" onClick={done}>{c.cta}</Button>}>
      <div role="radiogroup" aria-label={c.title} className="flex flex-col gap-2">
        {KINDS.map(([k, Icon]) => {
          const on = kind === k
          return (
            <SelectableCard key={k} selected={on} onClick={() => setKind(k)} className="min-h-16">
              <span aria-hidden className={cn('flex size-10 shrink-0 items-center justify-center rounded-xl bg-[var(--color-brand-card)]', on ? 'text-[var(--color-brand-primary-ink)]' : 'text-[var(--color-brand-text-secondary)]')}>
                <Icon className="size-5" />
              </span>
              <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                <span className="text-[0.9375rem] font-semibold text-[var(--color-brand-text-primary)]">{c.options[k].title}</span>
                <span className="text-[0.78125rem] text-[var(--color-brand-text-secondary)]">{c.options[k].sub}</span>
              </span>
            </SelectableCard>
          )
        })}
      </div>
      <div>
        <p className="mb-2 px-1 text-[0.8125rem] font-semibold text-[var(--color-brand-text-secondary)]">{c.average}</p>
        <AmountField value={average} onChange={setAverage} currency={base} grouped placeholder={c.placeholder} aria-label={c.average} />
        <Button variant="link" size="touch" className="px-1 font-semibold text-[var(--color-brand-primary-ink)]" onClick={() => onDone({ kind })}>{c.rather}</Button>
      </div>
    </PickerSheet>
  )
}
