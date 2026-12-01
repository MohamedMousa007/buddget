import { convert } from './money.js'
import { addMonths, monthlyFactor, monthsUntil, occurrences } from './schedule.js'
import { CATS, groupOf, DEFAULT_CUT_ORDER } from './catalog.js'
import { reserveMonths } from './policy.js'

const byId = (a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)
const perMonth = (minor, cadence) => Math.round(minor * monthlyFactor(cadence))
const isDated = (c) => c.type !== 'monthly' || c.day !== undefined

/**
 * Turns the confirmed profile into planning-currency integers. Pure: same profile, snapshot, policy and date give the
 * same result, whatever order the records arrive in. Anything that cannot be converted is left out and reported,
 * never guessed.
 */
export function normalize(profile, snap, policy, asOf) {
  const cur = profile.planCur
  const warnings = []
  const conv = (value, what) => {
    if (!value) {
      warnings.push({ code: 'missing_value', what, detail: 'no amount given' })
      return null
    }
    const r = convert(value, snap, cur)
    if (r.error) warnings.push({ code: 'no_conversion', what, detail: r.error })
    return r.error ? null : r
  }
  const sorted = (xs) => [...(xs ?? [])].sort(byId)

  const incomes = []
  for (const i of sorted(profile.incomes)) {
    const c = conv(i.value, `income "${i.label}"`)
    if (!c) continue
    const undated = i.cadence.type === 'irregular'
    const typical = undated ? c.minor : perMonth(c.minor, i.cadence)
    let basis = typical
    let basisNote = null
    if (i.stability === 'variable') {
      const low = i.low ? conv(i.low, `low month of "${i.label}"`) : null
      const lowMonthly = low ? (undated ? low.minor : perMonth(low.minor, i.cadence)) : null
      basis = lowMonthly !== null ? Math.min(typical, lowMonthly) : Math.round(typical * policy.variableIncomeBasis)
      basisNote = lowMonthly !== null ? 'planned on the slow month you gave' : `planned at ${Math.round(policy.variableIncomeBasis * 100)}% of a typical month until there is history`
    }
    incomes.push({ id: i.id, label: i.label, typical, basis, basisNote, perOcc: c.minor, cadence: i.cadence, undated, accountId: i.accountId ?? null, prov: i.prov, conv: c })
  }

  const cutOrder = [...(profile.prefs?.cutFirst ?? []), ...DEFAULT_CUT_ORDER]
  const lines = []
  const lumpy = []
  for (const s of sorted(profile.spend)) {
    const meta = CATS[s.cat]
    if (!meta) throw new Error(`unknown category ${s.cat}`)
    const c = conv(s.value, `"${s.label ?? meta.label}"`)
    if (!c) continue
    const monthly = perMonth(c.minor, s.cadence)
    const need = s.need ?? meta.need
    // A yearly or quarterly bill is saved for by its next due date, not by a flat twelfth: with two months to go,
    // a twelfth a month leaves the bill unpaid.
    if (s.cadence.type === 'annual' || s.cadence.type === 'quarterly') {
      const due = occurrences(s.cadence, asOf, addMonths(asOf, 13))[0]
      lumpy.push({ id: s.id, cat: s.cat, label: s.label ?? meta.label, value: s.value, due, essential: need !== 'want', paceAfter: monthly, prov: s.prov })
      continue
    }
    const base = need === 'fixed' ? monthly : need === 'flexneed' ? Math.round(monthly * policy.flexNeedBase) : 0
    // Needs are protected in full; only lifestyle lines carry a part a scenario may trim.
    const keep = s.protect || need === 'flexneed' ? monthly - base : need === 'want' ? Math.round(monthly * policy.wantKeep) : 0
    const idx = cutOrder.indexOf(s.cat)
    lines.push({
      id: s.id, cat: s.cat, group: groupOf(s.cat), label: s.label ?? meta.label, monthly, perOcc: c.minor, cadence: s.cadence,
      dated: isDated(s.cadence), need, base, keep, rest: monthly - base - keep, rank: meta.rank,
      cutIdx: idx === -1 ? 999 : idx, prov: s.prov, conv: c,
    })
  }

  const debts = []
  for (const d of sorted(profile.debts)) {
    // An instalment plan stated as "X a month, N left" has a balance of X times N; the engine works it out, not the model.
    const value = d.value ?? (d.payment && d.remaining ? { amt: d.payment.amt * d.remaining, cur: d.payment.cur } : null)
    if (!value) {
      warnings.push({ code: 'debt_no_balance', what: `debt "${d.label}"`, detail: 'no balance given' })
      continue
    }
    const c = conv(value, `debt "${d.label}"`)
    if (!c) continue
    const pay = d.payment ? conv(d.payment, `payment on "${d.label}"`) : null
    const cadence = d.cadence ?? { type: 'monthly', day: 1 }
    const consequence = d.consequence ?? 'standard'
    const aprEstimated = d.apr == null && d.kind === 'credit_card' && snap.typicalCardApr != null
    debts.push({
      id: d.id, label: d.label ?? d.creditor, creditor: d.creditor, kind: d.kind, consequence, balance: c.minor, orig: value, conv: c, remaining: d.remaining ?? null,
      apr: d.apr ?? (aprEstimated ? snap.typicalCardApr.apr : null), aprEstimated,
      minMonthly: pay ? perMonth(pay.minor, cadence) : 0, perOcc: pay?.minor ?? 0, cadence,
      // A family or friend debt is a scheduled obligation only when a repayment was agreed.
      scheduled: !!pay && (consequence !== 'relational' || d.agreed === true),
      horizon: d.horizonMonths ?? null, priority: d.priority ?? 1, prov: d.prov,
    })
  }

  // Rotating savings group: the contribution is a dated commitment, the payout a dated inflow that belongs to a goal.
  const commitments = []
  const payouts = []
  for (const g of sorted(profile.gameya)) {
    const c = conv(g.contribution, `gam'eya "${g.label}"`)
    if (!c) continue
    const p = g.payout && g.payoutDate ? conv(g.payout, `payout of "${g.label}"`) : null
    commitments.push({ id: g.id, label: g.label, monthly: perMonth(c.minor, g.cadence), perOcc: c.minor, cadence: g.cadence, endsOn: g.endsOn ?? null, prov: g.prov, conv: c })
    if (p) payouts.push({ id: `${g.id}.payout`, label: `${g.label} payout`, date: g.payoutDate, amount: p.minor, goalId: g.payoutTo ?? null })
  }

  const irregular = []
  for (const x of [...sorted(profile.irregular), ...lumpy]) {
    const c = conv(x.value, `"${x.label}"`)
    if (!c) continue
    const saved = x.saved ? conv(x.saved, `saved for "${x.label}"`)?.minor ?? 0 : 0
    const months = monthsUntil(asOf, x.due)
    // A payout already on its way to this cost counts toward it, so the same money is not saved for twice.
    const inflow = payouts.filter((p) => p.goalId === x.id && p.date <= x.due).reduce((s, p) => s + p.amount, 0)
    irregular.push({
      id: x.id, cat: x.cat, group: groupOf(x.cat), label: x.label, amount: c.minor, saved, inflow, due: x.due, months,
      pace: Math.ceil(Math.max(0, c.minor - saved - inflow) / months), paceAfter: x.paceAfter ?? null, essential: x.essential ?? CATS[x.cat].need !== 'want',
      priority: x.priority ?? 3, heldIn: x.heldIn ?? null, prov: x.prov, conv: c,
    })
  }

  const goals = []
  for (const g of sorted(profile.goals)) {
    const t = g.target ? conv(g.target, `goal "${g.label}"`) : null
    const saved = g.saved ? conv(g.saved, `saved for "${g.label}"`)?.minor ?? 0 : 0
    const months = g.deadline ? monthsUntil(asOf, g.deadline) : null
    const today = t?.minor ?? null
    // Indexed goals grow with the snapshot's inflation rate; the plan shows both figures and labels the second an estimate.
    const target = today !== null && g.indexed && months && snap.inflationYoY ? Math.round(today * (1 + snap.inflationYoY.rate) ** (months / 12)) : today
    const inflow = payouts.filter((p) => p.goalId === g.id && (!g.deadline || p.date <= g.deadline)).reduce((s, p) => s + p.amount, 0)
    const remaining = target === null ? null : Math.max(0, target - saved - inflow)
    const stated = g.monthly ? conv(g.monthly, `monthly for "${g.label}"`)?.minor ?? 0 : 0
    goals.push({
      id: g.id, label: g.label, targetToday: today, target, saved, inflow, remaining, deadline: g.deadline ?? null, months,
      pace: remaining !== null && months ? Math.ceil(remaining / months) : stated, priority: g.priority ?? 2, heldIn: g.heldIn ?? null, prov: g.prov,
    })
  }

  const longterm = []
  for (const l of sorted(profile.longterm)) {
    const c = conv(l.value, `"${l.label}"`)
    if (c) longterm.push({ id: l.id, label: l.label, monthly: c.minor, prov: l.prov })
  }

  // Money is counted once: spending and cash accounts open the cash-flow model, savings accounts are the reserve,
  // and anything already set aside for a goal or a known cost is taken out of the reserve.
  let opening = 0
  let savings = 0
  const stores = []
  const accounts = []
  for (const a of sorted(profile.accounts)) {
    const c = conv(a.balance, `balance of "${a.label}"`)
    if (!c) continue
    accounts.push({ id: a.id, label: a.label, type: a.type, role: a.role, minor: c.minor, conv: c, prov: a.prov })
    if (a.role === 'spending') opening += c.minor
    else if (a.role === 'savings') savings += c.minor
    else stores.push({ id: a.id, label: a.label, minor: c.minor, conv: c })
  }
  const savingsIds = new Set(accounts.filter((a) => a.role === 'savings').map((a) => a.id))
  const earmarked = [...goals, ...irregular].filter((x) => x.heldIn && savingsIds.has(x.heldIn)).reduce((s, x) => s + x.saved, 0)
  const reserveNow = Math.max(0, savings - earmarked)

  const incomeTypical = incomes.reduce((s, i) => s + i.typical, 0)
  const incomeBasis = incomes.reduce((s, i) => s + i.basis, 0)
  const required = debts.filter((d) => d.scheduled).reduce((s, d) => s + d.minMonthly, 0) + commitments.reduce((s, c) => s + c.monthly, 0)
  const essentialMonthly = lines.reduce((s, l) => s + l.base, 0) + required
  const rm = reserveMonths(profile)
  const starterTarget = Math.round((essentialMonthly * 12 * policy.starterWeeks) / 52)
  const fullTarget = Math.max(starterTarget, essentialMonthly * rm.months)
  const starterGap = Math.max(0, starterTarget - reserveNow)
  const fullGap = Math.max(0, fullTarget - Math.max(reserveNow, starterTarget))
  const horizon = profile.prefs?.reserveHorizonMonths ?? policy.reserveHorizonMonths

  return {
    planCur: cur, asOf, warnings, incomes, lines, debts, commitments, payouts, irregular, goals, longterm, accounts, stores,
    opening, savings, earmarked, incomeTypical, incomeBasis, essentialMonthly,
    reserve: {
      now: reserveNow, starterTarget, fullTarget, months: rm.months, reasons: rm.reasons,
      sixWeekMarker: Math.round((incomeBasis * 12 * 6) / 52),
      starterPace: Math.ceil(starterGap / policy.starterFundMonths), fullPace: Math.ceil(fullGap / horizon), horizon,
    },
  }
}
