'use client'

import { Card } from '@/components/ui/card'
import { PromptBanner } from '@/components/ui/PromptBanner'
import { effectLabel } from '@/lib/planner/review/text'
import type { Loose, Plan } from '@/lib/planner/types'
import { LearningNote } from '../LearningNote'
import { Kv } from './ReviewFold'
import { ReviewSheet } from './ReviewSheet'
import type { PlannerWords } from './usePlannerCopy'

export interface PricesUpdatedSheetProps {
  open: boolean
  onClose: () => void
  words: PlannerWords
  plan: Plan
  /** `reopenPlan(...).prices`: what moved between the market the plan was made on and today's. */
  prices: Loose | null
  /** The day the plan's own market was cut. */
  madeOn: string
}

/** Later prices: what each would change in the plan, and a choice between keeping this version and making a new one. */
export function PricesUpdatedSheet({ open, onClose, words, plan, prices, madeOn }: PricesUpdatedSheetProps) {
  if (!open || !prices) return <ReviewSheet open={false} onClose={onClose} title="" data="prices">{null}</ReviewSheet>
  const f = (x: number) => words.money(x, plan.cur)
  const material = (prices.effects as Loose[]).filter((e) => e.change !== 0)
  const infl = prices.inflation as { latest: number | null; low: number; high: number } | null
  return (
    <ReviewSheet open onClose={onClose} title={words.t('plan.prices_updated_on_a', { a: words.dayY(prices.date) })} closeLabel={words.t('plan.close')} data="prices">
      <p className="text-sm text-[var(--color-brand-text-secondary)]">{words.t('plan.your_plan_was_made_with', { a: words.dayY(madeOn) })}</p>
      <LearningNote why={words.t('learn.prices_why')}>{words.t('learn.prices_line')}</LearningNote>
      {material.length ? (
        <>
          <h3 className="text-xs font-semibold uppercase tracking-wide text-[var(--color-brand-text-secondary)]">{words.t('plan.what_changes_in_your_plan')}</h3>
          <Card padding="md" className="flex flex-col gap-2">{material.map((e) => <Kv key={String(e.what)} label={effectLabel(words, e.what)}>{f(e.before)} → {f(e.after)}</Kv>)}</Card>
        </>
      ) : <Card padding="md"><p className="text-xs text-[var(--color-brand-text-secondary)]">{words.t('plan.html_nothing_in_your_plan_depends')}</p></Card>}
      {material.length && plan.n.goldNote ? <p className="text-xs text-[var(--color-brand-text-secondary)]">{words.eng(plan.n.goldNote.strings, plan.n.goldNote.text)}</p> : null}
      {prices.replanPrompt && infl && infl.latest !== null ? (
        <PromptBanner tone="warning" title={words.t('plan.prices_are_rising_faster_than')} description={words.t('plan.the_latest_reading_is_a', { a: words.pct(infl.latest), b: words.pct(infl.low), c: words.pct(infl.high) })} />
      ) : null}
    </ReviewSheet>
  )
}
