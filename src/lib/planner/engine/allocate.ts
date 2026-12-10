import type { Intent, Loose, Scenario } from '../types'
import { shareCapped, amortising, toMinor } from '../money'
import { payoffTarget, proposed } from './debts'
import { spareProposal } from './spare'

export const TIERS = {
  needs: 'Needs',
  known: 'Known costs coming up',
  owed: 'Debts and commitments to people',
  living: 'Lifestyle',
  catchup: 'Catching up on a bill that is due',
  starter: 'Starter reserve',
  costly: 'Costly debt',
  reserve: 'Full reserve',
  goals: 'Goals and flexible debts',
  longterm: 'Long term',
}
/** The Budget page's intent cards (document 24, section 5.3): what is shared after the starter safety net comes first. */
export const INTENTS: Intent[] = ['save', 'goal', 'debt']
const SHARED: Loose = { save: ['reserve', 'longterm', 'goals', 'costly'], goal: ['goals', 'costly', 'reserve', 'longterm'], debt: ['costly', 'goals', 'reserve', 'longterm'] }
/** Steps whose unfunded part is the shortfall. */
export const MUST = new Set(['needs', 'known', 'owed'])

/**
 * The three versions of the month (document 21, A3 and K1). Lifestyle is never trimmed by the engine; a version only
 * says which trims apply: none, the ones the user chose (prefs.trims), or every suggested trim as well (plan.js).
 */
export const SCENARIOS: Scenario[] = ['current', 'chosen', 'all_trims']
export const SCENARIO_LABEL: Loose = { current: 'As you live now', chosen: 'With the trims you chose', all_trims: 'If you accepted every suggested trim' }

const cmp = (a: Loose, b: Loose) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)
const byDue = (a: Loose, b: Loose) => (a.due < b.due ? -1 : a.due > b.due ? 1 : cmp(a, b))
const byDate = (a: Loose, b: Loose) => (a.deadline < b.deadline ? -1 : a.deadline > b.deadline ? 1 : 0)
const byPriority = (a: Loose, b: Loose) => a.priority - b.priority || byDate(a, b) || cmp(a, b)
const byDeadline = (a: Loose, b: Loose) => byDate(a, b) || a.priority - b.priority || cmp(a, b)

/**
 * The waterfall. Income is handed down the ladder one step at a time; a demand takes what it asks or what is left.
 * No demand is ever funded above its ask and the total handed out (with any money held for the user to rank) never
 * exceeds income, so money cannot be invented or counted twice. Needs of equal standing share a shortage in proportion.
 * The owed list is never ordered by the engine: when it cannot all be paid, the money for it is held undistributed
 * until the user ranks it (prefs.debtOrder), and the plan needs information (A5, K3).
 * `prefs.trims` maps a lifestyle line id to the amount the user accepted to trim from it.
 */
export function allocate(n: Loose, policy: Loose, snap: Loose, scenario: Loose = 'chosen', prefs: Loose = {}) {
  let avail = n.incomeBasis
  let undistributed = 0
  const parts: Loose = []
  const seq = (tier: Loose, demands: Loose) => {
    for (const d of demands) {
      const funded = Math.min(d.want, avail)
      avail -= funded
      parts.push({ ...d, tier, funded })
    }
  }
  const share = (tier: Loose, demands: Loose, weight: Loose = (d: Loose) => d.want) => {
    if (demands.reduce((s: Loose, d: Loose) => s + d.want, 0) <= avail) return seq(tier, demands)
    const got = shareCapped(avail, demands.map((d: Loose) => d.want), demands.map(weight))
    demands.forEach((d: Loose, i: Loose) => parts.push({ ...d, tier, funded: got[i] }))
    avail -= got.reduce((a: Loose, b: Loose) => a + b, 0)
  }

  const spend = (l: Loose, part: Loose, want: Loose) => ({ id: `${l.id}#${part}`, ref: l.id, kind: 'spend', want })
  const known = (x: Loose, part: Loose, want: Loose) => ({ id: `${x.id}#${part}`, ref: x.id, kind: 'known', want, due: x.due })
  const sched = n.debts.filter((d: Loose) => d.scheduled && d.minMonthly > 0)
  const trims = prefs.trims ?? {}
  // A trim is minor units (as a suggestion gives it) or { amt, cur } in the planning currency (as a person says it).
  const trimMinor = (t: Loose) => (t && typeof t === 'object' ? (t.cur === n.planCur && Number.isFinite(t.amt) ? toMinor(t.amt, n.planCur) : 0) : Number.isFinite(t) ? t : 0)
  const trimOf = (l: Loose) => (l.protect ? 0 : Math.max(0, Math.min(l.monthly, Math.round(trimMinor(trims[l.id])))))

  // The owed list: every debt payment, circle contribution and commitment to people, each with what it is.
  const owed = [
    // K6: a dated payment with legal risk has its whole set-aside here, before lifestyle; unfunded, it is a shortfall.
    ...sched.map((d: Loose) => ({ id: `${d.id}#min`, ref: d.id, kind: 'debt_min', want: d.minMonthly + (d.once && d.legalRisk && !d.once.past ? d.catchUp : 0), legalRisk: d.legalRisk })),
    ...n.commitments.map((c: Loose) => ({ id: c.id, ref: c.id, kind: 'commitment', want: c.monthly, legalRisk: false })),
    ...n.lines.filter((l: Loose) => l.social && !l.onCarry).map((l: Loose) => ({ ...spend(l, 'base', l.monthly), legalRisk: false })),
    ...n.irregular.filter((x: Loose) => x.social && !x.past && x.steady > 0).map((x: Loose) => ({ ...known(x, 'steady', x.steady), legalRisk: false })),
  ].filter((d) => d.want > 0).sort(cmp)
  let rankNeeded = false
  let ranked = null

  const ladder: Loose = {
    needs: () => {
      const needs = n.lines.filter((l: Loose) => l.base > 0 && !l.onCarry)
      for (const rank of [...new Set(needs.map((l: Loose) => l.rank))].sort((a: Loose, b: Loose) => a - b)) share('needs', needs.filter((l: Loose) => l.rank === rank).map((l: Loose) => spend(l, 'base', l.base)))
    },
    known: () => seq('known', n.irregular.filter((x: Loose) => x.essential && !x.social && !x.past && x.steady > 0).sort(byDue).map((x: Loose) => known(x, 'steady', x.steady))),
    owed: () => {
      const total = owed.reduce((s, d) => s + d.want, 0)
      // When it covers everything, or there is only one thing owed, the order does not matter (K3).
      if (total <= avail || owed.length === 1) return seq('owed', owed)
      // Not enough for all of it: only the user's own order decides who is paid. Without it nothing is handed out.
      const refOf = (d: Loose) => d.ref
      const order = (prefs.debtOrder ?? []).filter((id: Loose) => owed.some((d) => refOf(d) === id))
      ranked = order
      const listed = order.map((id: Loose) => owed.find((d) => refOf(d) === id))
      const unlisted = owed.filter((d) => !order.includes(refOf(d)))
      const funded = new Map()
      for (const d of listed) { const x = Math.min(d.want, avail); funded.set(d.id, x); avail -= x }
      if (avail > 0 && unlisted.length) { undistributed = avail; avail = 0 }
      rankNeeded = unlisted.length > 0
      for (const d of owed) parts.push({ ...d, tier: 'owed', funded: funded.get(d.id) ?? 0 })
    },
  }
  for (const k of policy.ladder) ladder[k]()

  const strategy = prefs.debtStrategy ?? 'avalanche'
  const intent = INTENTS.includes(prefs.intent) ? prefs.intent : null
  // "Get out of debt": extra payments also go to a debt that is not costly, when its contract can take extra.
  const extraDebts = n.debts.filter((d: Loose) => d.extraOk || (intent === 'debt' && d.balance > 0 && d.standing !== 'relational' && !['installment', 'overdraft'].includes(d.kind) && !d.flat)).map((d: Loose) => (d.extraOk ? d : { ...d, extraOk: true }))
  const costlyMonths = n.costlyMonthsLeft ?? policy.costlyDebtMonths
  // The extra that, with the minimum, clears each costly debt in the pace months at its own rate.
  const costlyWant = extraDebts.reduce((s: Loose, d: Loose) => s + Math.max(0, amortising(d.balance, d.r, costlyMonths) - d.minMonthly), 0)
  const target = payoffTarget(extraDebts, strategy)
  const valued = (a: Loose, b: Loose) => b.cutIdx - a.cutIdx || cmp(a, b)

  const step: Loose = {
    // Lifestyle in full, less only the trims the version of the month applies.
    living: () => seq('living', n.lines.filter((l: Loose) => l.need === 'want' && !l.social && !l.onCarry && l.monthly - trimOf(l) > 0).sort(valued).map((l: Loose) => spend(l, 'base', l.monthly - trimOf(l)))),
    // What a due date needs on top of the steady pace: a bill, a yearly commitment, a debt paid in one sum.
    catchup: () => seq('catchup', [
      ...n.irregular.filter((x: Loose) => x.essential && !x.past && x.catchUp > 0).map((x: Loose) => known(x, 'catchup', x.catchUp)),
      ...n.debts.filter((d: Loose) => d.once && !d.once.past && !d.legalRisk && d.catchUp > 0).map((d: Loose) => ({ id: `${d.id}#catchup`, ref: d.id, kind: 'debt_min', want: d.catchUp, due: d.once.date })),
    ].sort(byDue)),
    starter: () => seq('starter', [{ id: 'reserve.starter', kind: 'reserve', want: n.reserve.starterPace }]),
    costly: () => target && seq('costly', [{ id: `${target.id}#extra`, ref: target.id, kind: 'debt_extra', want: costlyWant }]),
    reserve: () => seq('reserve', [{ id: 'reserve.full', kind: 'reserve', want: n.reserve.fullPace }]),
    goals: () => goalsStep(),
    longterm: () => seq('longterm', n.longterm.map((l: Loose) => ({ id: l.id, ref: l.id, kind: 'longterm', want: l.monthly }))),
  }

  // Dated goals compete across months, not only this one. Pass 1 (by priority) gives each goal what it must get now
  // even if every later month went to it; pass 2 (by deadline) brings each to its level pace. Undated goals and
  // flexible family debts come last.
  function goalsStep() {
    const flex = n.debts.filter((d: Loose) => !d.scheduled && d.standing === 'relational' && d.balance > 0)
      .map((d: Loose) => ({ id: `${d.id}#flex`, ref: d.id, kind: 'debt_flex', want: d.minMonthly || Math.ceil(d.balance / policy.informalHorizonMonths), priority: d.priority }))
      .sort((a: Loose, b: Loose) => a.priority - b.priority || cmp(a, b))
    // "Get out of debt": money owed to family and friends comes before every goal.
    const firstGoal = intent === 'debt' ? Infinity : Math.min(Infinity, ...n.goals.map((g: Loose) => g.priority))
    seq('goals', flex.filter((d: Loose) => d.priority <= firstGoal))
    const G = avail
    const dated = [
      ...n.goals.filter((g: Loose) => g.deadline && !g.past && g.remaining > 0).map((g: Loose) => ({ id: g.id, ref: g.id, kind: 'goal', want: g.pace, rem: g.remaining, months: g.months, deadline: g.deadline, priority: g.priority })),
      ...n.irregular.filter((x: Loose) => !x.essential && !x.past && x.pace > 0).map((x: Loose) => ({ id: `${x.id}#want`, ref: x.id, kind: 'known', want: x.pace, rem: x.fromCash, months: x.months, deadline: x.due, priority: x.priority })),
    ]
    const got: Loose = new Map(dated.map((d) => [d.id, 0]))
    const give = (d: Loose, amount: Loose) => {
      const x = Math.max(0, Math.min(amount, d.want - got.get(d.id), avail))
      got.set(d.id, got.get(d.id) + x)
      avail -= x
    }
    // "Plan a big goal": the chosen goal (prefs.intentGoal, else the first by priority) gets its full pace first.
    if (chosenGoal) for (const d of dated.filter((x) => x.ref === chosenGoal)) give(d, d.want)
    for (const d of [...dated].sort(byPriority)) give(d, d.rem - G * (d.months - 1))
    for (const d of [...dated].sort(byDeadline)) give(d, d.want)
    for (const d of dated) parts.push({ ...d, tier: 'goals', funded: got.get(d.id) })
    seq('goals', [
      ...n.goals.filter((g: Loose) => !g.deadline && !g.past && g.pace > 0).map((g: Loose) => ({ id: g.id, ref: g.id, kind: 'goal', want: g.pace, priority: g.priority })),
      ...flex.filter((d: Loose) => d.priority > firstGoal),
    ].sort((a, b) => Number(b.ref === chosenGoal) - Number(a.ref === chosenGoal) || a.priority - b.priority || cmp(a, b)))
  }

  // What is shared after the starter safety net, in the order the intent asks (document 24, section 5.3). No intent
  // (Blank) is the default order.
  const chosenGoal = intent === 'goal' ? (n.goals.find((g: Loose) => g.id === prefs.intentGoal && !g.past) ?? [...n.goals].filter((g) => !g.past).sort(byPriority)[0])?.id ?? null : null
  const shared = intent ? SHARED[intent] : prefs.goalBeforeReserve ? ['costly', 'goals', 'reserve', 'longterm'] : ['costly', 'reserve', 'goals', 'longterm']
  for (const k of ['living', 'catchup', 'starter', ...shared]) step[k]()

  // D48: what is left after every step, offered to the intent's targets; an accepted row (prefs.spare) tops up its line.
  const owedShort = parts.filter((p: Loose) => MUST.has(p.tier)).reduce((s: Loose, p: Loose) => s + (p.want - p.funded), 0) - undistributed
  const spare = intent && !rankNeeded && owedShort <= 0 && avail > 0 ? spareProposal(n, policy, parts, avail, intent, chosenGoal, prefs.spare) : null
  for (const r of spare?.rows ?? []) {
    if (!r.accepted || !(r.amount > 0)) continue
    const p = parts.find((x: Loose) => x.id === r.line && (r.kind !== 'goal' || x.kind === 'goal'))
    if (p) { p.want += r.amount; p.funded += r.amount; p.spare = (p.spare ?? 0) + r.amount }
    else parts.push({ id: r.line, ref: r.id, kind: r.kind === 'debt' ? 'debt_extra' : r.kind, tier: r.kind === 'debt' ? 'costly' : r.kind === 'goal' ? 'goals' : 'reserve', want: r.amount, funded: r.amount, spare: r.amount })
    avail -= r.amount
  }

  // One display line per record: a spending line, a known cost or a debt gathers its steady and catch-up parts.
  const sumF = (ps: Loose) => ps.reduce((s: Loose, p: Loose) => s + p.funded, 0)
  const sumW = (ps: Loose) => ps.reduce((s: Loose, p: Loose) => s + p.want, 0)
  const lines: Loose = []
  for (const l of n.lines) {
    const own = parts.filter((p: Loose) => p.ref === l.id && p.kind === 'spend')
    const tier = l.base > 0 ? 'needs' : l.social ? 'owed' : 'living'
    const funded = sumF(own)
    // A charge on a carried card is spending (it counts in the line's want) paid through the card's own payment: nothing here is unfunded.
    lines.push({ id: l.id, kind: 'spend', tier, group: l.group, cat: l.cat, label: l.label, want: l.monthly, funded, trim: trimOf(l), unfunded: l.onCarry ? 0 : l.monthly - trimOf(l) - funded, ...(l.onCarry ? { onCard: l.paidBy } : {}), need: l.need, dated: l.dated, protect: l.protect, assumedMonthly: l.assumedMonthly, prov: l.prov, conv: l.conv })
  }
  for (const x of n.irregular) {
    const own = parts.filter((p: Loose) => p.ref === x.id && p.kind === 'known')
    if (!own.length) continue
    const tier = own.find((p: Loose) => MUST.has(p.tier))?.tier ?? own[0].tier
    lines.push({ id: x.id, kind: 'known', tier, group: x.group, label: `${x.label} (due ${x.due})`, ref: x.id, want: sumW(own), funded: sumF(own), steady: x.steady, trim: 0, prov: x.prov, conv: x.conv })
  }
  const one = (p: Loose, extra: Loose) => lines.push({ id: p.id, kind: p.kind, tier: p.tier, want: p.want, funded: p.funded, trim: 0, ...(p.spare ? { spare: p.spare } : {}), ...extra })
  const debt = (id: Loose) => n.debts.find((d: Loose) => d.id === id)
  for (const d of n.debts) {
    const own = parts.filter((p: Loose) => p.ref === d.id && p.kind === 'debt_min')
    if (!own.length) continue
    lines.push({ id: `${d.id}#min`, kind: 'debt_min', tier: 'owed', group: 'debts', label: `${d.label} payment`, ref: d.id, want: sumW(own), funded: sumF(own), steady: d.minMonthly, trim: 0, legalRisk: d.legalRisk, prov: d.prov, conv: d.conv, dated: true })
  }
  for (const p of parts) {
    if (p.kind === 'spend' || p.kind === 'known' || p.kind === 'debt_min') continue
    if (p.kind === 'commitment') { const c = n.commitments.find((x: Loose) => x.id === p.ref); one(p, { group: 'commitments', label: c.label, ref: c.id, prov: c.prov, conv: c.conv, dated: true, collected: c.collected }) }
    else if (p.kind === 'debt_extra') { const d = debt(p.ref); one(p, { group: 'debts', label: `Extra to ${d.label}`, ref: d.id, strategy }) }
    else if (p.kind === 'debt_flex') { const d = debt(p.ref); one(p, { group: 'debts', label: `Repay ${d.label}`, ref: d.id, prov: d.prov, conv: d.conv }) }
    else if (p.kind === 'reserve') one(p, { group: 'reserve', label: p.id === 'reserve.starter' ? 'Starter reserve' : 'Full reserve' })
    else if (p.kind === 'goal') { const g = n.goals.find((x: Loose) => x.id === p.ref); one(p, { group: 'goals', label: g.label, ref: g.id, prov: g.prov }) }
    else if (p.kind === 'longterm') { const l = n.longterm.find((x: Loose) => x.id === p.ref); one(p, { group: 'longterm', label: l.label, prov: l.prov }) }
  }

  const must = parts.filter((p: Loose) => MUST.has(p.tier))
  const shortfall = must.reduce((s: Loose, p: Loose) => s + (p.want - p.funded), 0) - undistributed
  // Owed payments are looked at in the person's own order, so the first one not met is named by that order (08 §5.2).
  const unmet = (p: Loose) => p.funded < p.want
  const owedInOrder = ranked ? (ranked as Loose[]).map((ref: Loose) => must.find((p: Loose) => p.tier === 'owed' && p.ref === ref)) : must.filter((p: Loose) => p.tier === 'owed')
  const missed = must.find((p: Loose) => p.tier !== 'owed' && unmet(p)) ?? owedInOrder.find((p: Loose) => p && unmet(p))
  const lineOf = (p: Loose) => lines.find((l: Loose) => l.id === (p.kind === 'spend' || p.kind === 'known' ? p.ref : p.kind === 'debt_min' ? `${p.ref}#min` : p.id))
  return {
    scenario, income: n.incomeBasis, lines, parts, free: avail, undistributed, shortfall, mode: shortfall > 0 ? 'shortfall' : 'ok',
    // The owed list as the user would rank it: legal-risk items first, as a suggestion only (K3).
    owed: owed.map((d) => ({ id: d.ref, part: d.id, label: lineOf(d)?.label ?? d.ref, want: d.want, legalRisk: d.legalRisk })).sort((a, b) => Number(b.legalRisk) - Number(a.legalRisk) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)),
    rankNeeded, ranked, chosenGoal,
    // D44: Buddgy's suggested order for the ranking screen (debts with legal risk first, then the highest rate, then the
    // rest as listed). Only a suggestion: nothing is paid in this order until the person confirms it (prefs.debtOrder).
    suggestedOrder: [...new Set(owed.map((d) => d.ref))].sort((a, b) => { const x = n.debts.find((d: Loose) => d.id === a); const y = n.debts.find((d: Loose) => d.id === b); return x && y ? proposed(x, y) : x ? -1 : y ? 1 : Number(Boolean(owed.find((d) => d.ref === b)?.legalRisk)) - Number(Boolean(owed.find((d) => d.ref === a)?.legalRisk)) || cmp({ id: a }, { id: b }) }),
    firstMissed: rankNeeded ? null : missed ? lineOf(missed)?.label ?? missed.id : null,
    costlyTarget: target?.id ?? null, costlyThreshold: n.threshold.apr, costlyBasis: n.threshold.basis, strategy,
    spare,
  }
}
