import type { Loose } from '../types'
import { convert, powInt, monthlyOfYearly, impliedMonthlyRate } from '../money'
import { addDays, addMonths, isDate, monthlyFactor, monthsUntil, occurrences, cadenceError } from '../schedule'
import { CATS, groupOf, DEFAULT_CUT_ORDER, SOCIAL_KIND, ALLOWANCE_COVERS } from '../catalog'
import { reserveMonths } from '../policy'
import { packFor } from '../market/packs'

const byId = (a: Loose, b: Loose) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)
const perMonth = (minor: Loose, cadence: Loose) => Math.round(minor * monthlyFactor(cadence))
const isDated = (c: Loose) => c.type !== 'monthly' || c.day !== undefined || c.window !== undefined
const norm = (s: Loose) => String(s ?? '').trim().toLowerCase().replace(/\s+/g, ' ')
const EVIDENCE: Loose = { confirmed: 3, stated: 2, estimate: 1 }
const RELATIONAL_KINDS = new Set(['family', 'friend'])
const DOMAINS = ['incomes', 'spend', 'debts', 'gameya', 'irregular', 'goals', 'longterm', 'accounts']
const INCOME_CADENCES = ['weekly', 'biweekly', 'semimonthly', 'monthly', 'quarterly', 'annual', 'irregular']
const SPEND_CADENCES = ['weekly', 'biweekly', 'semimonthly', 'monthly', 'quarterly', 'annual', 'once']

const finiteNonNeg = (x: Loose) => typeof x === 'number' && Number.isFinite(x) && x >= 0
/** Why a money value cannot be used, or null. */
function amountError(v: Loose) {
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
/** A schedule the user never said (document 21, B5) is held out and asked, never assumed. */
const unsaid = (r: Loose) => (r.prov?.schedule?.said === false ? `the schedule was not in your words${r.prov.schedule.heard ? ` (your words said ${r.prov.schedule.heard})` : ''}` : null)
const byMonthError = (i: Loose) => (i.byMonth === undefined ? null : !(Array.isArray(i.byMonth) && i.byMonth.length === 12 && i.byMonth.every(finiteNonNeg)) ? 'a seasonal income needs twelve monthly amounts' : i.cadence?.type !== 'monthly' ? 'a seasonal income is paid monthly' : null)

/**
 * Turns the confirmed profile into planning-currency integers. Pure: same profile, snapshot, policy and date give the
 * same result, whatever order the records arrive in. A record that cannot be read is left out, reported in `warnings`
 * and asked about; nothing is guessed. A value that cannot be converted is left out and reported the same way.
 */
/**
 * D39: the lean month, a second figure next to the usual month the plan is sized on. Month-by-month figures for every
 * varying income give the lowest household month. Otherwise one varying income gives its slow month; two or more
 * follow the answer to "do your slow months come at the same time?": yes or not sure (and until asked) every income
 * slow at once, no the usual month less the single biggest drop. `atIncome` is each income's amount in that month.
 */
const paymentsError = (ps: Loose) => (ps === undefined ? null : !Array.isArray(ps) || ps.some((p) => !p || !isDate(p.due) || amountError(p.value)) ? 'each payment needs a valid date and amount' : null)

export function leanMonth(incomes: Loose, together: Loose, policy: Loose) {
  const vary = incomes.filter((i: Loose) => i.varying && i.typical > 0)
  const usual = incomes.reduce((s: Loose, i: Loose) => s + i.typical, 0)
  if (!vary.length) return null
  const fallback = vary.some((i: Loose) => i.basisFallback)
  const tail = fallback ? `; a slow month taken as ${Math.round(policy.variableIncomeBasis * 100)}% of the usual one until you give it` : ''
  if (vary.every((i: Loose) => i.monthVec)) {
    const totals = Array.from({ length: 12 }, (_, k) => incomes.reduce((s: Loose, i: Loose) => s + (i.monthVec ? i.monthVec[k] : i.typical), 0))
    const low = Math.min(...totals)
    const atIncome = Object.fromEntries(vary.map((i: Loose) => [i.id, i.monthVec[totals.indexOf(low)]]))
    return { income: low, usual, basis: 'household_low', label: 'your lowest month of the year', fallback, atIncome, months: totals.map((t, k) => (t < usual ? k + 1 : null)).filter(Boolean), totals }
  }
  const drop = (i: Loose) => i.typical - i.slow
  if (vary.length === 1 || together === 'no') {
    const big = vary.reduce((b: Loose, i: Loose) => (drop(i) > drop(b) ? i : b))
    return { income: usual - drop(big), usual, basis: 'one_slow', label: `${vary.length === 1 ? `if ${big.label} has a slow month` : 'if one income has a slow month'}${tail}`, fallback, atIncome: { [big.id]: big.slow }, months: null, totals: null }
  }
  const biggest = Math.max(...vary.map(drop))
  return { income: usual - vary.reduce((s: Loose, i: Loose) => s + drop(i), 0), oneSlow: usual - biggest, usual, basis: 'all_slow', label: `if every income is slow at once${tail}`, fallback, atIncome: Object.fromEntries(vary.map((i: Loose) => [i.id, i.slow])), months: null, totals: null, asked: together !== undefined }
}

export function normalize(profile: Loose, snap: Loose, policy: Loose, asOf: Loose) {
  if (!isDate(asOf)) throw new Error(`normalize: "${asOf}" is not a valid planning date`)
  const cur = profile.planCur
  // What the country of residence lets the plan assume (data/countries.js); a raw snapshot falls back to the pack.
  const market = snap.market ?? packFor(profile.country)
  const warnings: Loose = []
  // `drops` marks a warning that left money out of the plan; it caps the readiness level and raises a question.
  const warn = (code: Loose, id: Loose, what: Loose, detail: Loose, drops: Loose = true) => warnings.push({ code, id: id ?? null, what, detail, drops })
  const conv = (value: Loose, id: Loose, what: Loose, side: Loose) => {
    if (!value) {
      warn('missing_value', id, what, 'no amount given')
      return null
    }
    const r = convert(value, snap, cur, side)
    if (r.error) warn('no_conversion', id, what, r.error)
    return r.error ? null : r
  }

  // A credit card whose balance was entered at setup is a debt until a debt record names it (B11).
  // D40: a card paid in full each month is not a debt (its statement is paid on the due day as cash); a debt that names a
  // card that no longer exists is kept as a plain debt, with a warning; a cost said to go on a missing card is cash.
  const cardIds = new Set((profile.cards ?? []).filter((k: Loose) => k?.id).map((k: Loose) => k.id))
  const danglingDebts = (profile.debts ?? []).filter((d: Loose) => d?.cardId && !cardIds.has(d.cardId))
  const danglingSpend = (profile.spend ?? []).filter((x: Loose) => x?.paidBy && !cardIds.has(x.paidBy))
  if (danglingDebts.length || danglingSpend.length) profile = { ...profile, debts: (profile.debts ?? []).map((d: Loose) => (danglingDebts.includes(d) ? { ...d, cardId: undefined } : d)), spend: (profile.spend ?? []).map((x: Loose) => (danglingSpend.includes(x) ? { ...x, paidBy: undefined } : x)) }
  // D46: a cash advance, ATM withdrawal or wallet top-up on a credit card adds itself and its fee to what is owed.
  const advanced = (k: Loose) => (k.advances ?? []).reduce((t: Loose, a: Loose) => t + (a?.amount?.amt ?? 0) + (a?.fee?.amt ?? 0), 0)
  const owedOn = (k: Loose) => (advanced(k) ? { amt: (k.balance?.amt ?? 0) + advanced(k), cur: k.balance?.cur ?? k.advances[0].amount.cur } : k.balance)
  const cardDebts = (profile.cards ?? []).filter((k: Loose) => k && k.type === 'credit' && owedOn(k) && k.paysInFull !== 'yes' && !(profile.debts ?? []).some((d: Loose) => d?.cardId === k.id))
    .map((k: Loose) => ({ id: k.id, label: k.label, creditor: k.label, kind: 'credit_card', value: owedOn(k), limit: k.limit ?? null, ...(k.apr != null ? { apr: k.apr } : {}), ...Object.fromEntries(['payment', 'cadence', 'consequence', 'rateType', 'remaining'].filter((f) => k[f] !== undefined).map((f) => [f, k[f]])), ...(k.cadence === undefined && Number.isInteger(k.dueDay) && k.payment ? { cadence: { type: 'monthly', day: k.dueDay } } : {}), prov: k.prov, fromCard: true }))
  const input = { ...profile, debts: [...(profile.debts ?? []), ...cardDebts] }
  for (const d of danglingDebts) warn('card_missing', d.id, `"${d.label ?? d.creditor ?? 'A debt'}"`, 'it named a card that is no longer on file, so it is kept as a plain debt', false)
  for (const x of danglingSpend) warn('card_missing', x.id, `"${x.label ?? CATS[x.cat]?.label ?? 'A cost'}"`, 'it was said to go on a card that is no longer on file, so it is planned as paid in cash', false)

  // Duplicate ids make every downstream lookup ambiguous and order-dependent, so all copies are left out.
  const seen = new Map()
  for (const d of DOMAINS) for (const r of input[d] ?? []) seen.set(r?.id, (seen.get(r?.id) ?? 0) + 1)
  const clean: Loose = {}
  const sorted = (domain: Loose, check: Loose, code: Loose = () => 'invalid') => {
    const out = []
    for (const r of [...(input[domain] ?? [])].filter((x) => x && typeof x === 'object').sort(byId)) {
      if (typeof r.id !== 'string' || !r.id) { warn('invalid', null, `a record in ${domain}`, 'it has no id'); continue }
      if (seen.get(r.id) > 1) { warn('duplicate_id', r.id, `"${r.label ?? r.id}"`, `the id "${r.id}" is used by more than one record`); continue }
      const err = check(r)
      if (err) { warn(code(r, err), r.id, `"${r.label ?? r.creditor ?? (CATS[r.cat]?.label ?? r.id)}"`, err); continue }
      out.push(r)
    }
    clean[domain] = out
    return out
  }
  const amountIf = (v: Loose) => (v === undefined || v === null ? null : amountError(v))
  const dateIf = (d: Loose, what: Loose) => (d === undefined || d === null || isDate(d) ? null : `${what} is not a valid date`)
  const scheduleCode: Loose = (r: Loose, err: Loose) => (err === 'no schedule given' ? 'no_schedule' : err.startsWith('the schedule was not in your words') ? 'schedule_unconfirmed' : 'invalid')

  // ---- income ----
  const incomes = []
  for (const i of sorted('incomes', (i: Loose) => amountError(i.value) ?? amountIf(i.low) ?? cadenceError(i.cadence, INCOME_CADENCES) ?? unsaid(i) ?? byMonthError(i), scheduleCode)) {
    const c = conv(i.value, i.id, `income "${i.label}"`, 'in')
    if (!c) continue
    const undated = i.cadence.type === 'irregular'
    let byMonth = null
    if (i.byMonth) {
      byMonth = i.byMonth.map((amt: Loose) => conv({ amt, cur: i.value.cur }, i.id, `income "${i.label}"`, 'in')?.minor ?? 0)
    }
    // A seasonal income is planned on its average month; the dated ledger pays each month's own amount (B11).
    const typical: Loose = byMonth ? Math.round(byMonth.reduce((s: Loose, x: Loose) => s + x, 0) / 12) : undated ? c.minor : perMonth(c.minor, i.cadence)
    // D39: every income is planned on its usual month; the slow month is kept apart for the lean-month figure.
    const basis = typical
    let basisNote = byMonth ? 'averaged over the year; the pay-date view shows the slow months' : null
    let basisFallback = false
    let slow = byMonth ? Math.min(...byMonth) : null
    const varying = Boolean(byMonth) || i.stability === 'variable'
    // An income paid once a year in a named month is a month-by-month figure: it is that month's money, and nothing in
    // the others. Its slow and usual months are known, so no fallback is guessed.
    const yearly = !byMonth && i.cadence.type === 'annual' && Number.isInteger(i.cadence.month) ? Array.from({ length: 12 }, (_, k) => (k + 1 === i.cadence.month ? c.minor : 0)) : null
    if (yearly) slow = 0
    if (i.stability === 'variable' && !byMonth && !yearly) {
      // The lowest month seen in transactions, else the slow month the user gave, else a labelled fallback. A zero
      // seen in records is no record at all, so it is asked about, never assumed.
      const seen = i.observedLow?.amt > 0 ? conv(i.observedLow, i.id, `lowest month seen for "${i.label}"`, 'in') : null
      const low = !seen && i.low ? conv(i.low, i.id, `low month of "${i.label}"`, 'in') : null
      const lowOf = (x: Loose) => (x ? (undated ? x.minor : perMonth(x.minor, i.cadence)) : null)
      const floor = lowOf(seen) ?? lowOf(low)
      basisFallback = floor === null
      slow = floor !== null ? Math.min(typical, floor) : Math.round(typical * policy.variableIncomeBasis)
      basisNote = seen ? 'usual month planned; the slow month is the lowest in your transactions' : low ? 'usual month planned; the slow month is the one you gave' : `usual month planned; the slow month is taken as ${Math.round(policy.variableIncomeBasis * 100)}% of it until you give one`
    }
    // K8: the months of a season that pay less than the average are named on the review.
    const lowMonths = byMonth ? byMonth.map((x: Loose, k: Loose) => (x < typical ? k + 1 : null)).filter(Boolean) : null
    incomes.push({ id: i.id, label: i.label, typical, basis, basisNote, basisFallback, varying: varying || (Boolean(yearly) && i.stability === 'variable'), slow: varying || yearly ? slow : null, monthVec: byMonth ?? yearly, perOcc: c.minor, byMonth, lowMonths, cadence: i.cadence, undated, accountId: i.accountId ?? null, prov: i.prov, conv: c })
  }

  // Council rule 19: a dated pace is spread over the pay days after today up to and including its date (undated pay on
  // the last day of the month, as the ledger places it). `payPerMonth` turns a per-pay-day share into a monthly figure.
  // Pay days are distinct dates with money on them (a seasonal month with nothing paid is not one), so two incomes on the
  // same date count once, both here and in the ledger's per-pay-day transfers.
  const payers = incomes.filter((i: Loose) => i.typical > 0)
  const payDates = (from: Loose, to: Loose) => new Set(payers.flatMap((i: Loose) => occurrences(i.undated ? { type: 'monthly', day: 31 } : i.cadence, from, to).filter((d: Loose) => !i.byMonth || i.byMonth[Number(d.slice(5, 7)) - 1] > 0)))
  const payPerMonth = payDates(addDays(asOf, 1), addDays(addMonths(asOf, 12), 1)).size / 12
  // A pay dated today has already arrived (it is in the balance), so counting starts tomorrow.
  const payDaysTo = (date: Loose) => (payPerMonth > 0 ? payDates(addDays(asOf, 1), addDays(date, 1)).size : null)
  const payPace = (amount: Loose, days: Loose) => Math.ceil((amount * payPerMonth) / days)

  // K5: a cost with no schedule in the words is taken as monthly and flagged for correction, unless its category is
  // commonly yearly or termly, its amount is large against income, or the words named another schedule: then it is
  // held and asked before it is planned.
  const typicalSoFar = incomes.reduce((s, i: Loose) => s + i.typical, 0)
  const unsaidSchedule = (s: Loose) => s.cadence === undefined || (s.prov?.schedule?.said === false && !s.prov.schedule.heard)
  input.spend = (input.spend ?? []).map((s: Loose) => {
    if (!s || typeof s !== 'object' || !CATS[s.cat] || amountError(s.value) || !unsaidSchedule(s) || market.yearlyCategories.includes(s.cat)) return s
    const c: Loose = convert(s.value, snap, cur, 'out')
    if (c.error || c.minor > policy.scheduleAskShare * typicalSoFar) return s
    const { schedule, ...prov } = s.prov ?? {}
    return { ...s, cadence: { type: 'monthly' }, prov, assumedMonthly: true }
  })

  // ---- accounts: needed first, so money already set aside can be taken from the right place ----
  const accounts: Loose = []
  const locked = []
  // A spending account may be overdrawn: a balance below zero, down to its overdraft limit.
  const overdrawn = (a: Loose) => a.role === 'spending' && a.balance && typeof a.balance.amt === 'number' && Number.isFinite(a.balance.amt) && a.balance.amt < 0 && typeof a.balance.cur === 'string'
  for (const a of sorted('accounts', (a: Loose) => (overdrawn(a) ? null : amountError(a.balance)) ?? amountIf(a.overdraftLimit) ?? amountIf(a.maturityValue) ?? dateIf(a.maturesOn, 'the maturity date'))) {
    const c = conv(a.balance, a.id, `balance of "${a.label}"`, 'in')
    if (!c) continue
    // A saving that cannot be reached before a date is not reserve until then (B8). A certificate with no known date is
    // treated as locked and its date is asked.
    const isLocked = a.role === 'savings' && (a.maturesOn ? a.maturesOn > asOf : a.type === 'certificate')
    if (isLocked) {
      const at = a.maturityValue ? conv(a.maturityValue, a.id, `maturity value of "${a.label}"`, 'in') : null
      locked.push({ id: a.id, label: a.label, minor: c.minor, atMaturity: at?.minor ?? c.minor, maturesOn: a.maturesOn ?? null })
    }
    const limit = a.overdraftLimit ? conv(a.overdraftLimit, a.id, `overdraft limit of "${a.label}"`, 'out') : null
    accounts.push({ id: a.id, label: a.label, type: a.type, role: a.role, minor: c.minor, conv: c, prov: a.prov, locked: isLocked, maturesOn: a.maturesOn ?? null, overdraftLimit: a.overdraftLimit ?? null, overdraftLimitMinor: limit?.minor ?? 0, overdraftApr: a.overdraftApr ?? null, ...(a.type === 'receivable' && a.expectedBy ? { expectedBy: a.expectedBy } : {}) })
  }
  const accountOf = (id: Loose) => accounts.find((a: Loose) => a.id === id) ?? null

  // ---- savings circles ----
  const commitments = []
  const payouts: Loose = []
  const pastPayouts = []
  for (const g of sorted('gameya', (g: Loose) => amountError(g.contribution) ?? amountIf(g.payout) ?? cadenceError(g.cadence ?? { type: 'monthly' }, ['weekly', 'biweekly', 'semimonthly', 'monthly']) ?? dateIf(g.payoutDate, 'the payout date') ?? dateIf(g.endsOn, 'the end date'))) {
    // A circle that has already ended asks nothing more of this month's income.
    if (g.endsOn && g.endsOn < asOf) { warn('circle_ended', g.id, `"${g.label}"`, `ended on ${g.endsOn}`, false); continue }
    const c = conv(g.contribution, g.id, `gam'eya "${g.label}"`, 'out')
    if (!c) continue
    const dueAssumed = (g.cadence?.type ?? 'monthly') === 'monthly' && g.cadence?.day === undefined
    const cadence = dueAssumed ? { type: 'monthly', day: 1 } : g.cadence
    // Once the payout has been collected the contributions are money owed to the other members: a debt, not saving.
    const collected = Boolean(g.payoutDate && g.payoutDate < asOf)
    const p = g.payout && g.payoutDate && !collected ? conv(g.payout, g.id, `payout of "${g.label}"`, 'in') : null
    commitments.push({ id: g.id, label: g.label, monthly: perMonth(c.minor, cadence), perOcc: c.minor, cadence, dueAssumed, endsOn: g.endsOn ?? null, collected, prov: g.prov, conv: c })
    if (p) payouts.push({ id: `${g.id}.payout`, label: `${g.label} payout`, date: g.payoutDate, amount: p.minor, goalId: g.payoutTo ?? null })
    if (collected) pastPayouts.push({ id: g.id, date: g.payoutDate })
  }
  // Only a payout still to come can pay for something; one already collected is part of today's balances.
  const inflowFor = (id: Loose, by: Loose) => payouts.filter((p: Loose) => p.goalId === id && p.date >= asOf && (!by || p.date <= by)).reduce((s: Loose, p: Loose) => s + p.amount, 0)

  // Money already set aside is counted once: out of the reserve if it sits in savings or names no account, out of
  // opening cash if it sits in a spending account.
  const setAside = { savings: 0, spending: new Map(), unplaced: <Loose[]>[] }
  const placeSaved = (rec: Loose, saved: Loose) => {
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
  for (const s of sorted('spend', (s: Loose) => (!CATS[s.cat] ? `unknown category "${s.cat}"` : null) ?? amountError(s.value) ?? cadenceError(s.cadence, SPEND_CADENCES) ?? unsaid(s), scheduleCode)) {
    const meta = CATS[s.cat]
    const cadence = s.cadence
    // A cost the user said is paid out of money they already send (a remittance) is not planned twice.
    if (s.paidFrom) { warn('paid_from', s.id, `"${s.label ?? meta.label}"`, `paid out of ${s.paidFrom}`, false); continue }
    const label = s.label ?? meta.label
    const c = conv(s.value, s.id, `"${label}"`, 'out')
    if (!c) continue
    const need = s.need ?? meta.need
    const social = need === 'commitment' ? SOCIAL_KIND[s.cat] ?? 'support' : null
    // A yearly bill is saved for by its next due date, not by a flat twelfth; a one-off is a known cost on its date. A
    // yearly or one-off commitment (zakat, support) stays a commitment to people (B2).
    if (cadence.type === 'annual' || cadence.type === 'quarterly' || cadence.type === 'once') {
      // A yearly bill whose next due date was given is looked for from that date, however far out it is.
      const from = cadence.next > asOf ? cadence.next : asOf
      const until = addMonths(from, policy.knownCostLookaheadMonths)
      const due = cadence.type === 'once' ? cadence.date : occurrences(cadence, from, until)[0]
      // BUD-130: a quarterly cost that first falls due beyond the look-ahead has no due date to save towards yet. It is
      // not due within the plan's window, so it is left out and said so, never carried on with no date.
      if (due === undefined) { warn('not_due_yet', s.id, `"${label}"`, `nothing is due before ${until}, so it is not planned yet`, false); continue }
      lumpy.push({ id: s.id, cat: s.cat, label, value: s.value, due, cadence, social, // A yearly or one-off cost the person says they pay is a known cost, whatever its category (N2-9); only a
      // goal is a wish.
      essential: true, paceAfter: cadence.type === 'once' ? null : perMonth(c.minor, cadence), prov: s.prov })
      continue
    }
    const monthly = perMonth(c.minor, cadence)
    const isNeed = need === 'fixed' || need === 'flexneed'
    const idx = cutOrder.indexOf(s.cat)
    rawLines.push({
      id: s.id, cat: s.cat, group: groupOf(s.cat), label, key: `${s.cat}|${norm(s.label)}`, monthly, perOcc: c.minor, cadence,
      dated: isDated(cadence), need, social, base: isNeed ? monthly : 0, protect: Boolean(s.protect), assumedMonthly: Boolean(s.assumedMonthly), rank: policy.survivalRank[s.cat] ?? 9,
      cutIdx: idx === -1 ? 999 : idx, prov: s.prov, conv: c, ...(s.paidBy ? { paidBy: s.paidBy } : {}),
    })
  }
  // One line per category unless labelled apart: a tracked bill and an estimate of the same thing never both count.
  const lines: Loose = []
  const twice = []
  for (const l of rawLines) {
    const other: Loose = lines.findIndex((x: Loose) => x.key === l.key)
    if (other === -1) { lines.push(l); continue }
    const a = lines[other]
    const rank = (x: Loose) => EVIDENCE[x.prov?.status ?? 'stated'] ?? 2
    const keepNew = rank(l) > rank(a)
    const [kept, dropped] = keepNew ? [l, a] : [a, l]
    if (keepNew) lines[other] = l
    warn('duplicate_line', dropped.id, `"${dropped.label}"`, `the same line as "${kept.label}"; only one is counted`, false)
    if (rank(kept) > 1 && rank(dropped) > 1) twice.push({ kept: kept.id, dropped: dropped.id, label: kept.label })
  }
  // D40: each credit card as the plan uses it. A cost on a card is spending in its month; cash leaves on the due day.
  const money = (v: Loose) => { const r = v ? convert(v, snap, cur, 'out') : null; return r && !r.error ? r.minor : null }
  const cards = (profile.cards ?? []).filter((k: Loose) => k?.id && k.type === 'credit').sort(byId).map((k: Loose) => ({
    id: k.id, label: k.label ?? 'Card', limit: money(k.limit), balance: money(owedOn(k)) ?? 0, fees: (k.advances ?? []).reduce((t: Loose, a: Loose) => t + (money(a?.fee) ?? 0), 0), apr: typeof k.apr === 'number' ? k.apr : null,
    paysInFull: k.paysInFull ?? null, mode: k.paysInFull === 'yes' ? 'full' : 'carry', assumed: k.paysInFull !== 'yes' && k.paysInFull !== 'no',
    payment: money(k.payment), dueDay: Number.isInteger(k.dueDay) ? k.dueDay : null, statementDay: Number.isInteger(k.statementDay) ? k.statementDay : null, accountId: k.accountId ?? null,
    spend: lines.filter((l: Loose) => l.paidBy === k.id).reduce((t: Loose, l: Loose) => t + l.monthly, 0), lineIds: lines.filter((l: Loose) => l.paidBy === k.id).map((l: Loose) => l.id),
  }))
  // An allowance that covers groceries, plus a groceries line, would pay for food twice. Asked, never netted silently.
  const covers = profile.household?.allowanceCovers ?? []
  // Money sent to family that already pays for some of the household's bills: the same pattern as the allowance.
  const SUPPORT_COVERS: Loose = { medicine: (c: Loose) => c.startsWith('health.'), school: (c: Loose) => c.startsWith('education.'), rent: (c: Loose) => c === 'housing.rent', bills: (c: Loose) => c.startsWith('utilities.'), food: (c: Loose) => c === 'food.groceries' }
  const supportOverlap = []
  for (const sp of (input.spend ?? []).filter((x: Loose) => x?.cat === 'family.support' && Array.isArray(x.covers))) {
    for (const l of lines) if (l.id !== sp.id && sp.covers.some((k: Loose) => SUPPORT_COVERS[k]?.(l.cat))) supportOverlap.push({ id: l.id, supportId: sp.id, kind: 'spend' })
    if (sp.covers.includes('loan')) for (const r of input.debts ?? []) if (r && !r.paidFrom && !['family', 'friend'].includes(r.kind) && r.consequence !== 'relational') supportOverlap.push({ id: r.id, supportId: sp.id, kind: 'debt' })
  }
  const overlap = lines.some((l: Loose) => l.cat === 'family.allowance')
    ? covers.map((k: Loose) => ALLOWANCE_COVERS[k]).filter(Boolean).flatMap((cat: Loose) => lines.filter((l: Loose) => l.cat === cat).map((l: Loose) => l.id))
    : []

  // ---- debts ----
  // Is a debt costly? Against the rate the user says their own savings earn; else a verified liquid rate; else the term
  // rate, labelled as such (A6).
  const own = profile.prefs?.savingsRate
  const threshold = typeof own === 'number' && own >= 0 ? { apr: own, basis: 'own', src: 'what you said your savings earn' }
    : snap.liquidRate?.apr != null ? { apr: snap.liquidRate.apr, basis: 'liquid', src: snap.liquidRate.src }
    : snap.safeReturn?.apr != null ? { apr: snap.safeReturn.apr, basis: 'term', src: snap.safeReturn.src }
    : market.noLocalPrices || market.noLocalRates ? { apr: null, basis: 'none', src: 'no local saving rate is held for where you live' }
    : { apr: policy.costlyAprFallback, basis: 'fallback', src: 'policy' }
  const debts = []
  const debtCheck = (d: Loose) =>
    amountIf(d.value) ?? amountIf(d.payment)
    ?? (d.remaining !== undefined && d.remaining !== null && !(Number.isInteger(d.remaining) && d.remaining >= 0) ? 'the number of payments left is not a whole number of zero or more' : null)
    ?? (d.apr !== undefined && d.apr !== null && !(typeof d.apr === 'number' && d.apr >= 0 && d.apr <= 200) ? 'the interest rate is not between 0 and 200% a year' : null)
    ?? (d.cadence ? cadenceError(d.cadence, ['weekly', 'biweekly', 'semimonthly', 'monthly', 'once']) : null)
    ?? (d.horizonMonths !== undefined && d.horizonMonths !== null && !(Number.isInteger(d.horizonMonths) && d.horizonMonths >= 1) ? 'the months to repay is not a whole number of one or more' : null)
    ?? dateIf(d.expectedBy, 'the date the money is expected back')
  for (const d of sorted('debts', debtCheck)) {
    const label = d.label ?? d.creditor
    const relational = d.consequence === 'relational' || RELATIONAL_KINDS.has(d.kind)
    const standing = relational ? 'relational' : d.consequence ?? 'standard'
    const once = d.cadence?.type === 'once' && !relational
    const pay: Loose = d.payment ? conv(d.payment, d.id, `payment on "${label}"`, 'out') : null
    if (d.payment && !pay) continue
    // An instalment plan stated as "X a month, N left" has a balance of X times N; the engine works it out, not the model.
    const value = d.value ?? (once && d.payment ? d.payment : d.payment && d.remaining != null ? { amt: d.payment.amt * d.remaining, cur: d.payment.cur } : null)
    let bal = null
    if (value) {
      const c = conv(value, d.id, `debt "${label}"`, 'out')
      if (!c) continue
      bal = c
    } else if (!pay) {
      warn('debt_no_balance', d.id, `debt "${label}"`, 'no balance and no payment given')
      continue
    }
    if (bal && bal.minor === 0) { warn('debt_cleared', d.id, `debt "${label}"`, 'nothing is owed', false); continue }
    const balance: Loose = bal?.minor ?? null
    const base = { id: d.id, label, creditor: d.creditor, kind: d.kind, standing, legalRisk: market.legalRisk && policy.legalStandings.includes(standing), standingAsked: !relational && d.consequence == null, limit: d.limit ?? null, fromCard: Boolean(d.fromCard), prov: d.prov }

    // A debt paid in one sum keeps its standing and stays a debt (B3). The month carries its steady pace; the date is
    // judged in the dated ledger (B6).
    if (once) {
      const amount = Math.min(pay?.minor ?? balance, balance ?? pay.minor)
      const past = d.cadence.date < asOf
      const months = past ? 1 : monthsUntil(asOf, d.cadence.date)
      const steady = Math.ceil(amount / Math.max(months, policy.oneOffSpreadMonths))
      debts.push({
        ...base, balance: amount, balanceUnknown: false, orig: value, conv: bal, remaining: null, apr: d.apr ?? null, aprUnknown: false, rateType: 'reducing', effApr: d.apr ?? null, r: (d.apr ?? 0) / 1200,
        flat: null, flatMismatch: false, negAm: false, costly: false, extraOk: false, minMonthly: steady, catchUp: Math.max(0, Math.ceil(amount / months) - steady), perOcc: amount,
        cadence: d.cadence, once: { date: d.cadence.date, amount, months, past }, dueAssumed: false, scheduled: true, expectMonths: null, expected: false, paymentUnknown: false,
        priority: d.priority ?? policy.defaultPriority.flexDebt,
      })
      continue
    }
    const dueAssumed = Boolean(pay) && (!d.cadence || (d.cadence.type === 'monthly' && d.cadence.day === undefined && d.cadence.window === undefined))
    const cadence = dueAssumed ? { type: 'monthly', day: 1 } : d.cadence ?? { type: 'monthly', day: 1 }
    // A payment never exceeds what is owed.
    const perOcc: Loose = pay ? (balance === null ? pay.minor : Math.min(pay.minor, balance)) : 0
    const payMonthly = pay ? (balance === null ? perMonth(perOcc, cadence) : Math.min(balance, perMonth(perOcc, cadence))) : 0

    // Rates. A flat rate is converted from the quoted rate over the remaining term (B4); the loan follows its contract.
    let r = d.apr != null ? d.apr / 1200 : null
    let flat = null
    let flatMismatch = false
    if (d.rateType === 'flat' && d.apr != null && pay) {
      const fy = d.apr / 100
      const denom = perOcc - (balance * fy) / 12
      const months = d.remaining ?? (balance !== null && denom > 0 ? Math.round(balance / denom) : null)
      if (months) {
        const perUnit = (1 + (fy * months) / 12) / months
        r = impliedMonthlyRate(1, perUnit, months)
        flat = { months, total: perOcc * months, interest: balance === null ? null : Math.max(0, perOcc * months - balance) }
        // The rate and the stated payment must agree; if they do not, the balance or the rate is wrong and is asked.
        flatMismatch = balance !== null && Math.abs(balance * perUnit - perOcc) > policy.flatMismatchShare * perOcc
      }
    }
    const effApr = r === null ? null : Math.round(r * 1200 * 10) / 10
    const aprUnknown = d.apr == null && (d.kind === 'credit_card' || d.kind === 'bank_loan')
    const negAm = !flat && r !== null && r > 0 && balance !== null && pay !== null && payMonthly < Math.round(balance * r)
    // An unknown card rate is treated as costly rather than as free money; no rate is invented.
    const costly = !relational && balance !== null && (negAm || (aprUnknown && d.kind === 'credit_card') || (effApr !== null && threshold.apr !== null && effApr > threshold.apr))
    const expectMonths = relational ? (d.horizonMonths ?? (d.expectedBy && d.expectedBy > asOf ? monthsUntil(asOf, d.expectedBy) : d.cadence?.type === 'once' && d.cadence.date > asOf ? monthsUntil(asOf, d.cadence.date) : null)) : null
    const agreed = relational && d.agreed === true && Boolean(pay) && d.cadence?.type !== 'once'
    debts.push({
      ...base, balance, balanceUnknown: balance === null, orig: value, conv: bal, remaining: d.remaining ?? null,
      apr: d.apr ?? null, aprUnknown, rateType: d.rateType ?? 'reducing', effApr, r: r ?? 0, flat, flatMismatch, negAm, costly,
      extraOk: costly && d.kind !== 'installment' && !flat,
      minMonthly: relational && !agreed ? 0 : payMonthly, catchUp: 0, perOcc, cadence, once: null, dueAssumed: dueAssumed && (!relational || agreed),
      // A family debt is a required payment only when a schedule was agreed. One the lender merely expects back by a
      // date is planned with the goals, ahead of them, and flagged late if the plan cannot meet that date.
      scheduled: relational ? agreed : Boolean(pay),
      expectMonths, expected: !agreed && expectMonths !== null,
      paymentUnknown: !relational && !pay,
      priority: d.priority ?? policy.defaultPriority.flexDebt,
    })
  }
  for (const d of <Loose[]>debts) if (d.expected) d.minMonthly = Math.ceil(d.balance / d.expectMonths)
  // An overdrawn account: the overdrawn amount is owed and shown, repaid as pay lands in the account. It is not a
  // required payment and takes no extra; the dated ledger already starts from the negative balance.
  for (const a of <Loose[]>accounts.filter((x: Loose) => x.role === 'spending' && x.minor < 0)) {
    debts.push({
      id: `${a.id}.overdraft`, label: `${a.label} overdraft`, creditor: a.label, kind: 'overdraft', standing: 'standard', legalRisk: false, standingAsked: false, limit: a.overdraftLimit ?? null, fromCard: false, prov: a.prov,
      balance: -a.minor, balanceUnknown: false, orig: a.conv.orig, conv: a.conv, remaining: null, apr: a.overdraftApr ?? null, aprUnknown: false, rateType: 'reducing', effApr: a.overdraftApr ?? null, r: 0,
      flat: null, flatMismatch: false, negAm: false, costly: false, extraOk: false, minMonthly: 0, catchUp: 0, perOcc: 0, cadence: { type: 'monthly', day: 1 }, once: null, dueAssumed: false,
      scheduled: false, expectMonths: null, expected: false, paymentUnknown: false, priority: policy.defaultPriority.flexDebt, overdraft: true,
    })
  }
  // A payment made out of money already sent to family is inside that money: tracked, not planned again.
  // D40: what goes on a card that carries a balance is added to what is owed on it each month.
  for (const d of <Loose[]>debts) { const r = clean.debts.find((x: Loose) => x.id === d.id); const k = cards.find((c: Loose) => c.id === d.id || c.id === r?.cardId); if (k && k.mode === 'carry' && k.spend > 0) { d.cardSpend = k.spend; d.cardId = k.id } }
  // QA1-5, D45: what goes on a card that carries a balance is spending in its month but not cash out; the cash is the
  // card's payment (a debt payment in the plan). So while that payment is planned, the charged lines ask nothing of
  // this month's income (the ledger already leaves them out). With no payment planned they stay cash: nothing vanishes.
  const paying = new Set(debts.filter((d: Loose) => d.cardSpend && d.scheduled && d.minMonthly > 0).map((d: Loose) => d.cardId))
  for (const l of <Loose[]>lines) if (l.paidBy && paying.has(l.paidBy)) l.onCarry = true
  for (const d of <Loose[]>debts) { const r = clean.debts.find((x: Loose) => x.id === d.id); if (r?.paidFrom) { d.paidFrom = r.paidFrom; d.ownMonthly = d.minMonthly; d.scheduled = false; d.minMonthly = 0; d.dueAssumed = false } }

  // ---- known costs ----
  const irregular = []
  const pastDue = []
  const known = [
    ...sorted('irregular', (x: Loose) => (!CATS[x.cat] ? `unknown category "${x.cat}"` : null) ?? amountError(x.value) ?? amountIf(x.saved) ?? (isDate(x.due) ? null : 'the due date is not a valid date') ?? paymentsError(x.payments))
      // Several dated payments of one known cost (n4 item 4): each is set aside for by its own date; the year is their sum.
      .flatMap((x) => (Array.isArray(x.payments) && x.payments.length ? x.payments.map((p: Loose, k: Loose) => ({ ...x, id: `${x.id}.p${k + 1}`, label: `${x.label} (payment ${k + 1} of ${x.payments.length})`, value: p.value, due: p.due, saved: k === 0 ? x.saved : undefined, paymentOf: x.id })) : [x])).map((x) => ({ ...x, cadence: { type: 'once', date: x.due }, social: CATS[x.cat].need === 'commitment' ? SOCIAL_KIND[x.cat] ?? 'support' : null })),
    ...lumpy,
  ].sort(byId)
  for (const x of known) {
    const c: Loose = conv(x.value, x.id, `"${x.label}"`, 'out')
    if (!c) continue
    const saved = x.saved ? conv(x.saved, x.id, `saved for "${x.label}"`, 'in')?.minor ?? 0 : 0
    placeSaved(x, saved)
    // A due date already passed is asked about, not crammed into this month.
    const past = x.due < asOf
    if (past) pastDue.push(x.id)
    const months: Loose = past ? null : monthsUntil(asOf, x.due)
    const inflow = past ? 0 : inflowFor(x.id, x.due)
    const fromCash = Math.max(0, c.minor - saved - inflow)
    // Rule 19 by pay days; a cost due before the next pay day keeps the calendar pace (it is paid from cash in hand).
    const payDays = past ? null : payDaysTo(x.due)
    const pace = past ? 0 : payDays ? payPace(fromCash, payDays) : Math.ceil(fromCash / months)
    const paceAfter = x.paceAfter ?? null
    // The month is judged on the steady pace (B6): a recurring bill's monthly share, a one-off spread over at least a
    // year. What the due date needs on top is a catch-up, funded after lifestyle; the ledger judges the date itself.
    const steady = past ? 0 : paceAfter !== null ? Math.min(pace, paceAfter) : Math.ceil(fromCash / Math.max(months, policy.oneOffSpreadMonths))
    irregular.push({
      id: x.id, cat: x.cat, group: x.group ?? groupOf(x.cat), label: x.label, amount: c.minor, saved, heldIn: x.heldIn ?? null, inflow, due: x.due, months, past,
      fromCash, pace, steady, catchUp: pace - steady, paceAfter, cadence: x.cadence, social: x.social ?? null,
      essential: x.essential ?? !x.wish, priority: x.priority ?? policy.defaultPriority.knownCost, prov: x.prov, conv: c,
    })
  }

  // ---- goals ----
  const goals = []
  const pastGoals = []
  const infl = snap.inflation ?? null
  const grow = (today: Loose, rate: Loose, months: Loose) => Math.round(today * powInt(1 + monthlyOfYearly(rate), months))
  for (const g of sorted('goals', (g: Loose) => amountIf(g.target) ?? amountIf(g.saved) ?? amountIf(g.monthly) ?? dateIf(g.deadline, 'the deadline'))) {
    const t: Loose = g.target ? conv(g.target, g.id, `goal "${g.label}"`, 'out') : null
    if (g.target && !t) continue
    const saved = g.saved ? conv(g.saved, g.id, `saved for "${g.label}"`, 'in')?.minor ?? 0 : 0
    placeSaved(g, saved)
    const past = Boolean(g.deadline && g.deadline < asOf)
    if (past) pastGoals.push(g.id)
    const months = g.deadline && !past ? monthsUntil(asOf, g.deadline) : null
    const today = t?.minor ?? null
    // Only a goal priced in the planning currency follows local inflation; a dollar or riyal price follows its own
    // currency. Planned on the base of the range, with the low and high shown beside it (A7).
    // Expert review (c): unanswered, a goal priced in the pack's own currency at least `indexDefaultMonths` from its start
    // rises by default, labelled as assumed until the person answers.
    const since = typeof g.since === 'string' && g.since < asOf ? g.since : asOf
    const byDefault = g.indexed === undefined && Boolean(months) && market.currency === cur && Boolean(g.deadline) && monthsUntil(since, g.deadline) >= policy.indexDefaultMonths
    const indexable = today !== null && (g.indexed || byDefault) && months && infl && t.orig.cur === cur
    const target = indexable ? grow(today, infl.base, months) : today
    const inflow = inflowFor(g.id, g.deadline)
    const remaining = target === null ? null : Math.max(0, target - saved - inflow)
    const stated = g.monthly ? conv(g.monthly, g.id, `monthly for "${g.label}"`, 'out')?.minor ?? 0 : 0
    const payDays = g.deadline && !past ? payDaysTo(g.deadline) : null
    goals.push({
      id: g.id, label: g.label, targetToday: today, target, indexed: Boolean(indexable), indexedBy: indexable ? (g.indexed ? 'answer' : 'default') : null,
      targetRange: indexable ? { low: grow(today, infl.low, months), high: grow(today, infl.high, months) } : null,
      saved, heldIn: g.heldIn ?? null, inflow, remaining,
      deadline: g.deadline ?? null, months, past, pace: past ? 0 : remaining !== null && months ? (payDays === null ? Math.ceil(remaining / months) : payDays > 0 ? payPace(remaining, payDays) : 0) : stated,
      payDays, beforePayday: payDays === 0 && remaining !== null && remaining > 0,
      fewerPaydays: Boolean(payDays && remaining && months && payPace(remaining, payDays) > Math.ceil(remaining / months)),
      priority: g.priority ?? policy.defaultPriority.goal, priorityGiven: g.priority != null, prov: g.prov,
    })
  }

  const longterm = []
  for (const l of sorted('longterm', (l: Loose) => amountError(l.value))) {
    const c = conv(l.value, l.id, `"${l.label}"`, 'out')
    if (c) longterm.push({ id: l.id, label: l.label, monthly: c.minor, prov: l.prov })
  }

  // ---- cash and reserve ----
  const overdraftLimit = accounts.filter((x: Loose) => x.role === 'spending').reduce((t: Loose, x: Loose) => t + (x.overdraftLimitMinor ?? 0), 0)
  let opening = 0
  let savings = 0
  const stores = []
  for (const a of <Loose[]>accounts) {
    if (a.role === 'spending') opening += a.minor < 0 ? a.minor : Math.max(0, a.minor - (setAside.spending.get(a.id) ?? 0))
    else if (a.role === 'savings' && !a.locked) savings += a.minor
    else if (a.role !== 'savings') stores.push({ id: a.id, label: a.label, minor: a.minor, conv: a.conv })
  }
  const earmarked = Math.min(savings, setAside.savings)
  const reserveNow = Math.max(0, savings - earmarked)

  const incomeTypical = incomes.reduce((s, i: Loose) => s + i.typical, 0)
  const incomeBasis = incomes.reduce((s, i: Loose) => s + i.basis, 0)
  const lean = leanMonth(incomes, profile.household?.slowTogether, policy)
  // What the reserve protects (B13, decision 8): needs, scheduled debt payments, circle contributions and monthly
  // commitments to people. A one-off is not an ongoing cost, so it is left out. The fuller target adds the steady pace
  // of every essential recurring known cost (B1).
  const required = debts.filter((d) => d.scheduled && !d.once).reduce((s, d) => s + d.minMonthly, 0) + commitments.reduce((s, c) => s + c.monthly, 0)
  const essentialMonthly = lines.reduce((s: Loose, l: Loose) => s + (l.base || (l.social ? l.monthly : 0)), 0) + required
  const knownOngoing = irregular.filter((x) => x.essential && !x.past && x.paceAfter !== null).reduce((s, x) => s + x.paceAfter, 0)
  const anyCostly = debts.some((d) => d.costly)
  const rm = reserveMonths(profile, policy)
  const starterWeeks = anyCostly ? policy.starterWeeksWithCostlyDebt : policy.starterWeeks
  const starterTarget = Math.round((essentialMonthly * 12 * starterWeeks) / 52)
  const fullTarget = Math.max(starterTarget, (essentialMonthly + knownOngoing) * rm.months)
  const starterGap = Math.max(0, starterTarget - reserveNow)
  const fullGap = Math.max(0, fullTarget - Math.max(reserveNow, starterTarget))
  const horizon = profile.prefs?.reserveHorizonMonths ?? policy.reserveHorizonMonths

  // What was held out of the plan, with its amount as entered, so the plan never reads richer than it is.
  const recordOf = (id: Loose) => DOMAINS.flatMap((d) => input[d] ?? []).find((r) => r?.id === id)
  const heldOut = warnings.filter((w: Loose) => w.drops).map((w: Loose) => ({ id: w.id, code: w.code, what: w.what, detail: w.detail, value: (() => { const r = w.id && recordOf(w.id); const v = r ? r.value ?? r.balance ?? r.payment ?? r.target ?? r.contribution ?? null : null; return v && !amountError(v) ? v : null })() }))

  return {
    lean, cards,
    // D43: money someone owes the person. Its repayment is money coming back on its expected date: never income.
    receivables: accounts.filter((a: Loose) => a.type === 'receivable' && a.minor > 0).map((a: Loose) => ({ id: a.id, label: a.label, minor: a.minor, expectedBy: a.expectedBy ?? null })),
    planCur: cur, asOf, payPerMonth, market, warnings, heldOut, clean, incomes, lines, debts, commitments, payouts, pastPayouts, irregular, goals, longterm, accounts, locked, stores,
    // No spending account with a known balance: the opening cash is not known, only assumed 0 (iOS round 13b, P5a).
    opening, ...(accounts.some((a: Loose) => a.role === 'spending') ? {} : { openingUnknown: true }), overdraftLimit, savings, earmarked, incomeTypical, incomeBasis, essentialMonthly, knownOngoing, threshold, anyCostly, inflation: infl?.base ?? 0, inflationRange: infl ? { low: infl.low, base: infl.base, high: infl.high } : null,
    flags: { twice, overlap, supportOverlap, unplaced: setAside.unplaced, pastDue, pastGoals, unknownMaturity: locked.filter((x) => !x.maturesOn).map((x) => x.id) },
    reserve: {
      now: reserveNow, starterTarget, fullTarget, starterWeeks, months: rm.months, reasons: rm.reasons, locked: locked.reduce((s, x: Loose) => s + x.minor, 0),
      starterPace: Math.ceil(starterGap / policy.starterFundMonths), fullPace: Math.ceil(fullGap / horizon), horizon,
    },
  }
}
