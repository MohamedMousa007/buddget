import { POLICY } from './policy.js'
import { normalize } from './normalize.js'
import { allocate, SCENARIOS } from './allocate.js'
import { cashflow } from './cashflow.js'
import { payoffPlan } from './debts.js'
import { readiness } from './readiness.js'
import { nextQuestions } from './questions.js'
import { hash } from './money.js'
import { addMonths } from './schedule.js'

export const ENGINE_VERSION = 'sim-0.2'

const fundedOf = (alloc, id) => alloc.lines.find((l) => l.id === id)?.funded ?? 0

function debtOutlook(n, alloc) {
  const monthlyOf = (d) => (d.scheduled ? fundedOf(alloc, `${d.id}#min`) : fundedOf(alloc, `${d.id}#flex`))
  const items = n.debts.filter((d) => d.balance > 0).map((d) => ({ id: d.id, kind: d.kind, apr: d.apr, balance: d.balance, monthly: monthlyOf(d) }))
  const extra = alloc.lines.filter((l) => l.kind === 'debt_extra').reduce((s, l) => s + l.funded, 0)
  const chosen = payoffPlan(items, extra, alloc.strategy)
  const of = (id) => chosen.debts.find((x) => x.id === id)
  return {
    extra, chosen,
    minimumOnly: payoffPlan(items, 0, alloc.strategy),
    avalanche: payoffPlan(items, extra, 'avalanche'),
    snowball: payoffPlan(items, extra, 'snowball'),
    perDebt: n.debts.map((d) => ({
      id: d.id, label: d.label, creditor: d.creditor, kind: d.kind, consequence: d.consequence, balance: d.balance, orig: d.orig, conv: d.conv,
      apr: d.apr, aprEstimated: d.aprEstimated, monthly: monthlyOf(d), months: of(d.id)?.months ?? null, interest: of(d.id)?.interest ?? 0,
      never: of(d.id)?.never ?? false, paymentUnknown: !d.scheduled && d.consequence !== 'relational',
    })),
  }
}

function goalOutlook(n, alloc, asOf) {
  return n.goals.map((g) => {
    const funded = fundedOf(alloc, g.id)
    const months = g.remaining === 0 ? 0 : g.remaining !== null && funded > 0 ? Math.ceil(g.remaining / funded) : null
    return {
      id: g.id, label: g.label, targetToday: g.targetToday, target: g.target, saved: g.saved, inflow: g.inflow, remaining: g.remaining,
      deadline: g.deadline, needed: g.pace, funded, shortBy: Math.max(0, g.pace - funded), months,
      date: months !== null ? addMonths(asOf, months) : null, onTime: g.deadline ? months !== null && months <= g.months : null,
    }
  })
}

/** Known lumpy costs: will the set-aside be there on the due date, and how much of the pace is first-year catch-up. */
function sinkingOutlook(n, alloc) {
  return n.irregular.map((x) => {
    const funded = fundedOf(alloc, x.id)
    const ready = x.saved + x.inflow + funded * x.months
    return { id: x.id, label: x.label, amount: x.amount, due: x.due, saved: x.saved, inflow: x.inflow, pace: x.pace, paceAfter: x.paceAfter, funded, shortAtDue: Math.max(0, x.amount - ready), catchUp: x.paceAfter !== null ? Math.max(0, x.pace - x.paceAfter) * x.months : 0 }
  })
}

function reserveOutlook(n, alloc) {
  const s = fundedOf(alloc, 'reserve.starter')
  const f = fundedOf(alloc, 'reserve.full')
  const starterGap = Math.max(0, n.reserve.starterTarget - n.reserve.now)
  const fullGap = Math.max(0, n.reserve.fullTarget - Math.max(n.reserve.now, n.reserve.starterTarget))
  return {
    ...n.reserve, starterFunded: s, fullFunded: f,
    starterMonths: starterGap === 0 ? 0 : s > 0 ? Math.ceil(starterGap / s) : null,
    fullMonths: fullGap === 0 ? 0 : f > 0 ? Math.ceil(fullGap / f) : null,
  }
}

function summarise(n, alloc) {
  const lifestyle = alloc.lines.filter((l) => l.kind === 'spend' && l.trim > 0)
  return { mode: alloc.mode, shortfall: alloc.shortfall, free: alloc.free, trims: lifestyle.reduce((s, l) => s + l.trim, 0), trimmed: lifestyle.map((l) => ({ id: l.id, label: l.label, by: l.trim })) }
}

/** Dated events that free money later: an instalment plan ending, a savings circle finishing. */
function freeing(n, alloc, asOf) {
  const out = []
  for (const d of n.debts) if (d.scheduled && d.remaining) out.push({ date: addMonths(asOf, d.remaining), label: `${d.label} ends`, amount: fundedOf(alloc, `${d.id}#min`) })
  for (const c of n.commitments) if (c.endsOn) out.push({ date: c.endsOn, label: `${c.label} ends`, amount: fundedOf(alloc, c.id) })
  return out.sort((a, b) => (a.date < b.date ? -1 : 1))
}

/** What breaks first if a named input moves. Each variant is a full re-run of the same engine, not an approximation. */
function sensitivity(profile, snap, policy, asOf, scenario, base) {
  const prefs = profile.prefs ?? {}
  const variants = [
    { id: 'income-10', label: 'Income 10% lower', income: 0.9 },
    { id: 'income-20', label: 'Income 20% lower', income: 0.8 },
  ]
  if (snap.gold && base.n.debts.some((d) => d.conv.via?.kind === 'gold')) variants.push({ id: 'gold+10', label: 'Gold 10% dearer', snap: { ...snap, gold: { ...snap.gold, perGram24k: snap.gold.perGram24k * 1.1 } } })
  const foreign = [...new Set(base.n.incomes.filter((i) => i.conv.via?.kind === 'fx').map((i) => i.conv.orig.cur))]
  for (const c of foreign) variants.push({ id: `fx-10:${c}`, label: `${c} 10% weaker against ${profile.planCur}`, snap: { ...snap, fx: { ...snap.fx, [c]: { ...snap.fx[c], perUnit: snap.fx[c].perUnit * 0.9 } } } })
  const tierTotals = (a) => a.parts.reduce((m, p) => ({ ...m, [p.tier]: (m[p.tier] ?? 0) + p.funded }), {})
  const before = tierTotals(base.alloc)
  return variants.map((v) => {
    const n = normalize(profile, v.snap ?? snap, policy, asOf)
    if (v.income) n.incomeBasis = Math.round(n.incomeBasis * v.income)
    const a = allocate(n, policy, v.snap ?? snap, scenario, prefs)
    const after = tierTotals(a)
    return { id: v.id, label: v.label, ...summarise(n, a), reduced: Object.keys(before).filter((t) => (after[t] ?? 0) < before[t]), debtChange: n.debts.reduce((s, d) => s + d.balance, 0) - base.n.debts.reduce((s, d) => s + d.balance, 0) }
  })
}

/**
 * profile + snapshot + policy + date -> plan. No clock, no randomness, no network: the same inputs always give the same
 * plan, and the plan carries a hash of those inputs so any figure can be reproduced later.
 */
export function buildPlan(profile, snap, opts = {}) {
  const policy = { ...POLICY, ...(opts.policy ?? {}) }
  const asOf = opts.asOf ?? snap.asOf
  const scenario = opts.scenario ?? profile.prefs?.scenario ?? 'recommended'
  const prefs = profile.prefs ?? {}
  const n = normalize(profile, snap, policy, asOf)
  const alloc = allocate(n, policy, snap, scenario, prefs)
  const cf = cashflow(n, alloc, policy)
  const questions = nextQuestions(profile, n, alloc)
  return {
    meta: { engine: ENGINE_VERSION, policy: policy.version, snapshot: snap.id, asOf, scenario, inputHash: hash({ profile, snap, policy, asOf, scenario }) },
    cur: n.planCur, n, alloc, cashflow: cf,
    debts: debtOutlook(n, alloc), goals: goalOutlook(n, alloc, asOf), reserve: reserveOutlook(n, alloc), sinking: sinkingOutlook(n, alloc),
    questions, quality: readiness(profile, n, alloc, cf, snap, questions), freeing: freeing(n, alloc, asOf),
    scenarios: SCENARIOS.map((s) => ({ scenario: s, ...summarise(n, s === scenario ? alloc : allocate(n, policy, snap, s, prefs)) })),
    sensitivity: opts.sensitivity === false ? [] : sensitivity(profile, snap, policy, asOf, scenario, { n, alloc }),
    warnings: n.warnings,
  }
}
