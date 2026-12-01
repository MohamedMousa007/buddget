import { daysBetween } from './schedule.js'

const INPUT_KINDS = new Set(['spend', 'commitment', 'debt_min', 'debt_flex', 'sinking'])

// Product choices, not science: where "usable" and "detailed" begin. Shown to the owner as such.
export const LEVEL_RULES = { usableShare: 0.6, detailedShare: 0.85 }

/**
 * What the plan rests on. No single score: money is split into confirmed, stated and estimated; missing critical
 * facts are named; market data is dated; feasibility is reported on its own. The level only says how far the data
 * carries the plan, never that the plan is "accurate".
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
  const alias = { utilities: 'utilities', transport: 'transport', food: 'food', housing: 'housing' }
  return DOMAINS.filter(([, , , applies]) => applies(profile)).map(([id, label, has]) => {
    const open = questions.filter((x) => x.domain === id)
    const status = open.some((x) => x.critical) ? 'needed' : open.length ? 'question' : estimated.has(alias[id] ?? id) ? 'estimated' : has(profile, n) ? 'confirmed' : 'nothing'
    return { id, label, status, open: open.map((x) => x.id) }
  })
}

export function readiness(profile, n, alloc, cf, snap, questions) {
  const inputs = alloc.lines.filter((l) => INPUT_KINDS.has(l.kind) && l.want > 0)
  const split = (items, amount) => {
    const by = { confirmed: 0, stated: 0, estimate: 0 }
    for (const x of items) by[x.prov?.status ?? 'stated'] += amount(x)
    const total = by.confirmed + by.stated + by.estimate
    return { ...by, total, confirmedShare: total > 0 ? by.confirmed / total : 0, estimateShare: total > 0 ? by.estimate / total : 0 }
  }
  const outgo = split(inputs, (l) => l.want)
  const income = split(n.incomes, (i) => i.typical)
  const estimates = inputs.filter((l) => l.prov?.status === 'estimate').map((l) => ({ id: l.id, label: l.label, amount: l.want, source: l.prov.ref ?? null, date: l.prov.at ?? null, note: l.prov.note ?? null }))

  const converted = [...inputs, ...n.incomes, ...n.debts, ...n.accounts].filter((x) => x.conv?.via)
  const used = (kind) => converted.some((x) => x.conv.via.kind === kind)
  const age = (d) => daysBetween(d, n.asOf)
  const fresh = (what, asOf, maxAge, inUse) => ({ what, asOf, ageDays: age(asOf), maxAgeDays: maxAge, inUse, state: !inUse ? 'not used' : age(asOf) <= maxAge ? 'fresh' : 'stale' })
  const fxDates = Object.values(snap.fx).map((r) => r.asOf).sort()
  const freshness = [
    fresh('Exchange rates', fxDates[0] ?? snap.asOf, snap.maxAgeDays.fx, used('fx')),
    fresh('Gold price', snap.gold?.asOf ?? snap.asOf, snap.maxAgeDays.gold, used('gold')),
    fresh('Cost estimates', snap.estimatesAsOf ?? snap.asOf, snap.maxAgeDays.estimates, estimates.length > 0),
  ]

  const fxIncome = n.incomes.filter((i) => i.conv.via).reduce((s, i) => s + i.typical, 0)
  const goldDebt = n.debts.filter((d) => d.conv.via?.kind === 'gold').reduce((s, d) => s + d.balance, 0)
  const critical = questions.filter((x) => x.critical)
  const unknownPayments = n.debts.filter((d) => !d.scheduled && d.consequence !== 'relational').length
  const stale = freshness.some((f) => f.state === 'stale')

  // Being complete on what was entered is not enough: a level also needs the parts of the picture that were never
  // asked about to be closed, either with a record or with an explicit "none".
  const list = checklist(profile, n, alloc, questions)
  const closed = (ids) => list.filter((d) => ids.includes(d.id)).every((d) => d.status === 'confirmed' || d.status === 'nothing' || d.status === 'estimated')
  let level = 'indicative'
  if (n.incomeBasis <= 0) level = 'needs_clarification'
  else if (list.every((d) => d.status === 'confirmed' || d.status === 'nothing') && unknownPayments === 0 && income.confirmedShare === 1 && outgo.confirmedShare >= LEVEL_RULES.detailedShare && !stale) level = 'detailed'
  else if (critical.length === 0 && unknownPayments === 0 && closed(CORE) && outgo.total > 0 && outgo.confirmedShare >= LEVEL_RULES.usableShare) level = 'usable'

  const weekly = (n.essentialMonthly * 12) / 52
  const goalLines = alloc.lines.filter((l) => l.kind === 'goal')
  const lifestyle = alloc.lines.filter((l) => l.kind === 'spend' && l.need === 'want')
  return {
    level, checklist: list, outgo, income, estimates, freshness, critical: critical.map((x) => x.id), unknownPayments,
    exposure: { fxIncomeShare: n.incomeTypical > 0 ? fxIncome / n.incomeTypical : 0, goldDebt },
    improve: questions.slice(0, 3).map((x) => ({ id: x.id, ask: x.ask, stake: x.stake })),
    // The four parts of financial well-being (CFPB): day-to-day control, absorbing a shock, goals on track, room to choose.
    wellbeing: {
      dayToDay: { covered: alloc.mode === 'ok', shortfall: alloc.shortfall, timingGap: cf.timingGap, firstGapDate: cf.firstGapDate },
      shock: { reserveNow: n.reserve.now, weeksCovered: weekly > 0 ? Math.round((n.reserve.now / weekly) * 10) / 10 : null, starterTarget: n.reserve.starterTarget },
      goals: { funded: goalLines.filter((l) => l.want > 0 && l.funded >= l.want).length, total: goalLines.filter((l) => l.want > 0).length },
      room: { free: alloc.free, lifestyleKept: lifestyle.reduce((s, l) => s + l.funded, 0), lifestyleWanted: lifestyle.reduce((s, l) => s + l.want, 0) },
    },
  }
}
