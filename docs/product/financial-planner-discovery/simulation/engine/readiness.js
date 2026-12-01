import { daysBetween } from './schedule.js'

const INPUT_KINDS = new Set(['spend', 'commitment', 'debt_min', 'debt_flex', 'known'])
export const LEVELS = ['needs_clarification', 'indicative', 'usable', 'detailed']

/**
 * What the plan rests on. No single score: money is split into confirmed, stated, estimated and observed; missing
 * critical facts are named; market data is dated; feasibility is reported on its own. The level only says how far the
 * data carries the plan, never that the plan is "accurate", and anything that makes the plan wrong caps it.
 */
// The profile checklist: one row per part of a person's money, in plain words. A row is only shown when it applies.
const DOMAINS = [
  ['income', 'Income', (p) => (p.incomes ?? []).length > 0, () => true],
  ['housing', 'Home', (p, n) => Boolean(p.housing) || n.lines.some((l) => l.group === 'housing'), () => true],
  ['household', 'Household', (p) => Boolean(p.household), () => true],
  ['food', 'Food', (p, n) => n.lines.some((l) => l.group === 'food' || l.cat === 'family.allowance'), () => true],
  ['utilities', 'Bills and utilities', (p, n) => n.lines.some((l) => l.group === 'utilities'), () => true],
  ['transport', 'Transport', (p, n) => p.car !== undefined || n.lines.some((l) => l.group === 'transport'), () => true],
  ['children', 'Children', (p, n) => n.lines.some((l) => l.group === 'education' || l.cat === 'family.children' || l.cat === 'family.childcare') || n.irregular.some((x) => x.group === 'education'), (p) => (p.household?.children?.length ?? 0) > 0],
  ['debts', 'Debts', (p) => (p.debts ?? []).length > 0, () => true],
  ['subscriptions', 'Subscriptions', (p, n) => n.lines.some((l) => l.group === 'subscriptions'), () => true],
  ['savings', 'Savings', (p) => (p.accounts ?? []).some((a) => a.role !== 'spending') || (p.gameya ?? []).length > 0, () => true],
  ['irregular', 'Yearly costs', (p, n) => n.irregular.length > 0, () => true],
  ['lifestyle', 'Lifestyle', (p, n) => n.lines.some((l) => l.need === 'want'), () => true],
  ['goals', 'Goals', (p) => (p.goals ?? []).length > 0, () => true],
]
const CORE = ['income', 'housing', 'food', 'debts']

function checklist(profile, n, alloc, questions) {
  const estimated = new Set(alloc.lines.filter((l) => l.prov?.status === 'estimate').map((l) => l.group))
  return DOMAINS.filter(([, , , applies]) => applies(profile)).map(([id, label, has]) => {
    const open = questions.filter((x) => x.domain === id)
    const status = open.some((x) => x.critical) ? 'needed' : open.length ? 'question' : estimated.has(id) ? 'estimated' : has(profile, n) ? 'confirmed' : 'nothing'
    return { id, label, status, open: open.map((x) => x.id) }
  })
}

export function readiness(profile, n, alloc, cf, snap, questions, policy) {
  const inputs = alloc.lines.filter((l) => INPUT_KINDS.has(l.kind) && l.want > 0)
  // Observed means matched to real transactions; the prototype has none, so it is always 0.
  const split = (items, amount) => {
    const by = { confirmed: 0, stated: 0, estimate: 0, observed: 0 }
    for (const x of items) by[x.prov?.status ?? 'stated'] += amount(x)
    const total = by.confirmed + by.stated + by.estimate + by.observed
    const share = (k) => (total > 0 ? by[k] / total : 0)
    return { ...by, total, confirmedShare: share('confirmed'), estimateShare: share('estimate'), observedShare: share('observed') }
  }
  const outgo = split(inputs, (l) => l.want)
  const income = split(n.incomes, (i) => i.typical)
  const estimates = inputs.filter((l) => l.prov?.status === 'estimate').map((l) => ({ id: l.id, label: l.label, amount: l.want, source: l.prov.ref ?? null, date: l.prov.at ?? null, note: l.prov.note ?? null }))

  const converted = [...inputs, ...n.incomes, ...n.debts, ...n.accounts].filter((x) => x.conv?.via)
  const used = (kind) => converted.some((x) => x.conv.via.kind === kind)
  const age = (d) => daysBetween(d, n.asOf)
  const max = policy.maxAgeDays
  const fresh = (what, asOf, maxAge, inUse) => ({ what, asOf: asOf ?? null, ageDays: asOf ? age(asOf) : null, maxAgeDays: maxAge, inUse, state: !inUse ? 'not used' : !asOf ? 'missing' : age(asOf) <= maxAge ? 'fresh' : 'stale' })
  const fxDates = Object.values(snap.fx ?? {}).map((r) => r.asOf).sort()
  const rateInUse = n.debts.length > 0
  const freshness = [
    fresh('Exchange rates', fxDates[0] ?? snap.asOf, max.fx, used('fx')),
    fresh('Gold price', snap.gold?.asOf, max.gold, used('gold')),
    fresh('Cost estimates', snap.estimatesAsOf, max.estimates, estimates.length > 0),
    fresh('Saving rate (term)', snap.safeReturn?.asOf, max.termRate, rateInUse && n.threshold.basis === 'term'),
    fresh('Saving rate (liquid)', snap.liquidRate?.asOf, max.liquidRate, rateInUse && n.threshold.basis === 'liquid'),
    fresh('Inflation', snap.inflationYoY?.asOf, max.inflation, n.goals.some((g) => g.indexed)),
  ]

  const fxIncome = n.incomes.filter((i) => i.conv.via).reduce((s, i) => s + i.typical, 0)
  const goldDebt = n.debts.filter((d) => d.conv?.via?.kind === 'gold').reduce((s, d) => s + d.balance, 0)
  const critical = questions.filter((x) => x.critical)
  const unknownPayments = n.debts.filter((d) => d.paymentUnknown).length
  const stale = freshness.some((f) => f.state === 'stale' || f.state === 'missing')
  const asked = alloc.lines.reduce((s, l) => s + l.want, 0)

  // Being complete on what was entered is not enough: a level also needs the parts of the picture that were never
  // asked about to be closed, either with a record or with an explicit "none".
  const list = checklist(profile, n, alloc, questions)
  const closed = (ids) => list.filter((d) => ids.includes(d.id)).every((d) => ['confirmed', 'nothing', 'estimated'].includes(d.status))
  let level = 'indicative'
  if (n.incomeBasis <= 0) level = 'needs_clarification'
  else if (list.every((d) => d.status === 'confirmed' || d.status === 'nothing') && unknownPayments === 0 && outgo.observedShare >= policy.levelShares.detailed) level = 'detailed'
  else if (critical.length === 0 && unknownPayments === 0 && closed(CORE) && outgo.total > 0 && outgo.confirmedShare >= policy.levelShares.usable) level = 'usable'

  // Caps: anything that makes the plan wrong in money keeps it a sketch; anything assumed keeps it below the top.
  const caps = []
  const capAt = (lvl, why, when) => when && caps.push({ level: lvl, why })
  capAt('indicative', 'some money was left out', n.warnings.some((w) => w.drops))
  capAt('indicative', 'a question that changes the plan is open', critical.length > 0)
  capAt('indicative', 'cash runs short before a pay day', cf.timingGap > 0)
  capAt('indicative', 'the plan explains too little of the income', asked < policy.unexplainedShare * n.incomeBasis)
  capAt('usable', 'an interest rate is unknown', n.debts.some((d) => d.aprUnknown))
  capAt('usable', 'a due day is assumed', n.debts.some((d) => d.dueAssumed) || n.commitments.some((c) => c.dueAssumed))
  capAt('usable', 'some market data is out of date', stale)
  if (level !== 'needs_clarification') for (const c of caps) if (LEVELS.indexOf(c.level) < LEVELS.indexOf(level)) level = c.level

  const weekly = (n.essentialMonthly * 12) / 52
  const goalLines = alloc.lines.filter((l) => l.kind === 'goal')
  const lifestyle = alloc.lines.filter((l) => l.kind === 'spend' && l.need === 'want')
  return {
    level, caps, checklist: list, outgo, income, estimates, freshness, critical: critical.map((x) => x.id), unknownPayments,
    exposure: { fxIncomeShare: n.incomeTypical > 0 ? fxIncome / n.incomeTypical : 0, goldDebt },
    improve: questions.slice(0, 3).map((x) => ({ id: x.id, ask: x.ask, stake: x.stake })),
    // The four parts of financial well-being (CFPB): day-to-day control, absorbing a shock, goals on track, room to choose.
    wellbeing: {
      dayToDay: { covered: alloc.mode === 'ok' && cf.timingGap === 0, shortfall: alloc.shortfall, timingGap: cf.timingGap, firstGapDate: cf.firstGapDate },
      shock: { reserveNow: n.reserve.now, weeksCovered: weekly > 0 ? Math.round((n.reserve.now / weekly) * 10) / 10 : null, starterTarget: n.reserve.starterTarget },
      goals: { funded: goalLines.filter((l) => l.want > 0 && l.funded >= l.want).length, total: goalLines.filter((l) => l.want > 0).length },
      room: { free: alloc.free, lifestyleKept: lifestyle.reduce((s, l) => s + l.funded, 0), lifestyleWanted: lifestyle.reduce((s, l) => s + l.want, 0) },
    },
  }
}
