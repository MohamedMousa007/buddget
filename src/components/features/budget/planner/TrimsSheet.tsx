'use client'

import { useMemo } from 'react'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { SelectableCard } from '@/components/ui/SelectableCard'
import { chosenTrims, offeredTrims } from '@/lib/planner/review/choices'
import { stepParts } from '@/lib/planner/review/steps'
import { lineLabel, reachText, stepName } from '@/lib/planner/review/text'
import { planWithTrim } from '@/lib/planner/review/whatIfTrim'
import type { Loose, Plan, Profile, Scenario, Snapshot } from '@/lib/planner/types'
import { LearningNote } from '../LearningNote'
import { ReviewSheet } from './ReviewSheet'
import { StepBar } from './StepBar'
import type { PlannerWords } from './usePlannerCopy'

export interface TrimsSheetProps {
  open: boolean
  onClose: () => void
  words: PlannerWords
  plan: Plan
  read: { profile: Profile; market: Snapshot }
  chosen: Record<string, number>
  declined: readonly string[]
  onAccept: (lineId: string) => void
  onDecline: (lineId: string) => void
  /** Undoes an accepted trim, or brings a declined one back. */
  onUndo: (lineId: string) => void
  onScenario: (s: Scenario) => void
}

/** The trims Buddgy suggests (nothing you spend is changed until you accept one), what each would buy, and the three ways to run the month. */
export function TrimsSheet({ open, onClose, words, plan, read, chosen, declined, onAccept, onDecline, onUndo, onScenario }: TrimsSheetProps) {
  const offered = useMemo(() => (open ? offeredTrims(plan, declined, chosen) : []), [open, plan, declined, chosen])
  const after = useMemo(() => new Map(offered.map((tx) => [tx.lineId as string, stepParts(planWithTrim(read, plan, tx))])), [offered, read, plan])
  const f = (x: number) => words.money(x, plan.cur)
  const accepted = chosenTrims(plan, chosen)
  const lineName = (id: string) => { const l = plan.alloc.lines.find((x) => x.id === id); return l ? lineLabel(words, l) : words.t('build.a_line') }
  return (
    <ReviewSheet open={open} onClose={onClose} title={words.t('build.suggested_trims')} subtitle={words.t('build.nothing_you_spend_is_changed')} data="trims">
      {open ? (
        <>
          {plan.suggestions.length ? <LearningNote why={words.t('learn.trims_why')}>{words.t('learn.trims_line')}</LearningNote> : null}
          {offered.map((tx: Loose) => (
            <Card key={tx.lineId} padding="md" className="flex flex-col gap-2" data-trim={tx.lineId}>
              <p dir="auto" className="text-sm">
                <b>{words.t('build.trim_a_by_b_a', { a: lineName(tx.lineId), b: f(tx.by) })}</b>{' '}
                {tx.buys.length ? words.t('build.that_goes_to_a', { a: (tx.buys as Loose[]).map((b) => `${stepName(words, b.tier)} (${f(b.amount)})`).join(', ') }) : words.t('build.it_frees_money_with_no')} {reachText(words, tx, plan.cur)}
              </p>
              <small className="text-xs text-[var(--color-brand-text-secondary)]">{words.t('trims.now')}</small>
              <StepBar parts={stepParts(plan)} />
              <small className="text-xs text-[var(--color-brand-text-secondary)]">{words.t('trims.with_trim')}</small>
              <StepBar parts={after.get(tx.lineId) ?? []} />
              <div className="flex gap-2">
                <Button size="touch" onClick={() => onAccept(tx.lineId)}>{words.t('build.accept_this_trim')}</Button>
                <Button size="touch" variant="ghost" onClick={() => onDecline(tx.lineId)}>{words.t('build.no_thank_you')}</Button>
              </div>
            </Card>
          ))}
          {!offered.length ? <p className="text-sm text-[var(--color-brand-text-secondary)]">{plan.suggestions.length || accepted.length ? words.t('build.no_more_trims_on_offer') : words.t('build.every_step_of_your_plan')}</p> : null}
          {accepted.length ? (
            <>
              <h3 className="text-xs font-semibold uppercase tracking-wide text-[var(--color-brand-text-secondary)]">{words.t('build.trims_you_accepted')}</h3>
              {accepted.map((tx) => (
                <div key={tx.id} className="flex items-center justify-between gap-2 text-sm" data-trim-accepted={tx.id}>
                  <span dir="auto">{words.t('build.a_b_less_a_month', { a: lineName(tx.id), b: f(tx.by) })}</span>
                  <Button size="touch" variant="ghost" onClick={() => onUndo(tx.id)}>{words.t('build.undo')}</Button>
                </div>
              ))}
            </>
          ) : null}
          {declined.length ? (
            <>
              <p className="text-xs text-[var(--color-brand-text-secondary)]">{words.t('build.a_declined', { a: words.plural(declined.length, words.t('word.trim')) })}</p>
              {declined.map((id) => <Button key={id} variant="ghost" size="touch" onClick={() => onUndo(id)}>{words.t('build.offer_a_again', { a: lineName(id) })}</Button>)}
            </>
          ) : null}
          <h3 className="text-xs font-semibold uppercase tracking-wide text-[var(--color-brand-text-secondary)]">{words.t('build.three_ways_to_run_this')}</h3>
          <div className="flex flex-col gap-2" role="radiogroup">
            {(plan.scenarios as Loose[]).map((x) => (
              <SelectableCard key={x.scenario} layout="list" selected={x.scenario === plan.meta.scenario} onClick={() => onScenario(x.scenario)} data-scenario={x.scenario}>
                <span className="flex min-w-0 flex-1 flex-col">
                  <b className="text-[0.9375rem]">{words.t(`scenario.${x.scenario}` as 'scenario.chosen')}</b>
                  <small className="text-xs text-[var(--color-brand-text-secondary)]">{x.trims ? words.t('trims.amount', { a: f(x.trims) }) : words.t('build.no_trims')}{x.mode === 'shortfall' ? words.t('trims.short', { a: f(x.shortfall) }) : x.free ? words.t('build.a_left_over', { a: f(x.free) }) : ''}</small>
                </span>
              </SelectableCard>
            ))}
          </div>
          <Button size="touch" className="w-full" onClick={onClose}>{words.t('build.see_my_plan')}</Button>
        </>
      ) : null}
    </ReviewSheet>
  )
}
