import { POLICY } from './policy.js'
import { normalize } from './normalize.js'
import { allocate, SCENARIOS } from './allocate.js'
import { cashflow } from './cashflow.js'
import { payoffPlan } from './debts.js'
import { project } from './project.js'
import { readiness } from './readiness.js'
import { nextQuestions } from './questions.js'
import { hash } from './money.js'
import { addMonths, monthsUntil } from './schedule.js'

export const ENGINE_VERSION = 'sim-0.3'

const fundedOf = (alloc, id) => alloc.lines.find((l) => l.id === id)?.funded ?? 0
const monthsTo = (asOf, date) => (date === null ? null : date <= asOf ? 0 : monthsUntil(asOf, date))

function debtOutlook(n, alloc, proj, policy) {
  const monthlyOf = (d) => (d.scheduled ? fundedOf(alloc, `${d.id}#min`) : fundedOf(alloc, `${d.id}#flex`))
  const items = n.debts.filter((d) => d.balance > 0).map((d) => ({ ...d, monthly: monthlyOf(d) }))
  const extra = alloc.lines.filter((l) => l.kind === 'debt_extra').reduce((s, l) => s + l.funded, 0)
  const run = (x, strategy) => payoffPlan(items, x, strategy, policy.payoffMaxMonths)
  const chosen = run(extra, alloc.strategy)
  const of = (id) => chosen.debts.find((x) => x.id === id)
  return {
    extra, chosen, minimumOnly: run(0, alloc.strategy), avalanche: run(extra, 'avalanche'), snowball: run(extra, 'snowball'),
    perDebt: n.debts.map((d) => {
      // Inside the projection the date comes from the roll-forward; beyond it, from the payoff run at today's funding.
      const date = proj.debts.find((x) => x.id === d.id)?.date ?? null
      const o = of(d.id)
      return {
        id: d.id, label: d.label, creditor: d.creditor, kind: d.kind, standing: d.standing, balance: d.balance, orig: d.orig, conv: d.conv,
        apr: d.apr, effApr: d.effApr, rateType: d.rateType, aprUnknown: d.aprUnknown, balanceUnknown: d.balanceUnknown, negAm: d.negAm, costly: d.costly,
        monthly: monthlyOf(d), date, months: date ? monthsTo(n.asOf, date) : o?.months ?? null, beyondProjection: !date && Boolean(o?.months),
        interest: o?.interest ?? 0, interestIncluded: !d.aprUnknown, contractual: Boolean(d.flat), never: d.balanceUnknown ? false : o?.never ?? false,
        paymentUnknown: d.paymentUnknown,
        // A family debt the lender expects back by a date: late when the plan clears it after that date, or not at all.
        expectedBy: d.expected ? addMonths(n.asOf, d.expectMonths) : null,
        late: d.expected && (date === null || date > addMonths(n.asOf, d.expectMonths)),
      }
    }),
  }
}

function goalOutlook(n, alloc, proj, options) {
  return n.goals.map((g) => {
    const funded = fundedOf(alloc, g.id)
    const date = proj.goals.find((x) => x.id === g.id)?.date ?? null
    return {
      id: g.id, label: g.label, targetToday: g.targetToday, target: g.target, indexed: g.indexed, saved: g.saved, inflow: g.inflow, remaining: g.remaining,
      deadline: g.deadline, past: g.past, needed: g.pace, funded, shortBy: Math.max(0, g.pace - funded),
      date, months: monthsTo(n.asOf, date), onTime: g.deadline && !g.past ? date !== null && date <= g.deadline : null,
      options: options[g.id] ?? null,
    }
  })
}

/** For a goal that is late or unfunded: the earliest date on this plan, and the date if it were put first. */
function goalOptions(n, alloc, proj, policy, snap, scenario, prefs) {
  const out = {}
  const top = Math.min(0, ...n.goals.map((g) => g.priority)) - 1
  for (const g of n.goals) {
    if (g.past || !g.remaining) continue
    const date = proj.goals.find((x) => x.id === g.id).date
    const late = date === null || (g.deadline && date > g.deadline) || fundedOf(alloc, g.id) === 0
    if (!late) continue
    const first = project({ ...n, goals: n.goals.map((x) => (x.id === g.id ? { ...x, priority: top } : x)) }, policy, snap, scenario, prefs)
    const firstDate = first.goals.find((x) => x.id === g.id).date
    const slips = n.goals.filter((x) => x.id !== g.id).map((x) => ({ id: x.id, label: x.label, from: proj.goals.find((y) => y.id === x.id).date, to: first.goals.find((y) => y.id === x.id).date }))
      .filter((x) => x.from !== x.to && (x.to === null || (x.from !== null && x.to > x.from)))
    out[g.id] = { earliest: date, first: firstDate, slips, until: proj.until }
  }
  return out
}

/** Known costs: will the money be there on the due date (from the roll-forward), and how much is first-year catch-up. */
function sinkingOutlook(n, alloc, proj) {
  return n.irregular.map((x) => {
    const funded = fundedOf(alloc, x.id)
    const p = proj.known.find((k) => k.id === x.id)
    return {
      id: x.id, label: x.label, amount: x.amount, due: x.due, past: x.past, saved: x.saved, inflow: x.inflow, fromCash: x.fromCash, pace: x.pace, paceAfter: x.paceAfter, funded,
      shortAtDue: x.past ? x.amount : p?.short ?? 0, catchUp: x.paceAfter !== null && !x.past ? Math.max(0, x.pace - x.paceAfter) * x.months : 0,
    }
  })
}

function reserveOutlook(n, alloc, proj) {
  return {
    ...n.reserve, starterFunded: fundedOf(alloc, 'reserve.starter'), fullFunded: fundedOf(alloc, 'reserve.full'),
    starterDate: proj.reserve.starterDate, fullDate: proj.reserve.fullDate,
    starterMonths: monthsTo(n.asOf, proj.reserve.starterDate), fullMonths: monthsTo(n.asOf, proj.reserve.fullDate),
  }
}

function summarise(n, alloc) {
  const lifestyle = alloc.lines.filter((l) => l.kind === 'spend' && l.trim > 0)
  return { mode: alloc.mode, shortfall: alloc.shortfall, free: alloc.free, trims: lifestyle.reduce((s, l) => s + l.trim, 0), trimmed: lifestyle.map((l) => ({ id: l.id, label: l.label, by: l.trim })) }
}

/** What breaks first if a named input moves. Each variant is a full re-run of the same allocation, not an approximation. */
function sensitivity(profile, snap, policy, asOf, scenario, base) {
  const prefs = profile.prefs ?? {}
  const S = policy.sensitivity
  const pct = (x) => Math.round(Math.abs(1 - x) * 100)
  const variants = S.income.map((x) => ({ id: `income-${pct(x)}`, label: `Income ${pct(x)}% lower`, income: x }))
  if (snap.gold && base.n.debts.some((d) => d.conv?.via?.kind === 'gold')) variants.push({ id: `gold+${pct(S.goldUp)}`, label: `Gold ${pct(S.goldUp)}% dearer`, snap: { ...snap, gold: { ...snap.gold, perGram24k: snap.gold.perGram24k * S.goldUp } } })
  const foreign = [...new Set(base.n.incomes.filter((i) => i.conv.via?.kind === 'fx').map((i) => i.conv.orig.cur))].sort()
  for (const c of foreign) variants.push({ id: `fx-${pct(S.fxDown)}:${c}`, label: `${c} ${pct(S.fxDown)}% weaker against ${profile.planCur}`, snap: { ...snap, fx: { ...snap.fx, [c]: { ...snap.fx[c], perUnit: snap.fx[c].perUnit * S.fxDown } } } })
  const tierTotals = (a) => a.parts.reduce((m, p) => ({ ...m, [p.tier]: (m[p.tier] ?? 0) + p.funded }), {})
  const before = tierTotals(base.alloc)
  return variants.map((v) => {
    const n = normalize(profile, v.snap ?? snap, policy, asOf)
    if (v.income) n.incomeBasis = Math.round(n.incomeBasis * v.income)
    const a = allocate(n, policy, v.snap ?? snap, scenario, prefs)
    const after = tierTotals(a)
    const owed = (x) => x.debts.reduce((s, d) => s + (d.balance ?? 0), 0)
    return { id: v.id, label: v.label, ...summarise(n, a), reduced: Object.keys(before).filter((t) => (after[t] ?? 0) < before[t]), debtChange: owed(n) - owed(base.n) }
  })
}

/** needs_info while a critical question is open, then shortfall, then a timing gap, else ok. */
export function statusOf(questions, alloc, cf) {
  if (questions.some((q) => q.critical)) return 'needs_info'
  if (alloc.mode === 'shortfall') return 'shortfall'
  if (cf.timingGap > 0) return 'timing_gap'
  return 'ok'
}

/**
 * profile + snapshot + policy + date -> plan. No clock, no randomness, no network: the same inputs always give the same
 * plan. The monthly waterfall is exact for the monthly model; dates come from the month-by-month roll-forward; no solver.
 * The plan carries a hash of the accepted inputs in canonical form, so any figure can be reproduced later.
 */
export function buildPlan(profile, snap, opts = {}) {
  const policy = { ...POLICY, ...(opts.policy ?? {}) }
  const asOf = opts.asOf ?? snap.asOf
  const scenario = opts.scenario ?? profile.prefs?.scenario ?? 'recommended'
  const prefs = profile.prefs ?? {}
  const n = normalize(profile, snap, policy, asOf)
  const alloc = allocate(n, policy, snap, scenario, prefs)
  const cf = cashflow(n, alloc, policy)
  const questions = nextQuestions(profile, n, alloc, policy)
  const proj = project(n, policy, snap, scenario, prefs)
  const options = opts.options === false ? {} : goalOptions(n, alloc, proj, policy, snap, scenario, prefs)
  return {
    meta: {
      engine: ENGINE_VERSION, policy: policy.version, snapshot: snap.id, asOf, scenario,
      // Only accepted records are hashed (with the warnings about the rest), so a value that could not be read never
      // reaches the hash and the same inputs in another order hash the same.
      inputHash: hash({ profile: { ...profile, ...n.clean }, warnings: n.warnings, snap, policy, asOf, scenario }),
    },
    status: statusOf(questions, alloc, cf),
    cur: n.planCur, n, alloc, cashflow: cf, projection: proj,
    debts: debtOutlook(n, alloc, proj, policy), goals: goalOutlook(n, alloc, proj, options), reserve: reserveOutlook(n, alloc, proj), sinking: sinkingOutlook(n, alloc, proj),
    questions, quality: readiness(profile, n, alloc, cf, snap, questions, policy), freeing: proj.freed,
    scenarios: SCENARIOS.map((s) => ({ scenario: s, ...summarise(n, s === scenario ? alloc : allocate(n, policy, snap, s, prefs)) })),
    sensitivity: opts.sensitivity === false ? [] : sensitivity(profile, snap, policy, asOf, scenario, { n, alloc }),
    warnings: n.warnings,
  }
}
