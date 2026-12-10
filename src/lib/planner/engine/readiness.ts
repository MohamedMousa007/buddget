import type { Loose } from '../types'
import { daysBetween } from '../schedule'
import { estimateFor } from '../policy'

const INPUT_KINDS = new Set(['spend', 'commitment', 'debt_min', 'debt_flex', 'known'])
export const LEVELS = ['needs_clarification', 'indicative', 'usable', 'detailed']

/**
 * What the plan rests on. No single score: money is split into confirmed, stated, estimated and observed; missing
 * critical facts are named; market data is dated; feasibility is reported on its own. The level only says how far the
 * data carries the plan, never that the plan is "accurate", and anything that makes the plan wrong caps it.
 */
// The profile checklist: one row per part of a person's money, in plain words. A row is only shown when it applies.
const DOMAINS: Loose[] = [
  ['income', 'Income', (p: Loose) => (p.incomes ?? []).length > 0, () => true],
  ['housing', 'Home', (p: Loose, n: Loose) => Boolean(p.housing) || n.lines.some((l: Loose) => l.group === 'housing'), () => true],
  ['household', 'Household', (p: Loose) => Boolean(p.household), () => true],
  ['food', 'Food', (p: Loose, n: Loose) => n.lines.some((l: Loose) => l.group === 'food' || l.cat === 'family.allowance'), () => true],
  ['utilities', 'Bills and utilities', (p: Loose, n: Loose) => n.lines.some((l: Loose) => l.group === 'utilities'), () => true],
  ['transport', 'Transport', (p: Loose, n: Loose) => p.car !== undefined || n.lines.some((l: Loose) => l.group === 'transport'), () => true],
  ['children', 'Children', (p: Loose, n: Loose) => n.lines.some((l: Loose) => l.group === 'education' || l.cat === 'family.children' || l.cat === 'family.childcare') || n.irregular.some((x: Loose) => x.group === 'education'), (p: Loose) => (p.household?.children?.length ?? 0) > 0],
  ['debts', 'Debts', (p: Loose) => (p.debts ?? []).length > 0, () => true],
  ['subscriptions', 'Subscriptions', (p: Loose, n: Loose) => n.lines.some((l: Loose) => l.group === 'subscriptions'), () => true],
  ['savings', 'Savings', (p: Loose) => (p.accounts ?? []).some((a: Loose) => a.role !== 'spending' && a.type !== 'receivable') || (p.gameya ?? []).length > 0, () => true],
  ['irregular', 'Yearly costs', (p: Loose, n: Loose) => n.irregular.length > 0, () => true],
  ['lifestyle', 'Lifestyle', (p: Loose, n: Loose) => n.lines.some((l: Loose) => l.need === 'want'), () => true],
  ['goals', 'Goals', (p: Loose) => (p.goals ?? []).length > 0, () => true],
]
const CORE = ['income', 'housing', 'food', 'debts']

// QA2-7: "nothing here" is an answer. A part nobody has asked about yet (its question is not open, or not reached) is
// still needed, never listed as known. These are the first words of the question ids that close each part.
const CLOSED_BY: Loose = { income: ['income'], housing: ['housing'], household: ['household'], food: ['food'], utilities: ['utilities', 'bills'], transport: ['transport', 'car'], children: ['children'], debts: ['debts', 'debt', 'owed'], subscriptions: ['subs'], savings: ['savings', 'gameya'], irregular: ['irregular', 'events'], lifestyle: ['lifestyle', 'personal', 'health'], goals: ['goals', 'goal'] }
const saidNone = (profile: Loose, id: Loose) => (profile.answered ?? []).some((a: Loose) => (CLOSED_BY[id] ?? [id]).includes(String(a).split(/[.:]/)[0]))

// No open question is left on these: the household part once its size is answered or left, and bills are asked only of
// someone who does not live with family. With no open question there, "nothing here" is the true state.
const cannotApply = (profile: Loose, id: Loose) => id === 'household' || (id === 'utilities' && profile.housing?.status === 'family')

function checklist(profile: Loose, n: Loose, alloc: Loose, questions: Loose) {
  const estimated = new Set(alloc.lines.filter((l: Loose) => l.prov?.status === 'estimate').map((l: Loose) => l.group))
  return DOMAINS.filter(([, , , applies]) => applies(profile)).map(([id, label, has]) => {
    // A question that only sharpens a known fact (`sharpens`) leaves its part known.
    const open = questions.filter((x: Loose) => x.domain === id && !x.sharpens)
    const status = open.some((x: Loose) => x.critical) ? 'needed' : open.length ? 'question' : estimated.has(id) ? 'estimated' : has(profile, n) ? 'confirmed' : saidNone(profile, id) || cannotApply(profile, id) ? 'nothing' : 'needed'
    return { id, label, status, open: open.map((x: Loose) => x.id) }
  })
}

/**
 * "% known" (D42). One function, so the definition can change in one place. The lines are this month's money as the
 * person lives it: each income, and each cost they carry (needs, dated costs at their monthly pace, debt payments,
 * commitments, subscriptions, everyday lines), in the plan currency. Plan outputs (safety net, goals, extra payments)
 * are not lines. Known = a record, or a value the person entered or confirmed; an estimate is not. A part of life still
 * missing (an open "do you have / how much" question) is a line at its category estimate, unknown: Buddgy's estimate
 * (policy.estimateFor) where it takes a share of income, else policy.questionPrior x income. An accepted estimate is
 * unknown and weighs at least what the part it closes weighed while missing, so accepting one never raises the number.
 * "None" closes the question, so it has no weight. Each line weighs at most 40% of the uncapped total.
 * N = floor(100 x known / total); total 0 gives no number.
 */
const COST_KINDS = new Set(['spend', 'known', 'debt_min', 'commitment'])
export const MISSING_PART: Loose = { 'housing.status': 'housing', 'housing.cost': 'housing', 'food.groceries': 'food', 'utilities.bills': 'utilities', 'transport.any': 'transport', 'car.owned': 'transport', 'children.costs': 'children', 'debts.any': 'debts', 'subs.any': 'subscriptions', 'support.family': 'support', 'irregular.any': 'irregular', 'gameya.any': 'gameya', lifestyle: 'lifestyle', 'personal.any': 'personal', 'health.any': 'health' }
export const KNOWN_CAP = 0.4
export function knownShare(n: Loose, alloc: Loose, questions: Loose, policy: Loose, profile: Loose = {}) {
  const mine = (x: Loose) => (x.prov?.status ?? 'stated') !== 'estimate'
  const partAmount = (part: Loose) => {
    const est = Object.keys(MISSING_PART).filter((id) => MISSING_PART[id] === part).map((id) => estimateFor({ id }, profile, { n }, policy)).find((e) => e?.basis.by === 'share')
    return est ? est.minor : Math.round(n.incomeBasis * (policy.questionPrior[part] ?? 0))
  }
  const lines = [
    ...n.incomes.filter((i: Loose) => i.typical > 0).map((i: Loose) => ({ id: i.id, label: i.label, kind: 'income', amount: i.typical, known: mine(i) })),
    ...alloc.lines.filter((l: Loose) => COST_KINDS.has(l.kind) && (l.steady ?? l.want) > 0).map((l: Loose) => {
      const amount = l.kind === 'spend' ? l.want : l.steady ?? l.want
      const floor = l.prov?.basis?.part ? partAmount(l.prov.basis.part) : 0
      return { id: l.id, label: l.label, kind: l.kind, amount, ...(floor > amount ? { counts: floor } : {}), known: mine(l) }
    }),
  ]
  // QA1-13: a debt whose payment is not known is a part of life still missing, sized like the debts part.
  const parts = [...new Set(questions.map((q: Loose) => MISSING_PART[q.id] ?? (q.id.startsWith('debt.payment:') ? 'debts' : null)).filter(Boolean))]
  const costs = lines.reduce((t, l) => t + l.amount, 0)
  for (const part of parts) {
    const amount = partAmount(part)
    if (amount > 0) lines.push({ id: `missing.${part}`, label: part, kind: 'missing', missing: part, amount, known: false })
  }
  // QA1-3, D42: income still to be asked is missing money, so "100% known" cannot be reached on costs alone. With no
  // income to take a share of, it weighs what the costs already given weigh (the month's money is at least that).
  if (questions.some((q: Loose) => q.id === 'income.any') && costs > 0) lines.push({ id: 'missing.income', label: 'income', kind: 'missing', missing: 'income', amount: costs, known: false })
  const uncapped = lines.reduce((s, l) => s + (l.counts ?? l.amount), 0)
  const cap = Math.round(KNOWN_CAP * uncapped)
  for (const l of lines) l.weight = Math.min(l.counts ?? l.amount, cap)
  const total = lines.reduce((s, l) => s + l.weight, 0)
  const known = lines.filter((l) => l.known).reduce((s, l) => s + l.weight, 0)
  return { lines, uncapped, total, known, unknown: total - known, percent: total > 0 ? Math.floor((100 * known) / total) : null }
}

export function readiness(profile: Loose, n: Loose, alloc: Loose, cf: Loose, snap: Loose, questions: Loose, policy: Loose) {
  const inputs = alloc.lines.filter((l: Loose) => INPUT_KINDS.has(l.kind) && l.want > 0)
  // Observed means matched to real transactions; the prototype has none, so it is always 0.
  const split = (items: Loose, amount: Loose) => {
    const by: Loose = { confirmed: 0, stated: 0, estimate: 0, observed: 0 }
    for (const x of items) by[x.prov?.status ?? 'stated'] += amount(x)
    const total = by.confirmed + by.stated + by.estimate + by.observed
    const share = (k: Loose) => (total > 0 ? by[k] / total : 0)
    return { ...by, total, confirmedShare: share('confirmed'), estimateShare: share('estimate'), observedShare: share('observed') }
  }
  const outgo = split(inputs, (l: Loose) => l.want)
  const income = split(n.incomes, (i: Loose) => i.typical)
  const estimates = inputs.filter((l: Loose) => l.prov?.status === 'estimate').map((l: Loose) => ({ id: l.id, label: l.label, amount: l.want, source: l.prov.ref ?? null, date: l.prov.at ?? null, note: l.prov.note ?? null }))

  const converted = [...inputs, ...n.incomes, ...n.debts, ...n.accounts].filter((x) => x.conv?.via)
  const used = (kind: Loose) => converted.some((x) => x.conv.via.kind === kind)
  const age = (d: Loose) => daysBetween(d, n.asOf)
  const max = policy.maxAgeDays
  const fresh = (what: Loose, asOf: Loose, maxAge: Loose, inUse: Loose) => ({ what, asOf: asOf ?? null, ageDays: asOf ? age(asOf) : null, maxAgeDays: maxAge, inUse, state: !inUse ? 'not used' : !asOf ? 'missing' : age(asOf) <= maxAge ? 'fresh' : 'stale' })
  const fxDates = Object.values<Loose>(snap.fx ?? {}).map((r: Loose) => r.asOf).sort()
  const rateInUse = n.debts.length > 0
  const freshness = [
    fresh('Exchange rates', fxDates[0] ?? snap.asOf, max.fx, used('fx')),
    fresh('Gold price', snap.gold?.asOf, max.gold, used('gold')),
    fresh('Saving rate (term)', snap.safeReturn?.asOf, max.termRate, rateInUse && n.threshold.basis === 'term'),
    fresh('Saving rate (liquid)', snap.liquidRate?.asOf, max.liquidRate, rateInUse && n.threshold.basis === 'liquid'),
    fresh('Inflation range', snap.inflation?.asOf, max.inflation, n.goals.some((g: Loose) => g.indexed)),
  ]

  const fxIncome = n.incomes.filter((i: Loose) => i.conv.via).reduce((s: Loose, i: Loose) => s + i.typical, 0)
  const goldDebt = n.debts.filter((d: Loose) => d.conv?.via?.kind === 'gold').reduce((s: Loose, d: Loose) => s + d.balance, 0)
  const critical = questions.filter((x: Loose) => x.critical)
  const unknownPayments = n.debts.filter((d: Loose) => d.paymentUnknown).length
  const stale = freshness.some((f) => f.state === 'stale' || f.state === 'missing')
  const asked = alloc.lines.reduce((s: Loose, l: Loose) => s + l.want, 0)

  // Being complete on what was entered is not enough: a level also needs the parts of the picture that were never
  // asked about to be closed, either with a record or with an explicit "none".
  const list = checklist(profile, n, alloc, questions)
  const closed = (ids: Loose) => list.filter((d) => ids.includes(d.id)).every((d) => ['confirmed', 'nothing', 'estimated'].includes(d.status))
  let level = 'indicative'
  if (n.incomeBasis <= 0) level = 'needs_clarification'
  else if (list.every((d) => d.status === 'confirmed' || d.status === 'nothing') && unknownPayments === 0 && outgo.observedShare >= policy.levelShares.detailed) level = 'detailed'
  else if (critical.length === 0 && unknownPayments === 0 && closed(CORE) && outgo.total > 0 && outgo.confirmedShare >= policy.levelShares.usable) level = 'usable'

  // Caps: anything that makes the plan wrong in money keeps it a sketch; anything assumed keeps it below the top.
  const caps: Loose = []
  const capAt = (lvl: Loose, why: Loose, when: Loose) => when && caps.push({ level: lvl, why })
  capAt('indicative', 'some money was left out', n.warnings.some((w: Loose) => w.drops))
  capAt('indicative', 'a question that changes the plan is open', critical.length > 0)
  capAt('indicative', 'cash runs short before a pay day', cf.timingGap > 0 && !cf.note)
  capAt('indicative', 'cash on hand is not known', cf.openingUnknownGap > 0)
  capAt('indicative', 'the plan explains too little of the income', asked < policy.unexplainedShare * n.incomeBasis)
  capAt('usable', 'an interest rate is unknown', n.debts.some((d: Loose) => d.aprUnknown))
  capAt('usable', 'a due day is assumed', n.debts.some((d: Loose) => d.dueAssumed) || n.commitments.some((c: Loose) => c.dueAssumed))
  capAt('usable', 'some market data is out of date', stale)
  // Council rule 18: never "detailed" while a pay-day range is still to be asked (the household part already holds it back).
  capAt('usable', 'a pay-day range is not asked yet', questions.some((x: Loose) => x.id.startsWith('income.window:')))
  if (level !== 'needs_clarification') for (const c of caps) if (LEVELS.indexOf(c.level) < LEVELS.indexOf(level)) level = c.level

  const known = knownShare(n, alloc, questions, policy, profile)
  const weekly = (n.essentialMonthly * 12) / 52
  const goalLines = alloc.lines.filter((l: Loose) => l.kind === 'goal')
  const lifestyle = alloc.lines.filter((l: Loose) => l.kind === 'spend' && l.need === 'want')
  return {
    level, caps, checklist: list, outgo, income, estimates, freshness, known, knownPercent: known.percent, critical: critical.map((x: Loose) => x.id), unknownPayments,
    exposure: { fxIncomeShare: n.incomeTypical > 0 ? fxIncome / n.incomeTypical : 0, goldDebt },
    improve: questions.slice(0, 3).map((x: Loose) => ({ id: x.id, ask: x.ask, stake: x.stake })),
    // The four parts of financial well-being (CFPB): day-to-day control, absorbing a shock, goals on track, room to choose.
    wellbeing: {
      dayToDay: { covered: alloc.mode === 'ok' && cf.timingGap === 0, shortfall: alloc.shortfall, timingGap: cf.timingGap, firstGapDate: cf.firstGapDate },
      shock: { reserveNow: n.reserve.now, weeksCovered: weekly > 0 ? Math.round((n.reserve.now / weekly) * 10) / 10 : null, starterTarget: n.reserve.starterTarget },
      goals: { funded: goalLines.filter((l: Loose) => l.want > 0 && l.funded >= l.want).length, total: goalLines.filter((l: Loose) => l.want > 0).length },
      room: { free: alloc.free, lifestyleKept: lifestyle.reduce((s: Loose, l: Loose) => s + l.funded, 0), lifestyleWanted: lifestyle.reduce((s: Loose, l: Loose) => s + l.want, 0) },
    },
  }
}
