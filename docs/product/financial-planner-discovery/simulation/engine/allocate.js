import { shareCapped, amortising } from './money.js'
import { payoffTarget } from './debts.js'

export const TIERS = {
  needs: 'Needs',
  priority: 'Debts with serious consequences',
  known: 'Known costs coming up',
  social: 'Family and social commitments',
  standard: 'Other debts',
  living: 'Lifestyle',
  starter: 'Starter reserve',
  costly: 'Costly debt',
  reserve: 'Full reserve',
  goals: 'Goals and flexible debts',
  longterm: 'Long term',
}
/** Steps whose unfunded part is the shortfall. */
export const MUST = new Set(['needs', 'priority', 'known', 'social', 'standard'])

// After the fixed ladder (policy.ladder), a scenario only decides where the rest of lifestyle sits.
const ORDER = {
  current: ['living_rest', 'starter', 'costly', 'reserve', 'goals', 'longterm'],
  recommended: ['starter', 'costly', 'living_rest', 'reserve', 'goals', 'longterm'],
  ambitious: ['starter', 'costly', 'reserve', 'goals', 'living_rest', 'longterm'],
}
export const SCENARIOS = Object.keys(ORDER)

const cmp = (a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)
const byDue = (a, b) => (a.due < b.due ? -1 : a.due > b.due ? 1 : cmp(a, b))
const byDate = (a, b) => (a.deadline < b.deadline ? -1 : a.deadline > b.deadline ? 1 : 0)
const byPriority = (a, b) => a.priority - b.priority || byDate(a, b) || cmp(a, b)
const byDeadline = (a, b) => byDate(a, b) || a.priority - b.priority || cmp(a, b)

/**
 * The waterfall. Income is handed down the ladder one step at a time; a demand takes what it asks or what is left.
 * No demand is ever funded above its ask and the total handed out never exceeds income, so money cannot be invented
 * or counted twice. Demands of equal standing share a shortage in proportion; nothing is ordered by its id.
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
  // Equal standing shares a shortage in proportion to `weight` (what is asked, unless told otherwise), capped at each ask.
  const share = (tier, demands, weight = (d) => d.want) => {
    if (demands.reduce((s, d) => s + d.want, 0) <= avail) return seq(tier, demands)
    const got = shareCapped(avail, demands.map((d) => d.want), demands.map(weight))
    demands.forEach((d, i) => parts.push({ ...d, tier, funded: got[i] }))
    avail -= got.reduce((a, b) => a + b, 0)
  }

  const spend = (l, part, want) => ({ id: `${l.id}#${part}`, ref: l.id, kind: 'spend', want })
  const debtMin = (d) => ({ id: `${d.id}#min`, ref: d.id, kind: 'debt_min', want: d.minMonthly, weight: d.balance ?? d.minMonthly })
  const circle = (c) => ({ id: c.id, ref: c.id, kind: 'commitment', want: c.monthly })
  const valued = (a, b) => b.cutIdx - a.cutIdx || cmp(a, b)
  const sched = n.debts.filter((d) => d.scheduled && d.minMonthly > 0)

  const ladder = {
    needs: () => {
      const needs = n.lines.filter((l) => l.base > 0)
      for (const rank of [...new Set(needs.map((l) => l.rank))].sort((a, b) => a - b)) share('needs', needs.filter((l) => l.rank === rank).map((l) => spend(l, 'base', l.base)))
    },
    priority: () => {
      for (const st of policy.priorityStandings) {
        const block = sched.filter((d) => d.standing === st).map(debtMin)
        // A circle whose payout is already collected is money owed to the members.
        if (st === 'priority') block.push(...n.commitments.filter((c) => c.collected).map(circle))
        share('priority', block)
      }
    },
    known: () => seq('known', n.irregular.filter((x) => x.essential && !x.past && x.pace > 0).sort(byDue).map((x) => ({ id: x.id, ref: x.id, kind: 'known', want: x.pace }))),
    social: () => {
      const order = [...(prefs.socialOrder ?? policy.socialOrder)]
      for (const k of n.lines.map((l) => l.social).filter(Boolean)) if (!order.includes(k)) order.push(k)
      for (const kind of order) {
        if (kind === 'gameya') share('social', n.commitments.filter((c) => !c.collected).map(circle))
        else share('social', n.lines.filter((l) => l.social === kind).map((l) => spend(l, 'base', l.monthly)))
      }
    },
    // Contract creditors (bank, card, shop) share in proportion to what each is owed, as debt advisers do; a family
    // debt with an agreed schedule shares what is then left.
    standard: () => {
      const rest = sched.filter((d) => !policy.priorityStandings.includes(d.standing))
      share('standard', rest.filter((d) => d.standing !== 'relational').map(debtMin), (d) => d.weight)
      share('standard', rest.filter((d) => d.standing === 'relational').map(debtMin), (d) => d.weight)
    },
    living: () => seq('living', n.lines.filter((l) => l.keep > 0).sort(valued).map((l) => spend(l, 'keep', l.keep))),
  }
  for (const k of policy.ladder) ladder[k]()

  const strategy = prefs.debtStrategy ?? 'avalanche'
  const extraDebts = n.debts.filter((d) => d.extraOk)
  const costlyMonths = n.costlyMonthsLeft ?? policy.costlyDebtMonths
  // The extra that, with the minimum, clears each costly debt in the pace months at its own rate.
  const costlyWant = extraDebts.reduce((s, d) => s + Math.max(0, amortising(d.balance, d.r, costlyMonths) - d.minMonthly), 0)
  const target = payoffTarget(extraDebts, strategy)

  const step = {
    living_rest: () => seq('living', n.lines.filter((l) => l.rest > 0).sort(valued).map((l) => spend(l, 'rest', l.rest))),
    starter: () => seq('starter', [{ id: 'reserve.starter', kind: 'reserve', want: n.reserve.starterPace }]),
    costly: () => target && seq('costly', [{ id: `${target.id}#extra`, ref: target.id, kind: 'debt_extra', want: costlyWant }]),
    reserve: () => seq('reserve', [{ id: 'reserve.full', kind: 'reserve', want: n.reserve.fullPace }]),
    goals: () => goalsStep(),
    longterm: () => seq('longterm', n.longterm.map((l) => ({ id: l.id, ref: l.id, kind: 'longterm', want: l.monthly }))),
  }

  // Dated goals compete across months, not only this one. Pass 1 (by priority) gives each goal what it must get now
  // even if every later month went to it; pass 2 (by deadline) brings each to its level pace. Topping up in priority
  // order afterwards changes nothing when each goal asks its level pace, so there is no third pass. Undated goals and
  // flexible family debts come last.
  function goalsStep() {
    const flex = n.debts.filter((d) => !d.scheduled && d.standing === 'relational' && d.balance > 0)
      .map((d) => ({ id: `${d.id}#flex`, ref: d.id, kind: 'debt_flex', want: d.minMonthly || Math.ceil(d.balance / policy.informalHorizonMonths), priority: d.priority }))
      .sort((a, b) => a.priority - b.priority || cmp(a, b))
    // Family debts go ahead of every goal unless the user ranked a goal above them.
    const firstGoal = Math.min(Infinity, ...n.goals.map((g) => g.priority))
    seq('goals', flex.filter((d) => d.priority <= firstGoal))
    const G = avail
    const dated = [
      ...n.goals.filter((g) => g.deadline && !g.past && g.remaining > 0).map((g) => ({ id: g.id, ref: g.id, kind: 'goal', want: g.pace, rem: g.remaining, months: g.months, deadline: g.deadline, priority: g.priority })),
      ...n.irregular.filter((x) => !x.essential && !x.past && x.pace > 0).map((x) => ({ id: x.id, ref: x.id, kind: 'known', want: x.pace, rem: x.fromCash, months: x.months, deadline: x.due, priority: x.priority })),
    ]
    const got = new Map(dated.map((d) => [d.id, 0]))
    const give = (d, amount) => {
      const x = Math.max(0, Math.min(amount, d.want - got.get(d.id), avail))
      got.set(d.id, got.get(d.id) + x)
      avail -= x
    }
    for (const d of [...dated].sort(byPriority)) give(d, d.rem - G * (d.months - 1))
    for (const d of [...dated].sort(byDeadline)) give(d, d.want)
    for (const d of dated) parts.push({ ...d, tier: 'goals', funded: got.get(d.id) })
    seq('goals', [
      ...n.goals.filter((g) => !g.deadline && !g.past && g.pace > 0).map((g) => ({ id: g.id, ref: g.id, kind: 'goal', want: g.pace, priority: g.priority })),
      ...flex.filter((d) => d.priority > firstGoal),
    ].sort((a, b) => a.priority - b.priority || cmp(a, b)))
  }

  let order = ORDER[scenario]
  if (prefs.goalBeforeReserve) order = order.map((k) => (k === 'reserve' ? 'goals' : k === 'goals' ? 'reserve' : k))
  for (const k of order) step[k]()

  // One display line per record: a spending line gathers its protected and trimmable parts.
  const sumF = (ps) => ps.reduce((s, p) => s + p.funded, 0)
  const lines = []
  for (const l of n.lines) {
    const own = parts.filter((p) => p.ref === l.id && p.kind === 'spend')
    const funded = sumF(own)
    const tier = l.base > 0 ? 'needs' : l.social ? 'social' : 'living'
    lines.push({ id: l.id, kind: 'spend', tier, group: l.group, cat: l.cat, label: l.label, want: l.monthly, funded, trim: l.monthly - funded, need: l.need, dated: l.dated, prov: l.prov, conv: l.conv })
  }
  const one = (p, extra) => lines.push({ id: p.id, kind: p.kind, tier: p.tier, want: p.want, funded: p.funded, trim: 0, ...extra })
  const debt = (id) => n.debts.find((d) => d.id === id)
  for (const p of parts) {
    if (p.kind === 'spend') continue
    if (p.kind === 'commitment') { const c = n.commitments.find((x) => x.id === p.ref); one(p, { group: 'commitments', label: c.label, ref: c.id, prov: c.prov, conv: c.conv, dated: true, collected: c.collected }) }
    else if (p.kind === 'debt_min') { const d = debt(p.ref); one(p, { group: 'debts', label: `${d.label} payment`, ref: d.id, prov: d.prov, conv: d.conv, dated: true }) }
    else if (p.kind === 'debt_extra') { const d = debt(p.ref); one(p, { group: 'debts', label: `Extra to ${d.label}`, ref: d.id, strategy }) }
    else if (p.kind === 'debt_flex') { const d = debt(p.ref); one(p, { group: 'debts', label: `Repay ${d.label}`, ref: d.id, prov: d.prov, conv: d.conv }) }
    else if (p.kind === 'known') { const x = n.irregular.find((i) => i.id === p.ref); one(p, { group: x.group, label: `${x.label} (due ${x.due})`, ref: x.id, prov: x.prov, conv: x.conv }) }
    else if (p.kind === 'reserve') one(p, { group: 'reserve', label: p.id === 'reserve.starter' ? 'Starter reserve' : 'Full reserve' })
    else if (p.kind === 'goal') { const g = n.goals.find((x) => x.id === p.ref); one(p, { group: 'goals', label: g.label, ref: g.id, prov: g.prov }) }
    else if (p.kind === 'longterm') { const l = n.longterm.find((x) => x.id === p.ref); one(p, { group: 'longterm', label: l.label, prov: l.prov }) }
  }

  const must = parts.filter((p) => MUST.has(p.tier))
  const shortfall = must.reduce((s, p) => s + (p.want - p.funded), 0)
  const missed = must.find((p) => p.funded < p.want)
  return {
    scenario, income: n.incomeBasis, lines, parts, free: avail, shortfall, mode: shortfall > 0 ? 'shortfall' : 'ok',
    firstMissed: missed ? lines.find((l) => l.id === (missed.kind === 'spend' ? missed.ref : missed.id))?.label ?? missed.id : null,
    costlyTarget: target?.id ?? null, costlyThreshold: n.threshold.apr, costlyBasis: n.threshold.basis, strategy,
  }
}
