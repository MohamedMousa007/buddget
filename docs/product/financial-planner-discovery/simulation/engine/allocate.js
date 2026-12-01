import { splitExact } from './money.js'
import { payoffTarget } from './debts.js'

export const TIERS = {
  essentials: 'Essentials',
  obligations: 'Commitments and required payments',
  sinking: 'Known costs coming up',
  living: 'Lifestyle',
  starter: 'Starter reserve',
  costly: 'Costly debt',
  reserve: 'Full reserve',
  goals: 'Goals and flexible debts',
  longterm: 'Long term',
}

// The first four steps never move: essentials, required payments, known costs, then the protected part of lifestyle.
// A scenario only decides where the rest of lifestyle sits among the steps after that.
const ORDER = {
  current: ['living_rest', 'starter', 'costly', 'reserve', 'goals', 'longterm'],
  recommended: ['starter', 'costly', 'living_rest', 'reserve', 'goals', 'longterm'],
  ambitious: ['starter', 'costly', 'reserve', 'goals', 'living_rest', 'longterm'],
}
export const SCENARIOS = Object.keys(ORDER)

const cmp = (a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)

/**
 * The waterfall. Income is handed down the ladder one demand at a time; a demand takes what it wants or what is left.
 * No demand is ever funded above its want and the total handed out never exceeds income, so money cannot be invented
 * or counted twice. What remains at the end is reported as free, not hidden in a buffer line.
 */
export function allocate(n, policy, snap, scenario = 'recommended', prefs = {}) {
  let avail = n.incomeBasis
  const parts = []
  const seq = (tier, demands) => {
    for (const d of demands) {
      const funded = Math.min(d.want, avail)
      avail -= funded
      parts.push({ ...d, tier, funded })
    }
  }
  // Creditors of the same standing share a shortage in proportion to what each is owed this month.
  const prorata = (tier, demands) => {
    if (demands.reduce((s, d) => s + d.want, 0) <= avail) return seq(tier, demands)
    const shares = splitExact(avail, demands.map((d) => d.want))
    demands.forEach((d, i) => parts.push({ ...d, tier, funded: shares[i] }))
    avail -= shares.reduce((a, b) => a + b, 0)
  }

  const spend = (l, part, want) => ({ id: `${l.id}#${part}`, ref: l.id, kind: 'spend', want })
  const debtMin = (d) => ({ id: `${d.id}#min`, ref: d.id, kind: 'debt_min', want: d.minMonthly })
  const valued = (a, b) => b.cutIdx - a.cutIdx || cmp(a, b)
  const sched = n.debts.filter((d) => d.scheduled)

  seq('essentials', n.lines.filter((l) => l.base > 0).sort((a, b) => a.rank - b.rank || cmp(a, b)).map((l) => spend(l, 'base', l.base)))
  seq('obligations', [
    ...n.commitments.map((c) => ({ id: c.id, ref: c.id, kind: 'commitment', want: c.monthly })),
    ...sched.filter((d) => d.consequence === 'priority').map(debtMin),
  ])
  prorata('obligations', sched.filter((d) => d.consequence === 'standard').map(debtMin))
  seq('obligations', sched.filter((d) => d.consequence === 'relational').map(debtMin))
  seq('sinking', n.irregular.filter((x) => x.essential).sort((a, b) => (a.due < b.due ? -1 : a.due > b.due ? 1 : cmp(a, b))).map((x) => ({ id: x.id, ref: x.id, kind: 'sinking', want: x.pace })))
  seq('living', n.lines.filter((l) => l.keep > 0).sort(valued).map((l) => spend(l, 'keep', l.keep)))

  const strategy = prefs.debtStrategy ?? 'avalanche'
  const threshold = snap.safeReturn?.apr ?? policy.costlyAprFallback
  const costly = n.debts.filter((d) => d.balance > 0 && d.kind !== 'installment' && d.apr != null && d.apr > threshold)
  const costlyWant = costly.reduce((s, d) => s + Math.max(0, Math.ceil(d.balance / policy.costlyDebtMonths) - d.minMonthly), 0)
  const target = payoffTarget(costly, strategy)
  const goalLike = [
    ...n.goals.map((g) => ({ id: g.id, ref: g.id, kind: 'goal', want: g.pace, priority: g.priority })),
    ...n.irregular.filter((x) => !x.essential).map((x) => ({ id: x.id, ref: x.id, kind: 'sinking', want: x.pace, priority: x.priority })),
    ...n.debts
      .filter((d) => !d.scheduled && d.consequence === 'relational' && d.balance > 0)
      .map((d) => ({ id: `${d.id}#flex`, ref: d.id, kind: 'debt_flex', want: Math.ceil(d.balance / (d.horizon ?? policy.informalHorizonMonths)), priority: d.priority })),
  ].sort((a, b) => a.priority - b.priority || cmp(a, b))

  const step = {
    living_rest: () => seq('living', n.lines.filter((l) => l.rest > 0).sort(valued).map((l) => spend(l, 'rest', l.rest))),
    starter: () => seq('starter', [{ id: 'reserve.starter', kind: 'reserve', want: n.reserve.starterPace }]),
    costly: () => target && seq('costly', [{ id: `${target.id}#extra`, ref: target.id, kind: 'debt_extra', want: costlyWant }]),
    reserve: () => seq('reserve', [{ id: 'reserve.full', kind: 'reserve', want: n.reserve.fullPace }]),
    goals: () => seq('goals', goalLike),
    longterm: () => seq('longterm', n.longterm.map((l) => ({ id: l.id, ref: l.id, kind: 'longterm', want: l.monthly }))),
  }
  let order = ORDER[scenario]
  if (prefs.goalBeforeReserve) order = order.map((k) => (k === 'reserve' ? 'goals' : k === 'goals' ? 'reserve' : k))
  for (const k of order) step[k]()

  // One display line per record: a spending line gathers its essential, protected and trimmable parts.
  const got = (ref, kind) => parts.filter((p) => p.ref === ref && p.kind === kind)
  const sumF = (ps) => ps.reduce((s, p) => s + p.funded, 0)
  const lines = []
  for (const l of n.lines) {
    const funded = sumF(got(l.id, 'spend'))
    lines.push({ id: l.id, kind: 'spend', tier: l.base > 0 ? 'essentials' : 'living', group: l.group, cat: l.cat, label: l.label, want: l.monthly, funded, trim: l.monthly - funded, need: l.need, dated: l.dated, prov: l.prov, conv: l.conv })
  }
  const one = (p, extra) => lines.push({ id: p.id, kind: p.kind, tier: p.tier, want: p.want, funded: p.funded, trim: 0, ...extra })
  const debt = (id) => n.debts.find((d) => d.id === id)
  for (const p of parts) {
    if (p.kind === 'spend') continue
    if (p.kind === 'commitment') { const c = n.commitments.find((x) => x.id === p.ref); one(p, { group: 'commitments', label: c.label, prov: c.prov, conv: c.conv, dated: true }) }
    else if (p.kind === 'debt_min') { const d = debt(p.ref); one(p, { group: 'debts', label: `${d.label} payment`, ref: d.id, prov: d.prov, conv: d.conv, dated: true }) }
    else if (p.kind === 'debt_extra') { const d = debt(p.ref); one(p, { group: 'debts', label: `Extra to ${d.label}`, ref: d.id, strategy }) }
    else if (p.kind === 'debt_flex') { const d = debt(p.ref); one(p, { group: 'debts', label: `Repay ${d.label}`, ref: d.id, prov: d.prov, conv: d.conv }) }
    else if (p.kind === 'sinking') { const x = n.irregular.find((i) => i.id === p.ref); one(p, { group: x.group, label: `${x.label} (due ${x.due})`, ref: x.id, prov: x.prov, conv: x.conv }) }
    else if (p.kind === 'reserve') one(p, { group: 'reserve', label: p.id === 'reserve.starter' ? 'Starter reserve' : 'Full reserve' })
    else if (p.kind === 'goal') { const g = n.goals.find((x) => x.id === p.ref); one(p, { group: 'goals', label: g.label, ref: g.id, prov: g.prov }) }
    else if (p.kind === 'longterm') { const l = n.longterm.find((x) => x.id === p.ref); one(p, { group: 'longterm', label: l.label, prov: l.prov }) }
  }

  const must = parts.filter((p) => p.tier === 'essentials' || p.tier === 'obligations' || (p.tier === 'sinking' && p.kind === 'sinking'))
  const shortfall = must.reduce((s, p) => s + (p.want - p.funded), 0)
  const missed = must.find((p) => p.funded < p.want)
  return {
    scenario, income: n.incomeBasis, lines, parts, free: avail, shortfall, mode: shortfall > 0 ? 'shortfall' : 'ok',
    firstMissed: missed ? lines.find((l) => l.id === (missed.kind === 'spend' ? missed.ref : missed.id))?.label ?? missed.id : null,
    costlyTarget: target?.id ?? null, costlyThreshold: threshold, strategy,
  }
}
