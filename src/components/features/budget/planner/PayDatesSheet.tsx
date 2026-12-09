'use client'

import { Badge } from '@/components/ui/badge'
import { Card } from '@/components/ui/card'
import { PromptBanner } from '@/components/ui/PromptBanner'
import { holdOf, lowestPeriod } from '@/lib/planner/review/choices'
import type { Loose, Plan } from '@/lib/planner/types'
import { LearningNote } from '../LearningNote'
import { Kv } from './ReviewFold'
import { ReviewSheet } from './ReviewSheet'
import type { PlannerWords } from './usePlannerCopy'

export interface PayDatesSheetProps {
  open: boolean
  onClose: () => void
  words: PlannerWords
  plan: Plan
}

/** The plan on pay dates: for each stretch between pay days what is due, what to move, what to hold back, and what is left at the end. */
export function PayDatesSheet({ open, onClose, words, plan }: PayDatesSheetProps) {
  const cf = plan.cashflow
  const f = (x: number) => words.money(x, plan.cur)
  const low = lowestPeriod(plan)
  const noIncome = plan.alloc.income === 0
  return (
    <ReviewSheet open={open} onClose={onClose} title={words.t('plan.pay_date_by_pay_date')} closeLabel={words.t('plan.back_to_the_plan')} data="dates">
      {open ? (
        <>
          <p className="text-sm text-[var(--color-brand-text-secondary)]">{words.t('plan.a_month_can_add_up', { a: words.dayY(cf.from), b: f(cf.opening) })}</p>
          <LearningNote why={words.t('learn.paydates_why')}>{words.t('learn.paydates_line')}</LearningNote>
          {cf.firstGapDate ? <PromptBanner tone="warning" title={words.t('plan.cash_runs_short_on_a', { a: words.dayY(cf.firstGapDate) })} description={words.t('plan.a_short_at_the_lowest', { a: f(cf.timingGap) })} /> : null}
          {cf.lean ? <PromptBanner tone="warning" title={words.eng(cf.lean.strings, cf.lean.text)} /> : null}
          {noIncome || (!cf.firstGapDate && cf.runsOutOn) ? (
            <PromptBanner tone="warning" title={cf.runsOutOn ? words.t('plan.at_this_pace_the_money', { a: words.dayY(cf.runsOutOn) }) : words.t('plan.no_income_is_known_yet')} description={noIncome ? words.t('plan.add_an_income_to_see') : words.t('plan.that_is_if_nothing_is')} />
          ) : null}
          {(cf.periods as Loose[]).slice(0, 8).map((p, i) => (
            <Card key={p.start} padding="md" className="flex flex-col gap-2" data-period={p.start}>
              {p === low ? <Badge tone="warn" size="sm" className="w-fit">{words.t('plan.lowest_point')}</Badge> : null}
              <Kv label={<b>{words.t('plan.a_to_b', { a: words.day(p.start), b: words.day(p.end) })}</b>}>{p.income ? `+${f(p.income)}` : words.t('plan.no_pay')}</Kv>
              {(p.due as Loose[]).length ? <small className="text-xs font-semibold uppercase text-[var(--color-brand-text-secondary)]">{words.t('plan.due')}</small> : null}
              {(p.due as Loose[]).map((d, i) => <Kv key={`${d.date}${i}`} label={`${words.label(d.label)} · ${words.day(d.date)}${d.dueAssumed ? ` · ${words.t('plan.day_assumed')}` : ''}${d.short ? ` · ${words.t('plan.due_short')}` : ''}`}>{f(d.amount)}</Kv>)}
              {((p.maturities ?? []) as Loose[]).map((m, i) => <Kv key={`m${i}`} label={words.t('plan.a_can_be_taken_out', { a: m.label })}>+{f(m.amount)}</Kv>)}
              {((p.repayments ?? []) as Loose[]).map((m, i) => <Kv key={`r${i}`} label={words.t('plan.paid_back', { a: words.label(String(m.label).replace(/ paid back$/, '')) })}>+{f(m.amount)}</Kv>)}
              {p.undatedIncome ? <p className="text-xs text-[var(--color-brand-text-secondary)]">{words.t('plan.html_this_pay_has_no_fixed')}</p> : null}
              <Kv label={words.t('plan.everyday_spending')}>{words.t('plan.a_a_day_for_b', { a: f(p.perDay), b: words.plural(p.days, words.t('word.day')) })}</Kv>
              {p.transfer || p.deferred ? <Kv label={words.t('plan.move_to_savings_and_goals')}>{p.transfer ? f(p.transfer) : words.t('plan.nothing_now')}{p.deferred ? words.t('plan.a_waits_for_a_later', { a: f(p.deferred) }) : ''}</Kv> : null}
              {holdOf(cf.periods as Loose[], i, plan.alloc.mode === 'shortfall') ? <Kv label={words.t('plan.hold_back_for_bills_due')}>{f(holdOf(cf.periods as Loose[], i, plan.alloc.mode === 'shortfall'))}</Kv> : null}
              <Kv label={words.t('plan.left_at_the_end')}>{p.endBalance < 0 ? words.t('plan.short_amount', { a: f(-p.endBalance) }) : f(p.endBalance)}</Kv>
            </Card>
          ))}
          {(cf.payouts as Loose[]).length ? (
            <Card padding="md" className="flex flex-col gap-2">{(cf.payouts as Loose[]).map((p, i) => <Kv key={i} label={words.label(p.label)}>{words.t('plan.a_on_b_goes_straight', { a: f(p.amount), b: words.dayY(p.date) })}</Kv>)}</Card>
          ) : null}
        </>
      ) : null}
    </ReviewSheet>
  )
}
