'use client'

import { ArrowRight, Layers } from 'lucide-react'
import { Card } from '@/components/ui/card'
import { OptionChip } from '@/components/ui/OptionChip'
import { BUDGET_BLOCKS } from '@/lib/budget/blocks'
import type { PlanView } from '@/lib/budget/planView.types'
import { microClassName } from '@/lib/ui/microLabelStyle'
import { formatCurrency } from '@/lib/utils/formatters'
import type { Currency } from '@/lib/store/types'
import { blockColor, percentText } from '../chromeFormat'
import { useBudgetBuilderCopy } from '../useBuilderCopy'

export interface FreeCapsuleViewProps {
  /** Income not yet assigned; negative when over. */
  free: number
  income: number
  base: Currency
  balanced: boolean
  /** What is planned in total; the bar scales to the larger of this and income. */
  planned: number
  segments: readonly { key: string; amount: number; color: string }[]
  /** Omit to hide the "send to buffer" chip. */
  onToBuffer?: () => void
  /** A change to show under the figure, e.g. after a move: "was, now" in the base currency. */
  move?: { was: number; now: number }
}

/** The "left to assign" readout with no plan behind it: amber when under-assigned, green when balanced, red when over. */
export function FreeCapsuleView({ free, income, base, balanced, planned, segments, onToBuffer, move }: FreeCapsuleViewProps) {
  const c = useBudgetBuilderCopy().capsule
  const over = free < 0
  const tone = balanced ? 'var(--color-brand-green)' : over ? 'var(--color-brand-red-text)' : 'var(--color-brand-amber)'
  const pct = income > 0 ? (Math.abs(free) / income) * 100 : 0
  const denom = Math.max(income, planned) || 1
  return (
    <Card padding="md" className="sticky top-[calc(var(--app-header-h)+env(safe-area-inset-top,0px))] z-10 lg:top-[var(--app-header-h-lg)] flex flex-col gap-3 shadow-md">
      <div className="flex items-end justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-1">
          <span className={microClassName}>{c.left}</span>
          <span className="font-mono-numbers text-[28px] font-semibold leading-none tracking-[-0.02em]" style={{ color: tone }}>
            {formatCurrency(Math.abs(free), base, false)}
          </span>
          {move ? (
            <span dir="auto" className="font-mono-numbers flex items-center gap-1 text-xs text-[var(--color-brand-text-secondary)]">
              {formatCurrency(Math.abs(move.was), base, false)}
              <ArrowRight className="size-3 rtl:rotate-180" aria-hidden />
              {formatCurrency(Math.abs(move.now), base, false)}
            </span>
          ) : null}
        </div>
        <span className="text-end text-xs font-semibold" style={{ color: tone }}>
          {balanced ? c.balanced : over ? c.overBy(percentText(pct)) : c.notPlanned(percentText(pct))}
        </span>
      </div>
      <div className="flex h-2.5 gap-0.5 overflow-hidden rounded-md bg-[var(--color-brand-elevated)]">
        {segments.map((x) => (
          <span key={x.key} className="block h-full rounded" style={{ width: `${(x.amount / denom) * 100}%`, background: x.color }} />
        ))}
      </div>
      {free > 0 && onToBuffer ? (
        <OptionChip as="trigger" size="md" surface="card" onClick={onToBuffer}>
          <Layers aria-hidden />
          {c.toBuffer}
        </OptionChip>
      ) : null}
    </Card>
  )
}

/** Sticky "left to assign" readout of a plan: amber when under-assigned, green when balanced, red when over. */
export function FreeCapsule({ view, onToBuffer }: { view: PlanView; onToBuffer?: () => void }) {
  return (
    <FreeCapsuleView
      free={view.free}
      income={view.income}
      base={view.base}
      balanced={view.balanced}
      planned={view.flow.reduce((s, x) => s + x.amount, 0)}
      segments={BUDGET_BLOCKS.map((b) => ({ key: b, amount: view.totals[b], color: blockColor(b) }))}
      onToBuffer={onToBuffer}
    />
  )
}
