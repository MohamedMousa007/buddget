// The review's sentences: the headline, a line's name, "why this number" and the step names, read from the plan in the
// person's language. Takes the words as a plain object so it is testable without React.
import { PLANNER_EN, type PlannerCopyKey } from '@/lib/i18n/planner/plannerCopy'
import type { PlannerWords } from '@/lib/i18n/planner/plannerWords'
import { askText } from '../flow/text'
import { POLICY } from '../policy'
import type { Loose, Plan, PlanLine, SpareProposal, SpareRow } from '../types'
import { helpOf, type Help } from './help'
import { STEP_KEYS, shownColumn } from './steps'

export type ReviewWords = PlannerWords

const key = (k: string) => k as PlannerCopyKey

/** A step's name and why it comes where it does. */
export const stepName = (w: ReviewWords, step: string): string => w.t(key(`step.${step}`))
export const stepWhy = (w: ReviewWords, step: string): string => w.t(key(`stepwhy.${step}`))
export const isStep = (step: string): boolean => (STEP_KEYS as readonly string[]).includes(step)

/**
 * A goal's row in "When each goal is reached": the monthly pace it needs (the engine's `needed`; the row read a
 * `perMonth` it never sets, so it showed 0), and the date. On time, the date asked for: the plan is paced to it, and the
 * projection's own day lands a little earlier (iOS round 12: 20 Feb 2028 asked, 10 Feb shown).
 */
export function goalRow(g: Loose): { perMonth: number; date: string | null; months: number | null; beforePayday: boolean; fewerPaydays: boolean } {
  return { perMonth: g.needed ?? 0, date: g.onTime && g.deadline ? g.deadline : g.date ?? null, months: g.months ?? null, beforePayday: Boolean(g.beforePayday), fewerPaydays: Boolean(g.fewerPaydays) }
}

/**
 * Council rule 2: with a varying income, what is free in a slow month, shown beside free (the slow month the person gave,
 * or the labelled fallback). Empty when no income varies or the slow month leaves nothing free (the headline says so).
 */
export function leanFreeText(w: ReviewWords, plan: Plan): string {
  const lean = (plan.verdict as Loose)?.lean
  if (!lean || !(plan.n.incomes as Loose[]).some((i) => i.varying)) return ''
  const free = plan.alloc.free - (plan.alloc.income - lean.income)
  if (free < 0) return ''
  return w.t(lean.fallback ? 'plan.lean_free_assumed' : 'plan.lean_free', { a: w.money(lean.income, plan.cur), b: w.money(free, plan.cur) })
}

/** A plan line's name in everyday words: the engine's two reserve lines are renamed. */
export function lineLabel(w: ReviewWords, l: Pick<PlanLine, 'id' | 'label'>): string {
  if (l.id === 'reserve.starter') return w.t('line.starter')
  if (l.id === 'reserve.full') return w.t('line.full')
  return w.label(l.label ?? w.t('line.default'))
}

/** The name of a step an engine message points at ("Starter reserve"), in the person's words. */
const partName = (w: ReviewWords, what: string) => (/^Starter reserve$/i.test(what) ? w.t('line.starter') : /^Full reserve$/i.test(what) ? w.t('line.full') : w.label(what))

/** "reached on X instead of Y", or what a trim does to a dated cost; nothing when the engine says nothing. */
export function reachText(w: ReviewWords, tx: Loose, cur: string): string {
  const r = tx.reaches
  const money = (x: number) => w.money(x, cur)
  if (r?.after) return r.after === r.before ? w.t('reach.same', { part: partName(w, r.what) }) : w.t('reach.after', { part: partName(w, r.what), after: w.dayY(r.after), before: r.before ? w.t('reach.instead', { date: w.dayY(r.before) }) : '' })
  if (r?.due) return w.t('reach.due', { part: partName(w, r.what), due: w.dayY(r.due), after: money(r.shortAfter ?? 0), before: money(r.shortBefore ?? 0) })
  return ''
}

export interface Headline { tone: 'good' | 'warn'; title: string; text: string; next: 'rank' | 'trims' | 'questions' | 'income' | 'dates' | null; living?: boolean; lean?: boolean }

/**
 * The plan's headline from its status. Red is for errors only, so a shortfall, a short week and a missing answer all use
 * the amber tone. A shortfall promises "what would help" only when `help` has something to show.
 */
export function headlineOf(w: ReviewWords, plan: Plan, help: Help = helpOf(plan, [], {})): Headline {
  const a = plan.alloc
  const f = (x: number) => w.money(x, plan.cur)
  const crit = plan.questions.find((q) => q.critical)
  const lean = plan.verdict.lean
  const leanShort = lean?.shortOnNeeds > 0
  const second = leanShort ? w.t('head.lean.second', { a: f(lean.shortOnNeeds) }) : ''
  if (a.income === 0) return { tone: 'warn', title: w.t('head.none.title'), text: w.t('head.none.text'), next: 'income' }
  if (plan.status === 'shortfall') {
    const rest = a.rankNeeded ? w.t('head.short.held', { a: f(a.undistributed) }) : a.firstMissed ? w.t('head.short.first', { a: w.label(a.firstMissed) }) : ''
    const run = plan.cashflow.runsOutOn ? w.t('head.short.run', { a: w.dayY(plan.cashflow.runsOutOn) }) : ''
    return { tone: 'warn', title: w.t('head.short.title', { a: f(a.shortfall) }), text: w.t(help.any ? 'head.short.text' : 'head.short.text_plain', { rest, run }) + second, next: a.rankNeeded ? 'rank' : help.trims.length ? 'trims' : null }
  }
  if (plan.status === 'needs_info') {
    const held = plan.verdict.heldOut as unknown[]
    return { tone: 'warn', title: w.t('head.info.title'), text: `${crit ? askText(w, crit, plan.cur) : ''}${held.length ? w.t('head.info.left', { n: w.plural(held.length, w.t('head.info.one'), w.t('head.info.many')) }) : ''}`, next: 'questions' }
  }
  if (plan.status === 'timing_gap' && leanShort && !plan.cashflow.firstGapDate) return { tone: 'warn', lean: true, title: w.t('head.lean.title', { a: f(lean.shortOnNeeds) }), text: lean.holdBackPossible ? w.t('head.lean.hold', { a: f(lean.holdBack) }) : w.t('head.lean.nohold'), next: 'dates' }
  if (plan.status === 'timing_gap') return { tone: 'warn', title: plan.cashflow.firstGapDate ? w.t('head.gap.title', { a: w.dayY(plan.cashflow.firstGapDate) }) : w.t('head.gap.title_nodate'), text: w.t('head.gap.text', { a: f(plan.cashflow.timingGap) }) + second, next: 'dates' }
  if (plan.status === 'ok' && plan.verdict?.livingShort > 0) {
    const t = plan.verdict.livingText
    return { tone: 'warn', living: true, title: t ? w.eng(t.strings, t.text) : w.t('head.living.title', { a: f(plan.verdict.livingShort) }), text: w.t('head.living.text'), next: 'trims' }
  }
  // Free in words is the whole-pound figure the Unplanned tile and the Left over line show (council rule 8), never 1 apart.
  return { tone: 'good', title: w.t('head.ok.title'), text: a.free > 0 ? w.t('head.ok.free', { a: f(shownColumn(plan).free) }) : w.t('head.ok.every'), next: null }
}

/** The first-plan cheer's sentence: "covers everything" only when the review's headline says so, else that headline. */
export function cheerBody(w: ReviewWords, plan: Plan): string {
  const h = headlineOf(w, plan)
  return h.tone === 'good' ? w.t('cheer.body') : w.t('cheer.body_warn', { a: h.title })
}

/** The costly-debt yardstick, in words. */
function yardstick(w: ReviewWords, plan: Plan): string {
  const tx = plan.n.threshold
  if (tx.basis === 'none') return w.t('plan.no_local_saving_rate_is')
  const b = tx.basis
  return b === 'own' ? w.t('plan.you_said_your_savings_earn', { a: tx.apr }) : b === 'liquid' ? w.t('plan.a_savings_account_you_can', { a: tx.apr, b: tx.src }) : b === 'term' ? w.t('plan.a_three_year_savings_certificate', { a: tx.apr, b: tx.src }) : w.t('plan.no_savings_rate_is_known', { a: tx.apr })
}

/** Why this number, in plain words. `inflation` is the snapshot's range for a goal in today's prices. */
export function whyOf(w: ReviewWords, l: PlanLine, plan: Plan, inflation: { low: number; high: number; base: number } | null): string {
  const f = (x: number) => w.money(x, plan.cur)
  const n = plan.n
  if (l.kind === 'spend') {
    const cut = l.trim > 0 ? ` ${w.t('plan.you_chose_to_trim_a', { a: f(l.trim) })}` : l.funded < l.want - (l.trim ?? 0) ? ` ${w.t('plan.this_month_there_is_not', { a: f(l.want - (l.trim ?? 0) - l.funded) })}` : ''
    if (l.need === 'fixed' || l.need === 'flexneed') return w.t('plan.something_you_need_it_is', { a: cut })
    if (l.need === 'commitment') return w.t('plan.money_you_give_to_family', { a: cut })
    return w.t('plan.part_of_how_you_live', { a: cut, b: l.assumedMonthly ? w.t('plan.you_did_not_say_how') : '' })
  }
  if (l.kind === 'commitment') {
    const p = (n.payouts as Loose[]).find((x) => x.id === `${l.id}.payout`)
    if (l.collected) return w.t('plan.you_already_collected_the_payout')
    return w.t('plan.your_payment_to_the_savings', { a: p ? ` ${w.t('plan.the_a_you_collect_on', { a: f(p.amount), b: w.dayY(p.date) })}` : w.t('plan.tell_me_how_much_you') })
  }
  const debt = l.ref ? (n.debts as Loose[]).find((d) => d.id === l.ref) : null
  if (l.kind === 'debt_min' && debt) {
    return w.t('plan.the_payment_you_agreed_to', {
      a: debt.legalRisk ? w.t('plan.you_signed_cheques_or_a') : debt.standing === 'priority' ? w.t('plan.missing_it_could_cost_you') : '',
      b: debt.once ? ` ${w.t('plan.it_is_paid_in_one', { a: w.dayY(debt.once.date) })}` : '',
      c: debt.dueAssumed ? w.t('plan.i_took_the_st_as') : '',
      d: l.funded < l.want ? ` ${w.t('plan.there_is_not_enough_this', { a: f(l.funded), b: f(l.want) })}` : '',
    })
  }
  if (l.kind === 'debt_extra' && debt && !debt.costly && plan.meta.intent === 'debt') return w.t('plan.extra_by_intent', { a: w.label(debt.label) })
  if (l.kind === 'debt_extra' && debt) {
    const why = debt.aprUnknown ? w.t('plan.the_interest_rate_on_this') : debt.negAm ? w.t('plan.the_payment_does_not_cover') : w.t('plan.this_debt_costs_about_a', { a: debt.effApr, b: debt.rateType === 'flat' ? ` ${w.t('plan.the_lender_quotes_a_flat', { a: debt.apr })}` : '' })
    return w.t('plan.a_b_paying_it_down', { a: why, b: yardstick(w, plan), c: POLICY.costlyDebtMonths, d: plan.alloc.strategy === 'snowball' ? w.t('plan.smallest_amount_owed_first_as') : w.t('plan.highest_rate_first') })
  }
  if (l.kind === 'debt_flex' && debt) {
    const when = debt.expected ? w.t('plan.nothing_fixed_was_agreed_they', { a: debt.expectMonths }) : w.t('plan.nothing_fixed_was_agreed_and', { a: POLICY.informalHorizonMonths })
    return w.t('plan.a_it_comes_after_the', { a: when, b: l.funded < l.want ? w.t('plan.there_is_no_room_for') : '' })
  }
  if (l.kind === 'known') {
    const x = (n.irregular as Loose[]).find((i) => i.id === l.ref)
    if (!x) return stepWhy(w, 'known')
    return w.t('plan.a_is_due_on_b', {
      a: f(x.amount), b: w.dayY(x.due),
      c: x.saved ? ` ${w.t('plan.known_saved', { a: f(x.saved) })}` : '',
      d: x.inflow ? ` ${w.t('plan.known_inflow', { a: f(x.inflow) })}` : '',
      e: f(x.steady),
      f: x.pace > x.steady ? ` ${w.t('plan.to_have_it_all_by', { a: f(x.pace), b: w.plural(x.months, w.t('word.month')) })}` : '',
    })
  }
  if (l.id === 'reserve.starter') return w.t('plan.a_small_cushion_so_one', { a: w.plural(n.reserve.starterWeeks, w.t('word.week')), b: n.anyCostly ? w.t('plan.kept_small_while_an_expensive') : '', c: f(n.reserve.starterTarget), d: f(n.reserve.now), e: POLICY.starterFundMonths })
  if (l.id === 'reserve.full') return w.t('plan.a_fuller_cushion_of_a', { a: w.plural(n.reserve.months, w.t('word.month')), b: (n.reserve.reasons as Loose[]).map((x) => w.t('plan.reason', { n: w.ltr(x.months), why: w.plain(x.why) })).join('; '), c: f(n.reserve.fullTarget) })
  if (l.kind === 'goal') {
    const g = (plan.goals as Loose[]).find((x) => x.id === l.ref)
    if (!g) return stepWhy(w, 'goals')
    return w.t('plan.a_b_c_d_it', {
      a: f(g.target),
      b: g.target !== g.targetToday && inflation ? ` ${w.t('plan.a_in_today_s_prices', { a: f(g.targetToday), b: w.pct(inflation.low), c: w.pct(inflation.high), d: w.pct(inflation.base) })}${g.indexedBy === 'default' ? ` ${w.t('plan.goal_assumed_rising')}` : ''}` : '',
      c: g.deadline ? ` ${w.t('rec.by', { a: w.dayY(g.deadline) })}` : '',
      d: g.saved ? `${w.t('plan.goal_saved', { a: f(g.saved) })} ` : '',
      e: f(g.needed),
      f: g.funded < g.needed ? ` ${w.t('plan.the_plan_can_give_it', { a: f(g.funded) })}` : '',
    })
  }
  if (l.kind === 'longterm') return w.t('plan.money_you_already_put_away', { a: l.funded < l.want ? w.t('plan.this_month_there_is_not_2') : '' })
  return isStep(l.tier) ? stepWhy(w, l.tier) : w.t('plan.worked_out_by_the_plan')
}

const hasKey = (k: string): k is PlannerCopyKey => k in PLANNER_EN

/** A value as the person said it: an amount in its currency, or grams of gold. */
export function saidText(w: ReviewWords, v: Loose | null | undefined): string {
  if (!v) return ''
  if (v.mg !== undefined) {
    const karat = `fmt.karat.${v.purity}`
    return w.t('fmt.gold', { g: w.ltr(v.mg / 1000), karat: hasKey(karat) ? w.t(karat) : w.t('fmt.karat.other') })
  }
  const [whole, frac] = String(Number(v.amt)).split('.')
  return w.ltr(`${v.cur} ${whole.replace(/\B(?=(\d{3})+(?!\d))/g, ',')}${frac ? `.${frac}` : ''}`)
}

/** The one-line basis of Buddgy's estimate. */
export const estBasisText = (w: ReviewWords, b: Loose): string =>
  b.by === 'fixed' ? w.t('est.basis.fixed', { n: w.ltr(b.size) }) : b.scaled ? w.t('est.basis.share_home', { pct: w.ltr(`${b.pct}%`), n: w.ltr(b.size) }) : w.t('est.basis.share', { pct: w.ltr(`${b.pct}%`) })

/** Where a line's figure came from, as a short chip: worked out, an estimate, or what the person told. */
export function sourceChip(w: ReviewWords, l: Loose): { text: string; tone: 'neutral' | 'warn' | 'positive' } {
  const prov = l.prov as Loose | undefined
  if (!prov) return { text: w.t('plan.worked_out'), tone: 'neutral' }
  if (prov.basis) return { text: w.t('est.chip'), tone: 'warn' }
  if (prov.status === 'estimate') return { text: w.t('plan.estimate'), tone: 'warn' }
  const k = `source.${prov.source}`
  const src = hasKey(k) ? w.t(k) : undefined
  return { text: prov.status === 'stated' ? w.t('plan.a_roughly', { a: src ?? w.t('plan.you_said') }) : src ?? w.t('plan.you_told_me'), tone: 'positive' }
}

/** "who gets the extra, and why": the proposed order's reason, in one sentence; empty when no extra goes anywhere. */
export function extraNote(w: ReviewWords, plan: Plan): string {
  const l = plan.alloc.lines.find((x) => x.kind === 'debt_extra' && x.funded > 0)
  const d = l && (plan.n.debts as Loose[]).find((x) => x.id === l.ref)
  if (!l || !d) return ''
  const why = plan.alloc.strategy === 'snowball' ? w.t('plan.extra_why_small') : d.legalRisk ? w.t('plan.extra_why_legal') : d.aprUnknown ? w.t('plan.extra_why_unknown') : w.t('plan.extra_why_rate', { a: w.ltr(`${d.effApr}%`) })
  return w.t('plan.extra_goes', { a: w.label(d.label), b: w.money(l.funded, plan.cur), c: why })
}

/** D48: one row of the spare-money proposal in the person's words: what Buddgy suggests, why, and the card caveat. */
export function spareRowText(w: ReviewWords, plan: Plan, row: SpareRow, index: number): { name: string; text: string; why: string; card: string } {
  const amount = w.money(row.amount, plan.cur)
  const name = row.kind === 'reserve' ? lineLabel(w, { id: row.line, label: row.label }) : row.kind === 'goal' ? w.plain(row.label) : w.label(row.label)
  if (row.needsRate) return { name, text: w.t('spare.row.rate', { name }), why: '', card: '' }
  const text = row.kind === 'reserve' ? w.t('spare.row.reserve', { amount }) : w.t(row.kind === 'debt' ? 'spare.row.debt' : 'spare.row.goal', { amount, name })
  const why = row.kind !== 'debt' ? '' : row.legalRisk ? w.t('spare.why.legal') : row.estimated ? w.t('spare.why.unknown') : row.top ? w.t('spare.why.highest') : index > 0 ? w.t('spare.why.next') : ''
  return { name, text, why, card: row.inUse ? w.t('spare.card') : '' }
}

/**
 * D48, iOS round 9: with an intent and no proposal, the one line that says why (an open question, a short month, or too
 * little left over beyond the cushion). Empty when there is a proposal or no intent (Blank).
 */
export function spareWhyNot(w: ReviewWords, plan: Plan): string {
  if (plan.spare || !plan.meta.intent) return ''
  if (plan.status === 'needs_info') return w.t('spare.why_not.answer')
  if (plan.status === 'shortfall') return w.t('spare.why_not.short')
  return plan.status === 'ok' ? w.t('spare.why_not.cushion') : ''
}

/** D48: the lines around the rows: what is left, the rate comparison under Save more, what stays free, or why nothing is offered. */
export function spareText(w: ReviewWords, plan: Plan, sp: SpareProposal): { head: string; compare: string; rest: string; none: string } {
  const f = (x: number) => w.money(x, plan.cur)
  const pct = (x: number) => w.ltr(`${Math.round(x * 10) / 10}%`)
  const c = sp.compare
  const compare = !c ? '' : c.rate === null ? w.t('spare.compare_unknown', { name: w.label(c.label) }) : c.saving === null ? '' : w.t('spare.compare', { name: w.label(c.label), rate: pct(c.rate), saving: pct(c.saving) })
  const shownFree = shownColumn(plan).free
  return {
    head: w.t('spare.head', { a: f(shownFree) }),
    compare,
    rest: w.t('spare.rest', { left: f(sp.left + shownFree - plan.alloc.free), cushion: f(sp.cushion), months: w.plural(sp.months, w.t('word.month')) }),
    none: sp.reason === 'no_target' ? w.t(key(`spare.none.${plan.meta.intent ?? 'debt'}`)) : '',
  }
}

/** The engine's effect names are lookup keys (pricesUpdated), not words shown. */
export function effectLabel(w: ReviewWords, what: unknown): string {
  const raw = String(what)
  const fixed = ({ 'income planned on': 'plan.what_comes_in_in_a', shortfall: 'plan.short_this_month', 'not assigned': 'plan.money_left_over' } as Record<string, PlannerCopyKey>)[raw.toLowerCase()]
  if (fixed) return w.t(fixed)
  const m = raw.match(/^(.+): (owed|target|amount)$/)
  return m ? `${w.label(m[1])}${w.t(({ owed: 'plan.what_you_owe', target: 'plan.what_it_costs', amount: 'plan.the_amount' } as Record<string, PlannerCopyKey>)[m[2]])}` : w.label(raw)
}
