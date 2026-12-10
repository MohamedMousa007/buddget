'use client'

import { ArrowRight, CalendarDays } from 'lucide-react'
import { ModalShell } from '@/components/modals/ModalShell'
import { V3SheetHeader } from '@/components/features/savings-v3/V3SheetHeader'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { inlineMoney } from '@/components/features/budget/chromeFormat'
import { knownFloor, rowUnknown, type PlanSummary } from '@/lib/budget/planSummary'
import type { BudgetPlan, Currency } from '@/lib/store/types'
import { percentText } from '../chromeFormat'
import { useBudgetDeckCopy } from '../useDeckCopy'

export interface ActivateSheetProps {
  open: boolean
  plan: BudgetPlan | null
  current: BudgetPlan | null
  next: PlanSummary | null
  now: PlanSummary | null
  base: Currency
  /** Month the plan takes over from, already formatted ("October"). */
  monthLabel: string
  onConfirm: () => void
  onClose: () => void
}

type Tone = 'good' | 'neutral' | 'warn'

/** Confirm a switch: current versus new on three numbers, and what it means for past months. */
export function ActivateSheet({ open, plan, current, next, now, base, monthLabel, onConfirm, onClose }: ActivateSheetProps) {
  const c = useBudgetDeckCopy().activate
  const money = (n: number) => inlineMoney(n, base)

  const rows =
    next && now
      ? [
          {
            key: 'savingsRate' as const,
            label: c.rows.savingsRate,
            from: percentText(now.savingsRate),
            to: percentText(next.savingsRate),
            note: delta(next.savingsRate - now.savingsRate, 0.5, (n) => c.pointsMore(String(Math.round(n))), (n) => c.pointsLess(String(Math.round(n)))),
            tone: tone(next.savingsRate - now.savingsRate, true),
          },
          {
            key: 'everyday' as const,
            label: c.rows.everyday,
            from: money(now.everyday),
            to: money(next.everyday),
            note: delta(next.everyday - now.everyday, 1, (n) => c.moreToSpend(money(n)), (n) => c.lessToSpend(money(n))),
            tone: 'neutral' as Tone,
          },
          {
            key: 'extraPayoff' as const,
            label: c.rows.extraPayoff,
            from: money(now.extraPayoff),
            to: money(next.extraPayoff),
            note: delta(next.extraPayoff - now.extraPayoff, 1, (n) => c.more(money(n)), (n) => c.less(money(n))),
            tone: tone(next.extraPayoff - now.extraPayoff, true),
          },
        ]
      : []
  // A plan with amounts it never learned (skipped answers) has no honest figure on a row they feed: the everyday spending
  // itself, and the savings rate and extra payoff, which are what the missing amounts leave over. That side reads "not
  // known" and the row claims no change. Everyday spending the plan does hold lines for shows as a floor ("At least ...").
  const unknownText = (s: PlanSummary | null, key: (typeof rows)[number]['key']) => {
    const floor = knownFloor(s, key)
    return floor === null ? c.unknown : c.atLeast(money(floor))
  }
  const shown = rows.map((r) => {
    const from = rowUnknown(now, r.key)
    const to = rowUnknown(next, r.key)
    return from || to ? { ...r, from: from ? unknownText(now, r.key) : r.from, to: to ? unknownText(next, r.key) : r.to, note: c.unknownNote, tone: 'neutral' as Tone } : r
  })

  function delta(diff: number, min: number, up: (n: number) => string, down: (n: number) => string) {
    return Math.abs(diff) < min ? c.same : diff > 0 ? up(diff) : down(-diff)
  }
  function tone(diff: number, positiveIsGood: boolean): Tone {
    if (Math.abs(diff) < 0.5) return 'neutral'
    return diff > 0 === positiveIsGood ? 'good' : 'warn'
  }
  const toneClass: Record<Tone, string> = {
    good: 'text-[var(--color-brand-green)]',
    warn: 'text-[var(--color-brand-amber)]',
    neutral: 'text-[var(--color-brand-text-secondary)]',
  }

  return (
    <ModalShell open={open && !!plan} onBackdropClick={onClose} padContent>
      {plan ? (
        <div className="flex flex-col gap-4">
          <V3SheetHeader title={c.title(plan.name)} onClose={onClose} />
          <Card variant="elevated" padding="none" divide className="overflow-hidden">
            <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 px-4 py-2 text-[0.625rem] font-semibold uppercase tracking-wider text-[var(--color-brand-text-muted)]">
              <span className="truncate">{current ? c.activeNow : ''}</span>
              <span />
              <span className="truncate text-end">{plan.name}</span>
            </div>
            {shown.map((r) => (
              <div key={r.label} className="px-4 py-3">
                <p className="text-xs text-[var(--color-brand-text-secondary)]">{r.label}</p>
                <div className="mt-1 grid grid-cols-[1fr_auto_1fr] items-center gap-2">
                  <span className="font-mono-numbers text-lg font-semibold text-[var(--color-brand-text-primary)]">{r.from}</span>
                  <ArrowRight className="size-4 rtl:rotate-180 text-[var(--color-brand-text-muted)]" aria-hidden />
                  <span className={`text-end font-mono-numbers text-lg font-semibold ${toneClass[r.tone]}`}>{r.to}</span>
                </div>
                <p className={`mt-0.5 text-end text-xs ${toneClass[r.tone]}`}>{r.note}</p>
              </div>
            ))}
          </Card>
          <div className="flex gap-3 rounded-2xl bg-[var(--color-brand-primary-soft)] p-3.5">
            <CalendarDays className="mt-0.5 size-4 shrink-0 text-[var(--color-brand-primary-ink)]" aria-hidden />
            <div>
              <p className="text-sm font-semibold text-[var(--color-brand-text-primary)]">{c.noteTitle}</p>
              <p className="text-sm text-[var(--color-brand-text-secondary)]">{c.noteBody(monthLabel)}</p>
            </div>
          </div>
          <p className="text-xs text-[var(--color-brand-text-muted)]">{c.hint}</p>
          <div className="sheet-cta flex flex-col gap-2">
            <Button size="cta-block" onClick={() => { onConfirm(); onClose() }}>{c.confirm}</Button>
            <Button size="cta-block" variant="outline" onClick={onClose}>{c.cancel}</Button>
          </div>
        </div>
      ) : null}
    </ModalShell>
  )
}
