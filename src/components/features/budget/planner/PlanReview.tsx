'use client'

import { useMemo, useState } from 'react'
import { CalendarDays } from 'lucide-react'
import { HeroBand } from '@/components/features/hero/HeroBand'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { PromptBanner } from '@/components/ui/PromptBanner'
import { canApprove, cardOfLine, movesOf, rankMatters, whatIfsOf, type WhatIf } from '@/lib/planner/review/choices'
import { debtOrderOf, helpOf } from '@/lib/planner/review/help'
import type { HeldPrefs } from '@/lib/planner/review/prefs'
import { groupsOf, leftOf, mustOf, shareOf, shownColumn, STEP_CAT } from '@/lib/planner/review/steps'
import { extraNote, headlineOf, leanFreeText, lineLabel, sourceChip, spareRowText, spareText, spareWhyNot, stepName, goalRow } from '@/lib/planner/review/text'
import type { Loose, Plan, Profile, Scenario, Snapshot } from '@/lib/planner/types'
import { LearningNote } from '../LearningNote'
import { LedgerRowBase } from '../LedgerRow'
import { SplitBarView, type SplitPart } from '../BudgetHero'
import { AskTopicsSheet } from './AskTopicsSheet'
import { LineExplainSheet } from './LineExplainSheet'
import { OwedRankSheet } from './OwedRankSheet'
import { PayDatesSheet } from './PayDatesSheet'
import { PricesUpdatedSheet } from './PricesUpdatedSheet'
import { Kv, ReviewFold } from './ReviewFold'
import { unknownBlocks } from '@/lib/planner/review/unknown'
import { StepSheet } from './StepSheet'
import { StepIcon } from './StepTile'
import { TrimsSheet } from './TrimsSheet'
import { WhatIfSheet } from './WhatIfSheet'
import type { PlannerWords } from './usePlannerCopy'

type Sheet = { kind: 'rank' | 'trims' | 'dates' | 'prices' | 'ask' } | { kind: 'line' | 'step'; id: string } | { kind: 'whatif'; index: number } | null

export interface PlanReviewProps {
  words: PlannerWords
  plan: Plan
  read: { profile: Profile; market: Snapshot }
  prefs: HeldPrefs
  declined: readonly string[]
  /** The snapshot's inflation range, for a goal priced in today's money. */
  inflation: { low: number; high: number; base: number } | null
  /** `reopenPlan(...).prices` when a stored draft is reopened; null otherwise. */
  prices: Loose | null
  madeOn: string | null
  intentName: string | null
  approving: boolean
  failed: 'save' | 'blocked' | 'too_big' | null
  /** The three ways to run the month and the trim and order choices write to the person's answers; the plan is rebuilt from them. */
  onConfirmOrder: (order: string[]) => void
  onAcceptTrim: (lineId: string) => void
  onUndoTrim: (lineId: string) => void
  onDeclineTrim: (lineId: string) => void
  onScenario: (s: Scenario) => void
  /** D48: accepting a spare-money row stores only its target; the engine works out the amount each month. */
  onAcceptSpare: (targetId: string) => void
  onUndoSpare: (targetId: string) => void
  onChange: () => void
  onQuestions: (questionId?: string) => void
  onApprove: () => void
  onAskChat: () => void
}

/** The review of the built plan: where the month goes, the steps and lines behind each number, what to do next, and approval. */
export function PlanReview(p: PlanReviewProps) {
  const { words, plan, prefs } = p
  const a = plan.alloc
  const [sheet, setSheet] = useState<Sheet>(null)
  const [notNow, setNotNow] = useState<string[]>([])
  const close = () => setSheet(null)
  const sp = plan.spare ?? null
  const spareWords = sp ? spareText(words, plan, sp) : null
  const f = (x: number) => words.money(x, plan.cur)
  /** A hero cell's amount with its currency code small, so "11,300 EGP" fits a third of the strip (iOS round 12). */
  const cellMoney = (x: number) => {
    const text = f(x)
    const at = text.lastIndexOf(' ')
    return at < 0 ? text : <>{text.slice(0, at)}<small className="ms-1 text-[0.625rem] font-semibold">{text.slice(at + 1)}</small></>
  }
  const h = headlineOf(words, plan, helpOf(plan, p.declined, prefs.trims))
  const shown = useMemo(() => shownColumn(plan), [plan])
  const parts = shown.steps
  const shownFree = shown.free
  const sensitivity = useMemo(() => whatIfsOf(plan), [plan])
  const moves = useMemo(() => movesOf(plan), [plan])
  const groups = groupsOf(plan)
  const debts = debtOrderOf(plan, prefs.debtOrder)
  const r = plan.reserve
  const lineOf = (id: string) => a.lines.find((l) => l.id === id)
  const offered = plan.suggestions.filter((tx) => !p.declined.includes(tx.lineId) && prefs.trims[tx.lineId] === undefined)
  const waiting = a.lines.filter((l) => l.kind === 'debt_flex' && l.funded < l.want)
  const q = plan.quality
  const sharpen = q.estimates.length || plan.questions.length
  // The hero's "One answer needed" counts only needed questions; the fold names how many of its open ones those are (iOS round 13b).
  const needed: number = plan.questionSummary?.needed ?? 0
  const ok = canApprove(plan) && !p.approving
  const when = (months: number | null, date: string | null) => (months === 0 ? words.t('word.reached') : months === null || !date ? words.t('plan.not_within_three_years_at') : words.t('plan.a_in_b', { a: words.dayY(date), b: words.plural(months, words.t('word.month')) }))
  const splitParts: SplitPart[] = [
    ...parts.map((x) => ({ key: x.tier, label: stepName(words, x.tier), amount: x.amount, pct: shareOf(x.amount, a.income), color: `var(--color-cat-${x.cat})` })),
    ...(a.undistributed ? [{ key: 'held', label: words.t('plan.seg_held'), amount: a.undistributed, pct: shareOf(a.undistributed, a.income), color: 'var(--color-brand-amber)' }] : []),
    ...(a.free ? [{ key: 'free', label: words.t('plan.seg_free'), amount: a.free, pct: shareOf(a.free, a.income), color: 'var(--color-brand-sunken)' }] : []),
  ]
  const share = (x: number) => words.t('app.share', { p: words.ltr(`${shareOf(x, a.income)}%`) })
  const rowTo = (line: ReturnType<typeof lineOf>, label: React.ReactNode, value: React.ReactNode) => <Kv label={label} onClick={line ? () => setSheet({ kind: 'line', id: line.id }) : undefined}>{value}</Kv>
  const trimOf = (lineId: string | null) => (lineId ? (offered.find((tx) => tx.lineId === lineId) as Loose | undefined) ?? null : null)
  const chosenOf = (lineId: string | null) => (lineId && prefs.trims[lineId] !== undefined ? { id: lineId, by: prefs.trims[lineId], label: '' } : null)
  const next = h.next === 'rank' ? [words.t('plan.choose_who_is_paid_first'), () => setSheet({ kind: 'rank' })] as const
    : h.next === 'questions' ? [words.t('plan.answer_it'), () => p.onQuestions()] as const
      : h.next === 'income' ? [words.t('plan.add_an_income'), () => p.onQuestions()] as const
        : h.next === 'dates' ? [words.t('plan.see_the_pay_dates'), () => setSheet({ kind: 'dates' })] as const
          : h.next === 'trims' && offered.length ? [words.t('plan.see_what_would_help'), () => setSheet({ kind: 'trims' })] as const : null
  const whatIfItem: WhatIf | null = sheet?.kind === 'whatif' ? sensitivity[sheet.index] ?? null : null

  if (plan.verdict?.empty) {
    return (
      <div className="flex flex-col gap-3" data-review="empty">
        <h2 className="text-xl font-semibold tracking-tight" tabIndex={-1}>{words.t('plan.your_plan')}</h2>
        <PromptBanner tone="warning" title={words.t('plan.no_income_is_known_yet')} description={words.t('plan.add_an_income_to_see')} />
        <Button size="touch" className="w-full" onClick={() => p.onQuestions()}>{words.t('plan.add_an_income')}</Button>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-3" data-review="plan" data-can-approve={ok ? 'yes' : 'no'}>
      <h2 className="text-xl font-semibold tracking-tight" tabIndex={-1}>{words.t('plan.your_plan')}</h2>
      {p.intentName ? <p className="text-xs text-[var(--color-brand-text-secondary)]" data-intent={plan.meta.intent}>{words.t('plan.built_for', { a: p.intentName })}{plan.meta.intentGoal ? ` ${words.t('plan.goal_first', { a: words.plain(plan.goals.find((g) => g.id === plan.meta.intentGoal)?.label ?? '') })}` : ''}</p> : null}
      {!sp && spareWhyNot(words, plan) ? <p className="text-sm text-[var(--color-brand-text-secondary)]" dir="auto" data-spare-why-not={plan.status}>{spareWhyNot(words, plan)}</p> : null}
      {sp && spareWords ? (
        <Card padding="md" className="flex flex-col gap-2" data-spare>
          <p className="text-sm font-semibold" dir="auto">{spareWords.head}</p>
          {spareWords.compare ? <p className="text-xs text-[var(--color-brand-text-secondary)]" dir="auto">{spareWords.compare}</p> : null}
          {spareWords.none ? <p className="text-sm text-[var(--color-brand-text-secondary)]" dir="auto">{spareWords.none}</p> : null}
          {sp.rows.map((r, i) => {
            if (!r.accepted && notNow.includes(r.id)) return null
            const t = spareRowText(words, plan, r, i)
            return (
              <div key={r.id} className="flex flex-col gap-1" data-spare-row={r.id} data-spare-amount={r.amount} data-spare-accepted={r.accepted ? 'yes' : 'no'}>
                <p className="text-sm" dir="auto">{r.accepted ? words.t('spare.accepted', { amount: f(r.amount), name: t.name }) : `${t.text}${t.why ? ` ${t.why}` : ''}`}</p>
                {t.card ? <small className="text-xs text-[var(--color-brand-text-secondary)]" dir="auto">{t.card}</small> : null}
                {r.needsRate ? null : <div className="flex gap-2">
                  {r.accepted ? <Button size="touch" variant="ghost" aria-label={`${words.t('build.undo')}: ${t.name}`} onClick={() => p.onUndoSpare(r.id)}>{words.t('build.undo')}</Button> : (
                    <>
                      <Button size="touch" aria-label={`${words.t('spare.accept')}: ${t.name}`} onClick={() => p.onAcceptSpare(r.id)}>{words.t('spare.accept')}</Button>
                      <Button size="touch" variant="ghost" aria-label={`${words.t('plan.not_now')}: ${t.name}`} onClick={() => setNotNow((x) => [...x, r.id])}>{words.t('plan.not_now')}</Button>
                    </>
                  )}
                </div>}
              </div>
            )
          })}
          {sp.rows.length ? <small className="text-xs text-[var(--color-brand-text-secondary)]" dir="auto">{spareWords.rest}</small> : null}
        </Card>
      ) : null}
      {p.prices ? (
        <PromptBanner tone="warning" title={words.t('plan.prices_updated_on_a', { a: words.dayY(p.prices.date) })} confirmLabel={words.t('plan.what_changes_in_your_plan')} onConfirm={() => setSheet({ kind: 'prices' })} />
      ) : null}
      <HeroBand contained label={words.t('plan.hero_label')} aside={<span className="text-[0.6875rem] font-semibold">{words.t(`plan.hero_chip_${plan.status}` as 'plan.hero_chip_ok')}</span>}
        numbers={<span className="flex items-baseline gap-1.5"><span className="font-mono-numbers text-[30px] font-semibold leading-none" dir="ltr">{f(a.income)}</span><span className="text-xs">{words.t('plan.hero_unit')}</span></span>}
        cells={[
          { label: words.t('plan.hero_must'), value: cellMoney(mustOf(plan)) },
          { label: leftOf(plan) < 0 ? words.t('plan.hero_short') : words.t('plan.hero_left'), value: cellMoney(Math.abs(leftOf(plan))) },
          { label: words.t('plan.hero_free'), value: cellMoney(shownFree) },
        ]} />
      <PromptBanner tone={h.tone === 'good' ? 'positive' : 'warning'} title={h.title} description={h.text} confirmLabel={next?.[0]} onConfirm={next?.[1]} />
      <Card padding="md" className="flex flex-col gap-2">
        <small className="text-xs text-[var(--color-brand-text-secondary)]">{words.t('plan.where_your_a_goes_this', { a: f(a.income) })}</small>
        <SplitBarView parts={splitParts} total={Math.max(1, splitParts.reduce((t, x) => t + x.amount, 0))} ariaLabel={`${words.t('plan.where_your_a_goes_this', { a: f(a.income) })}: ${splitParts.map((x) => `${x.label} ${f(x.amount)}`).join(', ')}`} />
        <Button variant="ghost" size="touch" className="self-start" onClick={() => setSheet({ kind: 'ask' })}>{words.t('ask.open')}</Button>
      </Card>
      {waiting.length ? <Card padding="md"><p className="text-sm text-[var(--color-brand-text-secondary)]">{waiting.map((l) => words.t(l.funded ? 'plan.wait_some' : 'plan.wait_note', { name: words.label(String(l.label).replace(/^Repay /, '')), a: f(l.funded), b: f(l.want) })).join(' ')}</p></Card> : null}
      {a.free > 0 && unknownBlocks(plan.questions).length ? <Card padding="md"><p className="text-sm text-[var(--color-brand-text-secondary)]" data-free-unknown>{words.t('plan.free_may_be_spoken_for')}</p></Card> : null}
      <LearningNote why={words.t(`levelwhy.${q.level}` as 'levelwhy.indicative')}>{words.t(`level.${q.level}` as 'level.indicative')}</LearningNote>
      {plan.charged?.notPaid > 0 ? <Kv label={words.t('card.charged')}>{f(plan.charged.notPaid)}</Kv> : null}
      {extraNote(words, plan) ? <p className="text-xs text-[var(--color-brand-text-secondary)]">{extraNote(words, plan)}</p> : null}
      {moves.length ? (
        <>
          <h3 className="text-xs font-semibold uppercase tracking-wide text-[var(--color-brand-text-secondary)]">{words.t('plan.next_moves')}</h3>
          <ol className="flex flex-col gap-1">
            {moves.map((m, i) => (
              <li key={`${m.kind}${m.date}${i}`} data-move-date={m.date} data-move-amount={m.amount} className="flex items-start gap-2 text-sm">
                <CalendarDays className="mt-0.5 size-4 shrink-0" aria-hidden />
                <span><b>{words.dayY(m.date)}</b> {m.kind === 'pay' ? words.t('plan.move_pay', { label: words.label(m.label), amount: f(m.amount) }) : m.kind === 'move' ? words.t(m.onPayday ? 'plan.move_move' : 'plan.move_move_now', { amount: f(m.amount) }) : words.t('plan.move_hold', { amount: f(m.amount) })}</span>
              </li>
            ))}
          </ol>
        </>
      ) : null}
      <Card padding="none"><ul className="divide-y divide-[var(--color-brand-border)]" data-steps>
        {parts.map((x) => (
          <LedgerRowBase wrapName key={x.tier} cat={STEP_CAT[x.tier] ?? 1} icon={<StepIcon tier={x.tier} />} name={stepName(words, x.tier)} status={share(x.amount)} tone="mut" amount={f(x.amount)} ariaLabel={stepName(words, x.tier)} onOpen={() => setSheet({ kind: 'step', id: x.tier })} />
        ))}
        {a.undistributed ? <LedgerRowBase wrapName cat={4} icon={<StepIcon tier="held" />} name={words.t('plan.kept_aside_until_you_choose')} status={share(a.undistributed)} tone="warn" amount={f(a.undistributed)} ariaLabel={words.t('plan.seg_held')} onOpen={() => setSheet({ kind: 'step', id: 'held' })} /> : null}
        {a.free ? <LedgerRowBase wrapName cat={1} icon={<StepIcon tier="free" />} name={words.t('plan.money_left_over_with_no')} status={share(a.free)} tone="mut" amount={f(shownFree)} ariaLabel={words.t('plan.seg_free')} onOpen={() => setSheet({ kind: 'step', id: 'free' })} /> : null}
        {leanFreeText(words, plan) ? <li className="px-4 py-2 text-xs text-[var(--color-brand-text-secondary)]" dir="auto" data-lean-free>{leanFreeText(words, plan)}</li> : null}
      </ul></Card>
      <div className="flex gap-2">
        <Button variant="outline" size="touch" onClick={p.onChange}>{words.t('plan.change_something')}</Button>
        <Button variant="outline" size="touch" onClick={() => setSheet({ kind: 'dates' })}>{words.t('plan.see_the_pay_dates')}</Button>
      </div>
      <h3 className="text-xs font-semibold uppercase tracking-wide text-[var(--color-brand-text-secondary)]">{words.t('plan.the_details')}</h3>
      <ReviewFold id="lines" title={words.t('plan.every_line_by_kind')} summary={words.t('plan.a_tap_one_to_see', { a: words.plural(a.lines.filter((l) => l.want > 0).length, words.t('word.line')) })}>
        {groups.map(([g, ls]) => (
          <div key={g} className="flex flex-col gap-1">
            <small className="text-xs font-semibold uppercase text-[var(--color-brand-text-secondary)]">{words.t(`group.${g}` as 'group.housing') ?? words.t('plan.other')}</small>
            {ls.map((l) => <Kv key={l.id} label={<>{lineLabel(words, l)} <small className="text-[var(--color-brand-text-secondary)]">{sourceChip(words, l).text}{cardOfLine(plan, l.id) ? ` · ${words.t('card.on', { a: cardOfLine(plan, l.id)?.label })}` : ''}</small></>} onClick={() => setSheet({ kind: 'line', id: l.id })}>{f(l.funded)}</Kv>)}
          </div>
        ))}
      </ReviewFold>
      <ReviewFold id="net" title={words.t('plan.when_your_safety_net_is')} summary={r.starterMonths === 0 ? words.t('plan.a_first_safety_net_is') : words.t('plan.first_net_when', { a: when(r.starterMonths, r.starterDate) })}>
        <Kv label={words.t('plan.you_hold')}>{f(r.now)}</Kv>
        {rowTo(lineOf('reserve.starter'), words.t('plan.a_first_safety_net_of', { a: f(r.starterTarget) }), when(r.starterMonths, r.starterDate))}
        {rowTo(lineOf('reserve.full'), words.t('plan.a_fuller_one_of_a', { a: f(r.fullTarget), b: words.plural(r.months, words.t('word.month')) }), when(r.fullMonths, r.fullDate))}
      </ReviewFold>
      {debts.length ? (
        <ReviewFold id="debts" title={words.t('plan.when_each_debt_is_cleared')} summary={words.plural(debts.length, words.t('word.debt'))}>
          {debts.map((d, i) => <Kv key={d.id} label={debts.length > 1 ? `${words.ltr(i + 1)}. ${words.label(d.label)}` : words.label(d.label)}>{d.date ? words.dayY(d.date) : words.t('plan.not_within_three_years_at')}</Kv>)}
        </ReviewFold>
      ) : null}
      {plan.cards?.length ? (
        <ReviewFold id="cards" title={words.t('card.your_cards')} summary={(plan.cards as Loose[]).map((k) => `${k.label}: ${k.mode === 'full' ? words.t('card.full_short') : words.t('card.carry_short')}`).join(', ')}>
          {(plan.cards as Loose[]).map((k) => <Kv key={k.id} label={k.label}>{k.mode === 'full' ? words.t('card.full_short') : words.t('card.carry_short')}</Kv>)}
        </ReviewFold>
      ) : null}
      {plan.goals.length ? (
        <ReviewFold id="goals" title={words.t('plan.when_each_goal_is_reached')} summary={words.plural(plan.goals.length, words.t('word.goal'))}>
          {(plan.goals as Loose[]).map((g) => rowTo(a.lines.find((l) => l.kind === 'goal' && l.ref === g.id), <>{words.plain(g.label)}<small> {goalRow(g).beforePayday ? words.t('plan.goal_before_payday') : words.t('plan.needs_a_a_month', { a: f(goalRow(g).perMonth) })}{goalRow(g).fewerPaydays ? ` ${words.t('plan.goal_fewer_paydays')}` : ''}</small></>, when(goalRow(g).months, goalRow(g).date)))}
        </ReviewFold>
      ) : null}
      {plan.sinking.length ? (
        <ReviewFold id="bills" title={words.t('plan.bills_with_a_date')} summary={words.plural(plan.sinking.length, words.t('word.bill'))}>
          {(plan.sinking as Loose[]).map((x, i) => <Kv key={x.id ?? i} label={words.label(x.label)}>{f(x.amount ?? x.perMonth ?? 0)}</Kv>)}
        </ReviewFold>
      ) : null}
      {plan.freeing.length ? (
        <ReviewFold id="free" title={words.t('plan.money_that_frees_up_later')} summary={`${words.t('plan.a_a_month_from_b', { a: f(plan.freeing[0].amount), b: words.dayY(plan.freeing[0].date) })}${plan.freeing.length > 1 ? words.t('plan.and_more') : ''}`}>
          {(plan.freeing as Loose[]).map((x, i) => <Kv key={i} label={words.t('plan.a_a_month_from_b', { a: f(x.amount), b: words.dayY(x.date) })}>{words.label(x.label)}</Kv>)}
        </ReviewFold>
      ) : null}
      {sensitivity.length ? (
        <ReviewFold id="whatif" title={words.t('plan.if_income_or_prices_move')} summary={`${words.plain(sensitivity[0].label)}: ${sensitivity[0].mode === 'shortfall' ? words.t('plan.short_word') : words.t('plan.still_covered')}`}>
          {sensitivity.map((x, i) => <Kv key={x.id} label={words.plain(x.label)} onClick={() => setSheet({ kind: 'whatif', index: i })}>{x.mode === 'shortfall' ? words.t('plan.whatif_row_short', { a: f(x.shortfall) }) : words.t('plan.whatif_row_ok')}</Kv>)}
        </ReviewFold>
      ) : null}
      {rankMatters(plan) ? <Kv label={<b>{words.t('state.when_money_is_short')}</b>} onClick={() => setSheet({ kind: 'rank' })}>{words.t(a.rankNeeded ? 'plan.rank_row_open' : 'plan.rank_row_done')}</Kv> : null}
      {offered.length ? <Kv label={<b>{words.t('state.suggested_trims')}</b>} onClick={() => setSheet({ kind: 'trims' })}>{words.t('plan.trims_row_sub', { n: offered.length })}</Kv> : null}
      {p.prices ? <Kv label={<b>{words.t('plan.prices_updated_on_a', { a: words.dayY(p.prices.date) })}</b>} onClick={() => setSheet({ kind: 'prices' })}>{words.t('plan.prices_row_sub', { n: (p.prices.effects as Loose[]).filter((e) => e.change !== 0).length })}</Kv> : null}
      {sharpen ? (
        <ReviewFold id="sharpen" title={words.t('plan.what_would_make_this_plan')} summary={`${words.plural(plan.questions.length, words.t('plan.open_question'))}${needed ? ` (${words.t('plan.open_needed', { n: needed })})` : ''}${q.estimates.length ? `, ${words.plural(q.estimates.length, words.t('word.estimate'))}` : ''}`}>
          <Button variant="ghost" size="touch" onClick={() => p.onQuestions()}>{words.t('plan.answer_it')}</Button>
        </ReviewFold>
      ) : null}
      <p className="text-xs text-[var(--color-brand-text-secondary)]">{words.t('plan.figures_are_for_planning_buddgy', { a: words.dayY(plan.meta.asOf) })}</p>
      {p.failed ? <p role="alert" className="text-sm text-[var(--color-brand-red-text)]">{words.t(p.failed === 'blocked' ? 'build.plan_changed' : 'build.could_not_save')}</p> : null}
      {!canApprove(plan) ? <p className="text-xs text-[var(--color-brand-text-secondary)]" data-approve-hint>{words.t(a.rankNeeded || a.undistributed > 0 ? 'plan.choose_who_is_paid_first' : 'plan.add_an_income')}</p> : null}
      <Button size="touch" className="w-full" disabled={!ok} onClick={p.onApprove} data-approve aria-busy={p.approving}>{words.t('plan.use_this_plan')}</Button>

      <LineExplainSheet open={sheet?.kind === 'line'} onClose={close} words={words} plan={plan} lineId={sheet?.kind === 'line' ? sheet.id : null} inflation={p.inflation}
        trim={trimOf(sheet?.kind === 'line' ? sheet.id : null)} chosen={chosenOf(sheet?.kind === 'line' ? sheet.id : null)} onAcceptTrim={(id) => { p.onAcceptTrim(id); close() }} onDeclineTrim={(id) => { p.onDeclineTrim(id); close() }} onRealAmount={(id) => { close(); p.onQuestions(id) }} />
      <StepSheet open={sheet?.kind === 'step'} onClose={close} words={words} plan={plan} step={sheet?.kind === 'step' ? sheet.id : null} onOpenLine={(id) => setSheet({ kind: 'line', id })} />
      <OwedRankSheet open={sheet?.kind === 'rank'} onClose={close} words={words} plan={plan} saved={prefs.debtOrder} onConfirm={p.onConfirmOrder} />
      <TrimsSheet open={sheet?.kind === 'trims'} onClose={close} words={words} plan={plan} read={p.read} chosen={prefs.trims} declined={p.declined} onAccept={p.onAcceptTrim} onDecline={p.onDeclineTrim} onUndo={p.onUndoTrim} onScenario={p.onScenario} />
      <PayDatesSheet open={sheet?.kind === 'dates'} onClose={close} words={words} plan={plan} />
      <PricesUpdatedSheet open={sheet?.kind === 'prices'} onClose={close} words={words} plan={plan} prices={p.prices} madeOn={p.madeOn ?? plan.meta.asOf} />
      <WhatIfSheet open={whatIfItem !== null} onClose={close} words={words} cur={plan.cur} item={whatIfItem} />
      <AskTopicsSheet open={sheet?.kind === 'ask'} onClose={close} words={words} plan={plan} profile={p.read.profile} onAskChat={() => { close(); p.onAskChat() }} />
    </div>
  )
}
