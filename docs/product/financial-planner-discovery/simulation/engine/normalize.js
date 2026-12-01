import { convert, powInt, monthlyOfYearly, impliedMonthlyRate } from './money.js'
import { addMonths, isDate, monthlyFactor, monthsUntil, occurrences, cadenceError } from './schedule.js'
import { CATS, groupOf, DEFAULT_CUT_ORDER, SOCIAL_KIND, ALLOWANCE_COVERS } from './catalog.js'
import { reserveMonths } from './policy.js'

const byId = (a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)
const perMonth = (minor, cadence) => Math.round(minor * monthlyFactor(cadence))
const isDated = (c) => c.type !== 'monthly' || c.day !== undefined
const norm = (s) => String(s ?? '').trim().toLowerCase().replace(/\s+/g, ' ')
const EVIDENCE = { confirmed: 3, stated: 2, estimate: 1 }
const RELATIONAL_KINDS = new Set(['family', 'friend'])
const DOMAINS = ['incomes', 'spend', 'debts', 'gameya', 'irregular', 'goals', 'longterm', 'accounts']

const finiteNonNeg = (x) => typeof x === 'number' && Number.isFinite(x) && x >= 0
/** Why a money value cannot be used, or null. */
function amountError(v) {
  if (!v || typeof v !== 'object') return 'no amount given'
  if (v.mg !== undefined) {
    if (!finiteNonNeg(v.mg)) return 'the weight is not a number of grams of zero or more'
    if (!(typeof v.purity === 'number' && v.purity > 0 && v.purity <= 1000)) return 'the purity is not between 0 and 1000 parts per thousand'
    return null
  }
  if (!finiteNonNeg(v.amt)) return 'the amount is not a number of zero or more'
  if (typeof v.cur !== 'string' || !v.cur) return 'the amount has no currency'
  return null
}

/**
 * Turns the confirmed profile into planning-currency integers. Pure: same profile, snapshot, policy and date give the
 * same result, whatever order the records arrive in. A record that cannot be read is left out, reported in `warnings`
 * and asked about; nothing is guessed. A value that cannot be converted is left out and reported the same way.
 */
export function normalize(profile, snap, policy, asOf) {
  if (!isDate(asOf)) throw new Error(`normalize: "${asOf}" is not a valid planning date`)
  const cur = profile.planCur
  const warnings = []
  // `drops` marks a warning that left money out of the plan; it caps the readiness level and raises a question.
  const warn = (code, id, what, detail, drops = true) => warnings.push({ code, id: id ?? null, what, detail, drops })
  const conv = (value, id, what) => {
    if (!value) {
      warn('missing_value', id, what, 'no amount given')
      return null
    }
    const r = convert(value, snap, cur)
    if (r.error) warn('no_conversion', id, what, r.error)
    return r.error ? null : r
  }

  // Duplicate ids make every downstream lookup ambiguous and order-dependent, so all copies are left out.
  const seen = new Map()
  for (const d of DOMAINS) for (const r of profile[d] ?? []) seen.set(r?.id, (seen.get(r?.id) ?? 0) + 1)
  const clean = {}
  const sorted = (domain, check) => {
    const out = []
    for (const r of [...(profile[domain] ?? [])].filter((x) => x && typeof x === 'object').sort(byId)) {
      if (typeof r.id !== 'string' || !r.id) { warn('invalid', null, `a record in ${domain}`, 'it has no id'); continue }
      if (seen.get(r.id) > 1) { warn('duplicate_id', r.id, `"${r.label ?? r.id}"`, `the id "${r.id}" is used by more than one record`); continue }
      const err = check(r)
      if (err) { warn('invalid', r.id, `"${r.label ?? r.creditor ?? r.id}"`, err); continue }
      out.push(r)
    }
    clean[domain] = out
    return out
  }
  const amountIf = (v) => (v === undefined || v === null ? null : amountError(v))
  const dateIf = (d, what) => (d === undefined || d === null || isDate(d) ? null : `${what} is not a valid date`)

  // ---- income ----
  const incomes = []
  for (const i of sorted('incomes', (i) => amountError(i.value) ?? amountIf(i.low) ?? cadenceError(i.cadence, ['weekly', 'biweekly', 'semimonthly', 'monthly', 'quarterly', 'annual', 'irregular']))) {
    const c = conv(i.value, i.id, `income "${i.label}"`)
    if (!c) continue
    const undated = i.cadence.type === 'irregular'
    const typical = undated ? c.minor : perMonth(c.minor, i.cadence)
    let basis = typical
    let basisNote = null
    if (i.stability === 'variable') {
      const low = i.low ? conv(i.low, i.id, `low month of "${i.label}"`) : null
      const lowMonthly = low ? (undated ? low.minor : perMonth(low.minor, i.cadence)) : null
      basis = lowMonthly !== null ? Math.min(typical, lowMonthly) : Math.round(typical * policy.variableIncomeBasis)
      basisNote = lowMonthly !== null ? 'planned on the slow month you gave' : `planned at ${Math.round(policy.variableIncomeBasis * 100)}% of a typical month until there is history`
    }
    incomes.push({ id: i.id, label: i.label, typical, basis, basisNote, perOcc: c.minor, cadence: i.cadence, undated, accountId: i.accountId ?? null, prov: i.prov, conv: c })
  }

  // ---- accounts: needed first, so money already set aside can be taken from the right place ----
  const accounts = []
  for (const a of sorted('accounts', (a) => amountError(a.balance))) {
    const c = conv(a.balance, a.id, `balance of "${a.label}"`)
    if (c) accounts.push({ id: a.id, label: a.label, type: a.type, role: a.role, minor: c.minor, conv: c, prov: a.prov })
  }
  const accountOf = (id) => accounts.find((a) => a.id === id) ?? null

  // ---- savings circles ----
  const commitments = []
  const payouts = []
  const pastPayouts = []
  for (const g of sorted('gameya', (g) => amountError(g.contribution) ?? amountIf(g.payout) ?? cadenceError(g.cadence ?? { type: 'monthly' }, ['weekly', 'biweekly', 'semimonthly', 'monthly']) ?? dateIf(g.payoutDate, 'the payout date') ?? dateIf(g.endsOn, 'the end date'))) {
    // A circle that has already ended asks nothing more of this month's income.
    if (g.endsOn && g.endsOn < asOf) { warn('circle_ended', g.id, `"${g.label}"`, `ended on ${g.endsOn}`, false); continue }
    const c = conv(g.contribution, g.id, `gam'eya "${g.label}"`)
    if (!c) continue
    const dueAssumed = (g.cadence?.type ?? 'monthly') === 'monthly' && g.cadence?.day === undefined
    const cadence = dueAssumed ? { type: 'monthly', day: 1 } : g.cadence
    // Once the payout has been collected the contributions are money owed to the other members: a debt, not saving.
    const collected = Boolean(g.payoutDate && g.payoutDate < asOf)
    const p = g.payout && g.payoutDate && !collected ? conv(g.payout, g.id, `payout of "${g.label}"`) : null
    commitments.push({ id: g.id, label: g.label, monthly: perMonth(c.minor, cadence), perOcc: c.minor, cadence, dueAssumed, endsOn: g.endsOn ?? null, collected, prov: g.prov, conv: c })
    if (p) payouts.push({ id: `${g.id}.payout`, label: `${g.label} payout`, date: g.payoutDate, amount: p.minor, goalId: g.payoutTo ?? null })
    if (collected) pastPayouts.push({ id: g.id, date: g.payoutDate })
  }
  // Only a payout still to come can pay for something; one already collected is part of today's balances.
  const inflowFor = (id, by) => payouts.filter((p) => p.goalId === id && p.date >= asOf && (!by || p.date <= by)).reduce((s, p) => s + p.amount, 0)

  // Money already set aside is counted once: out of the reserve if it sits in savings or names no account, out of
  // opening cash if it sits in a spending account.
  const setAside = { savings: 0, spending: new Map(), unplaced: [] }
  const placeSaved = (rec, saved) => {
    if (!saved) return
    const acc = accountOf(rec.heldIn)
    if (acc?.role === 'spending') setAside.spending.set(acc.id, (setAside.spending.get(acc.id) ?? 0) + saved)
    else {
      setAside.savings += saved
      if (!acc) setAside.unplaced.push(rec.id)
    }
  }

  // ---- spending lines; yearly, quarterly and one-off lines become known costs ----
  const cutOrder = [...(profile.prefs?.cutFirst ?? []), ...DEFAULT_CUT_ORDER]
  const rawLines = []
  const lumpy = []
  for (const s of sorted('spend', (s) => (!CATS[s.cat] ? `unknown category "${s.cat}"` : null) ?? amountError(s.value) ?? cadenceError(s.cadence ?? { type: 'monthly' }, ['weekly', 'biweekly', 'semimonthly', 'monthly', 'quarterly', 'annual', 'once']))) {
    const meta = CATS[s.cat]
    const cadence = s.cadence ?? { type: 'monthly' }
    const label = s.label ?? meta.label
    const c = conv(s.value, s.id, `"${label}"`)
    if (!c) continue
    const need = s.need ?? meta.need
    // A yearly bill is saved for by its next due date, not by a flat twelfth; a one-off is a known cost on its date.
    if (cadence.type === 'annual' || cadence.type === 'quarterly' || cadence.type === 'once') {
      const due = cadence.type === 'once' ? cadence.date : occurrences(cadence, asOf, addMonths(asOf, policy.knownCostLookaheadMonths))[0]
      lumpy.push({ id: s.id, cat: s.cat, label, value: s.value, due, cadence, essential: need === 'fixed' || need === 'flexneed', paceAfter: cadence.type === 'once' ? null : perMonth(c.minor, cadence), prov: s.prov })
      continue
    }
    const monthly = perMonth(c.minor, cadence)
    const isNeed = need === 'fixed' || need === 'flexneed'
    const keep = need === 'want' ? (s.protect ? monthly : Math.round(monthly * policy.wantKeep)) : 0
    const idx = cutOrder.indexOf(s.cat)
    rawLines.push({
      id: s.id, cat: s.cat, group: groupOf(s.cat), label, key: `${s.cat}|${norm(s.label)}`, monthly, perOcc: c.minor, cadence,
      dated: isDated(cadence), need, social: need === 'commitment' ? SOCIAL_KIND[s.cat] ?? 'support' : null,
      base: isNeed ? monthly : 0, keep, rest: need === 'want' ? monthly - keep : 0, rank: policy.survivalRank[s.cat] ?? 9,
      cutIdx: idx === -1 ? 999 : idx, prov: s.prov, conv: c,
    })
  }
  // One line per category unless labelled apart: a tracked bill and an estimate of the same thing never both count.
  const lines = []
  const twice = []
  for (const l of rawLines) {
    const other = lines.findIndex((x) => x.key === l.key)
    if (other === -1) { lines.push(l); continue }
    const a = lines[other]
    const rank = (x) => EVIDENCE[x.prov?.status ?? 'stated'] ?? 2
    const keepNew = rank(l) > rank(a)
    const [kept, dropped] = keepNew ? [l, a] : [a, l]
    if (keepNew) lines[other] = l
    warn('duplicate_line', dropped.id, `"${dropped.label}"`, `the same line as "${kept.label}"; only one is counted`, false)
    if (rank(kept) > 1 && rank(dropped) > 1) twice.push({ kept: kept.id, dropped: dropped.id, label: kept.label })
  }
  // An allowance that covers groceries, plus a groceries line, would pay for food twice. Asked, never netted silently.
  const covers = profile.household?.allowanceCovers ?? []
  const overlap = lines.some((l) => l.cat === 'family.allowance')
    ? covers.map((k) => ALLOWANCE_COVERS[k]).filter(Boolean).flatMap((cat) => lines.filter((l) => l.cat === cat).map((l) => l.id))
    : []

  // ---- debts ----
  const threshold = snap.liquidRate?.apr != null ? { apr: snap.liquidRate.apr, basis: 'liquid', src: snap.liquidRate.src } : snap.safeReturn?.apr != null ? { apr: snap.safeReturn.apr, basis: 'term', src: snap.safeReturn.src } : { apr: policy.costlyAprFallback, basis: 'fallback', src: 'policy' }
  const debts = []
  const debtCosts = []
  const debtCheck = (d) =>
    amountIf(d.value) ?? amountIf(d.payment)
    ?? (d.remaining !== undefined && d.remaining !== null && !(Number.isInteger(d.remaining) && d.remaining >= 0) ? 'the number of payments left is not a whole number of zero or more' : null)
    ?? (d.apr !== undefined && d.apr !== null && !(typeof d.apr === 'number' && d.apr >= 0 && d.apr <= 200) ? 'the interest rate is not between 0 and 200% a year' : null)
    ?? (d.cadence ? cadenceError(d.cadence, ['weekly', 'biweekly', 'semimonthly', 'monthly', 'once']) : null)
    ?? (d.horizonMonths !== undefined && d.horizonMonths !== null && !(Number.isInteger(d.horizonMonths) && d.horizonMonths >= 1) ? 'the months to repay is not a whole number of one or more' : null)
    ?? dateIf(d.expectedBy, 'the date the money is expected back')
  for (const d of sorted('debts', debtCheck)) {
    const label = d.label ?? d.creditor
    // A balloon or one-off repayment is a known cost on its date, essential because it is owed.
    if (d.cadence?.type === 'once') {
      debtCosts.push({ id: d.id, cat: null, group: 'debts', label, value: d.payment ?? d.value, due: d.cadence.date, cadence: d.cadence, essential: true, paceAfter: null, prov: d.prov })
      continue
    }
    const pay = d.payment ? conv(d.payment, d.id, `payment on "${label}"`) : null
    if (d.payment && !pay) continue
    // An instalment plan stated as "X a month, N left" has a balance of X times N; the engine works it out, not the model.
    const value = d.value ?? (d.payment && d.remaining != null ? { amt: d.payment.amt * d.remaining, cur: d.payment.cur } : null)
    let bal = null
    if (value) {
      const c = conv(value, d.id, `debt "${label}"`)
      if (!c) continue
      bal = c
    } else if (!pay) {
      warn('debt_no_balance', d.id, `debt "${label}"`, 'no balance and no payment given')
      continue
    }
    if (bal && bal.minor === 0) { warn('debt_cleared', d.id, `debt "${label}"`, 'nothing is owed', false); continue }
    const relational = d.consequence === 'relational' || RELATIONAL_KINDS.has(d.kind)
    const standing = relational ? 'relational' : d.consequence ?? 'standard'
    const balance = bal?.minor ?? null
    const dueAssumed = Boolean(pay) && (!d.cadence || (d.cadence.type === 'monthly' && d.cadence.day === undefined))
    const cadence = dueAssumed ? { type: 'monthly', day: 1 } : d.cadence ?? { type: 'monthly', day: 1 }
    // A payment never exceeds what is owed.
    const perOcc = pay ? (balance === null ? pay.minor : Math.min(pay.minor, balance)) : 0
    const payMonthly = pay ? (balance === null ? perMonth(perOcc, cadence) : Math.min(balance, perMonth(perOcc, cadence))) : 0

    // Rates. A flat rate is converted to the effective rate its payments imply; the loan follows its contract.
    let r = d.apr != null ? d.apr / 1200 : null
    let flat = null
    if (d.rateType === 'flat' && d.apr != null && balance !== null && pay) {
      const fy = d.apr / 100
      const denom = perOcc - (balance * fy) / 12
      const months = d.remaining ?? (denom > 0 ? Math.round(balance / denom) : null)
      if (months) {
        r = impliedMonthlyRate(balance, perOcc, months)
        flat = { months, total: perOcc * months, interest: Math.max(0, perOcc * months - balance) }
      }
    }
    const effApr = r === null ? null : Math.round(r * 1200 * 10) / 10
    const aprUnknown = d.apr == null && (d.kind === 'credit_card' || d.kind === 'bank_loan')
    const negAm = !flat && r !== null && r > 0 && balance !== null && pay !== null && payMonthly < Math.round(balance * r)
    // An unknown card rate is treated as costly rather than as free money; no rate is invented.
    const costly = !relational && balance !== null && (negAm || (aprUnknown && d.kind === 'credit_card') || (effApr !== null && effApr > threshold.apr))
    const expectMonths = relational ? (d.horizonMonths ?? (d.expectedBy && d.expectedBy > asOf ? monthsUntil(asOf, d.expectedBy) : null)) : null
    const agreed = relational && d.agreed === true && Boolean(pay)
    debts.push({
      id: d.id, label, creditor: d.creditor, kind: d.kind, standing, standingAsked: !relational && d.consequence == null,
      balance, balanceUnknown: balance === null, orig: value, conv: bal, remaining: d.remaining ?? null,
      apr: d.apr ?? null, aprUnknown, rateType: d.rateType ?? 'reducing', effApr, r: r ?? 0, flat, negAm, costly,
      extraOk: costly && d.kind !== 'installment' && !flat,
      minMonthly: relational && !agreed ? 0 : payMonthly, perOcc, cadence, dueAssumed: dueAssumed && (!relational || agreed),
      // A family debt is a required payment only when a schedule was agreed. One the lender merely expects back by a
      // date is planned with the goals, ahead of them, and flagged late if the plan cannot meet that date.
      scheduled: relational ? agreed : Boolean(pay),
      expectMonths, expected: !agreed && expectMonths !== null,
      paymentUnknown: !relational && !pay,
      priority: d.priority ?? policy.defaultPriority.flexDebt, prov: d.prov,
    })
  }
  for (const d of debts) if (d.expected) d.minMonthly = Math.ceil(d.balance / d.expectMonths)

  // ---- known costs ----
  const irregular = []
  const pastDue = []
  const known = [
    ...sorted('irregular', (x) => (!CATS[x.cat] ? `unknown category "${x.cat}"` : null) ?? amountError(x.value) ?? amountIf(x.saved) ?? (isDate(x.due) ? null : 'the due date is not a valid date')).map((x) => ({ ...x, cadence: { type: 'once', date: x.due } })),
    ...lumpy, ...debtCosts,
  ].sort(byId)
  for (const x of known) {
    const c = conv(x.value, x.id, `"${x.label}"`)
    if (!c) continue
    const saved = x.saved ? conv(x.saved, x.id, `saved for "${x.label}"`)?.minor ?? 0 : 0
    placeSaved(x, saved)
    // A due date already passed is asked about, not crammed into this month.
    const past = x.due < asOf
    if (past) pastDue.push(x.id)
    const months = past ? null : monthsUntil(asOf, x.due)
    const inflow = past ? 0 : inflowFor(x.id, x.due)
    const fromCash = Math.max(0, c.minor - saved - inflow)
    irregular.push({
      id: x.id, cat: x.cat, group: x.group ?? groupOf(x.cat), label: x.label, amount: c.minor, saved, heldIn: x.heldIn ?? null, inflow, due: x.due, months, past,
      fromCash, pace: past ? 0 : Math.ceil(fromCash / months), paceAfter: x.paceAfter ?? null, cadence: x.cadence,
      essential: x.essential ?? CATS[x.cat].need !== 'want', priority: x.priority ?? policy.defaultPriority.knownCost, prov: x.prov, conv: c,
    })
  }

  // ---- goals ----
  const goals = []
  const pastGoals = []
  for (const g of sorted('goals', (g) => amountIf(g.target) ?? amountIf(g.saved) ?? amountIf(g.monthly) ?? dateIf(g.deadline, 'the deadline'))) {
    const t = g.target ? conv(g.target, g.id, `goal "${g.label}"`) : null
    if (g.target && !t) continue
    const saved = g.saved ? conv(g.saved, g.id, `saved for "${g.label}"`)?.minor ?? 0 : 0
    placeSaved(g, saved)
    const past = Boolean(g.deadline && g.deadline < asOf)
    if (past) pastGoals.push(g.id)
    const months = g.deadline && !past ? monthsUntil(asOf, g.deadline) : null
    const today = t?.minor ?? null
    // Only a goal priced in the planning currency follows local inflation; a dollar or riyal price follows its own
    // currency. The rise is compounded monthly with a loop, so every device gets the same figure.
    const indexable = today !== null && g.indexed && months && snap.inflationYoY && t.orig.cur === cur
    const target = indexable ? Math.round(today * powInt(1 + monthlyOfYearly(snap.inflationYoY.rate), months)) : today
    const inflow = inflowFor(g.id, g.deadline)
    const remaining = target === null ? null : Math.max(0, target - saved - inflow)
    const stated = g.monthly ? conv(g.monthly, g.id, `monthly for "${g.label}"`)?.minor ?? 0 : 0
    goals.push({
      id: g.id, label: g.label, targetToday: today, target, indexed: Boolean(indexable), saved, heldIn: g.heldIn ?? null, inflow, remaining,
      deadline: g.deadline ?? null, months, past, pace: past ? 0 : remaining !== null && months ? Math.ceil(remaining / months) : stated,
      priority: g.priority ?? policy.defaultPriority.goal, priorityGiven: g.priority != null, prov: g.prov,
    })
  }

  const longterm = []
  for (const l of sorted('longterm', (l) => amountError(l.value))) {
    const c = conv(l.value, l.id, `"${l.label}"`)
    if (c) longterm.push({ id: l.id, label: l.label, monthly: c.minor, prov: l.prov })
  }

  // ---- cash and reserve ----
  let opening = 0
  let savings = 0
  const stores = []
  for (const a of accounts) {
    if (a.role === 'spending') opening += Math.max(0, a.minor - (setAside.spending.get(a.id) ?? 0))
    else if (a.role === 'savings') savings += a.minor
    else stores.push({ id: a.id, label: a.label, minor: a.minor, conv: a.conv })
  }
  const earmarked = Math.min(savings, setAside.savings)
  const reserveNow = Math.max(0, savings - earmarked)

  const incomeTypical = incomes.reduce((s, i) => s + i.typical, 0)
  const incomeBasis = incomes.reduce((s, i) => s + i.basis, 0)
  const required = debts.filter((d) => d.scheduled).reduce((s, d) => s + d.minMonthly, 0) + commitments.reduce((s, c) => s + c.monthly, 0)
  const essentialMonthly = lines.reduce((s, l) => s + l.base, 0) + required
  const anyCostly = debts.some((d) => d.costly)
  const rm = reserveMonths(profile, policy)
  const starterWeeks = anyCostly ? policy.starterWeeksWithCostlyDebt : policy.starterWeeks
  const starterTarget = Math.round((essentialMonthly * 12 * starterWeeks) / 52)
  const fullTarget = Math.max(starterTarget, essentialMonthly * rm.months)
  const starterGap = Math.max(0, starterTarget - reserveNow)
  const fullGap = Math.max(0, fullTarget - Math.max(reserveNow, starterTarget))
  const horizon = profile.prefs?.reserveHorizonMonths ?? policy.reserveHorizonMonths

  return {
    planCur: cur, asOf, warnings, clean, incomes, lines, debts, commitments, payouts, pastPayouts, irregular, goals, longterm, accounts, stores,
    opening, savings, earmarked, incomeTypical, incomeBasis, essentialMonthly, threshold, anyCostly, inflation: snap.inflationYoY?.rate ?? 0,
    flags: { twice, overlap, unplaced: setAside.unplaced, pastDue, pastGoals },
    reserve: {
      now: reserveNow, starterTarget, fullTarget, starterWeeks, months: rm.months, reasons: rm.reasons,
      starterPace: Math.ceil(starterGap / policy.starterFundMonths), fullPace: Math.ceil(fullGap / horizon), horizon,
    },
  }
}
