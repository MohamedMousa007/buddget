import type { Loose } from '../types'
import { addDays, addMonths, daysBetween, occurrences } from '../schedule'
import { cardMonths } from './cards'

// Money that can wait for spare cash. A known cost is not here: what is set aside for it stays in cash, and the bill
// leaves cash on its due date like any other must-pay.
const TRANSFER_KINDS = new Set(['reserve', 'debt_extra', 'debt_flex', 'goal', 'longterm'])

/** Income and required payments as dated events from `from` to `to`, and the everyday spending spread per month. */
function events(n: Loose, alloc: Loose, from: Loose, to: Loose, asLived: Loose = false) {
  const line = (id: Loose) => alloc.lines.find((l: Loose) => l.id === id)
  const ratio = (l: Loose) => (l && l.want > 0 ? l.funded / l.want : 0)
  // Income with no known date is assumed to arrive on the last day of the month: the latest plausible day. A seasonal
  // income pays each month's own amount.
  const incomeEvents = []
  for (const i of n.incomes) {
    if (i.typical <= 0) continue
    const scale = i.byMonth ? 1 : i.basis / i.typical
    const cadence = i.undated ? { type: 'monthly', day: 31 } : i.cadence
    for (const date of occurrences(cadence, from, to)) {
      const amount = i.byMonth ? i.byMonth[Number(date.slice(5, 7)) - 1] : Math.round(i.perOcc * scale)
      // A pay dated today has arrived: it is already in the balance, not income still to come.
      if (amount > 0 && date > from) incomeEvents.push({ date, amount, label: i.label, undated: i.undated })
    }
  }
  // A certificate that matures inside the window pays into cash on its date (what it pays at maturity).
  for (const x of n.locked ?? []) if (x.maturesOn && x.maturesOn >= from && x.maturesOn < to) incomeEvents.push({ date: x.maturesOn, amount: x.atMaturity, label: `${x.label} matures`, undated: false, maturity: true })
  // D43: an expected repayment of money owed to the person arrives on its date. It is cash in, never income.
  for (const x of n.receivables ?? []) if (x.expectedBy && x.expectedBy >= from && x.expectedBy < to) incomeEvents.push({ date: x.expectedBy, amount: x.minor, label: `${x.label} paid back`, undated: false, repayment: true })
  // Required items leave cash in full whether or not the plan could fund them (B7); lifestyle only as far as funded.
  const dated = []
  const add = (cadence: Loose, perOcc: Loose, r: Loose, label: Loose, extra: Loose = {}) => {
    if (r <= 0) return
    // QA2-10: a required payment leaves cash in full (B7), but the plan may not have funded it; `short` says how much of it
    // this month's money does not cover, so a "pay this" row never contradicts a step that funds none of it.
    const short = extra.funded !== undefined && extra.funded < 1 ? Math.round(perOcc * r * (1 - Math.max(0, extra.funded))) : 0
    for (const date of occurrences(cadence, from, to)) if (!extra.endsOn || date <= extra.endsOn) dated.push({ date, amount: Math.round(perOcc * r), label, ...(extra.dueAssumed ? { dueAssumed: true } : {}), ...(extra.known ? { known: true } : {}), ...(short > 0 ? { short } : {}) })
  }
  const fundedShare = (id: Loose) => { const l = line(id); return l && l.want > 0 ? l.funded / l.want : undefined }
  // As lived: lifestyle leaves cash in full too (the "as you live now" version, used for the run-out date).
  const required = (l: Loose) => asLived || l.base > 0 || Boolean(l.social)
  // D40: a cost on a card is not cash on its own day. A card paid in full leaves cash on its due day: each payment is the
  // statement before it. A card that carries a balance leaves cash through its debt payment below.
  const onCard = (l: Loose) => Boolean(l.paidBy) && (n.cards ?? []).some((c: Loose) => c.id === l.paidBy)
  for (const c of n.cards ?? []) {
    if (c.mode !== 'full') continue
    const rows = cardMonths(c, 24)
    occurrences({ type: 'monthly', day: c.dueDay ?? 28 }, from, to).forEach((date: Loose, k: Loose) => { if (rows[k]?.payment > 0) dated.push({ date, amount: rows[k].payment, label: `${c.label} payment`, ...(c.dueDay === null ? { dueAssumed: true } : {}) }) })
  }
  for (const l of n.lines) if (l.dated && !onCard(l)) add(l.cadence, l.perOcc, required(l) ? 1 : ratio(line(l.id)), l.label)
  for (const c of n.commitments) add(c.cadence, c.perOcc, 1, c.label, { endsOn: c.endsOn, dueAssumed: c.dueAssumed, funded: fundedShare(c.id) })
  for (const d of n.debts) {
    if (d.once) { if (!d.once.past) add({ type: 'once', date: d.once.date }, d.once.amount, 1, `${d.label} payment`, { known: true }); continue }
    if (d.scheduled && d.minMonthly > 0) add(d.cadence, d.perOcc, 1, `${d.label} payment`, { dueAssumed: d.dueAssumed, funded: fundedShare(`${d.id}#min`) })
  }
  // A known cost leaves cash on its due date: the amount less what sits in savings for it and any payout on its way.
  for (const x of n.irregular) {
    if (x.past) continue
    const r = x.essential || asLived ? 1 : ratio(line(x.id))
    if (r <= 0) continue
    for (const date of occurrences(x.cadence, from, to)) dated.push({ date, amount: Math.round((date === x.due ? x.fromCash : x.amount) * r), label: x.label, known: true })
  }
  dated.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : a.label < b.label ? -1 : a.label > b.label ? 1 : a.amount - b.amount))
  // Undated everyday spending is spread evenly: needs and commitments in full, lifestyle as funded.
  const spreadMonthly = n.lines.filter((l: Loose) => !l.dated && !onCard(l)).reduce((s: Loose, l: Loose) => s + (required(l) ? l.monthly : line(l.id)?.funded ?? 0), 0)
  return { incomeEvents, dated, spreadMonthly }
}

/**
 * The dated ledger. A month can balance in total and still run dry before payday; this model walks the actual pay
 * dates and due dates. Each period starts at a pay date. A backward pass works out how much cash must be on hand
 * after each pay to cover what is due before the next one; a forward pass then moves money to savings, goals and extra
 * debt payments only out of cash that is not needed for that, and defers the rest to a later pay date.
 * The ledger runs `ledgerLookaheadDays` past the reported window so the last reported pay holds cash for what follows.
 * A second walk, over `runOutMonths`, moves nothing to savings and pays every required item in full: the day its
 * balance first falls below zero is the date the money runs out.
 */
export function cashflow(n: Loose, alloc: Loose, policy: Loose) {
  const asOf = n.asOf
  const end = addDays(asOf, policy.horizonDays)
  const runEnd = addDays(end, policy.ledgerLookaheadDays)
  const { incomeEvents, dated, spreadMonthly } = events(n, alloc, asOf, runEnd)
  const spreadTo = (k: Loose) => Math.round((spreadMonthly * 12 * k) / 365)
  // Transfers are planned in proportion to time, so pay that arrives unevenly (a yearly bonus) cannot hide money.
  const transfersMonthly = alloc.lines.filter((l: Loose) => TRANSFER_KINDS.has(l.kind)).reduce((s: Loose, l: Loose) => s + l.funded, 0)
  const plannedTo = (k: Loose) => Math.round((transfersMonthly * 12 * k) / 365)
  // Council rule 19: each pay day moves its regular share and nothing is moved before the first pay (no catch-up from
  // the day the plan is built). With no pay day at all, transfers keep their share of the days.
  const perPay = n.payPerMonth > 0 ? Math.round(transfersMonthly / n.payPerMonth) : null

  const paydays = [...new Set(incomeEvents.map((e) => e.date))].sort()
  const bounds = [asOf, ...paydays.filter((d) => d > asOf), runEnd]
  const periods: Loose = bounds.slice(0, -1).map((start, i) => {
    const stop = bounds[i + 1]
    const pays = incomeEvents.filter((e) => e.date === start)
    const due = dated.filter((e) => e.date >= start && e.date < stop)
    const from = daysBetween(asOf, start)
    const to = daysBetween(asOf, stop)
    const spread = spreadTo(to) - spreadTo(from)
    return {
      start, end: stop, days: to - from, income: pays.filter((e) => !e.repayment).reduce((s, e) => s + e.amount, 0), incomeLabels: pays.filter((e) => !e.repayment).map((e) => e.label),
      repaid: pays.filter((e) => e.repayment).reduce((s, e) => s + e.amount, 0), repayments: pays.filter((e) => e.repayment).map((e) => ({ label: e.label, amount: e.amount })),
      undatedIncome: pays.some((e) => e.undated), maturities: pays.filter((e) => e.maturity).map((e) => ({ label: e.label, amount: e.amount })), due, dueTotal: due.reduce((s, e) => s + e.amount, 0), spread, perDay: Math.round(spread / (to - from)),
      planned: perPay === null ? plannedTo(to) - plannedTo(from) : pays.some((e) => !e.repayment && !e.maturity) ? perPay : 0,
    }
  })

  const req = new Array(periods.length).fill(0)
  for (let i = periods.length - 1; i >= 0; i--) {
    const next = i + 1 < periods.length ? Math.max(0, req[i + 1] - periods[i + 1].income - periods[i + 1].repaid) : 0
    periods[i].holdForNext = next
    req[i] = periods[i].dueTotal + periods[i].spread + next
  }

  const shown = periods.filter((p: Loose) => p.start < end)
  // An overdraft lets the balance go below zero down to its limit; cash runs short only past it.
  const floor = -(n.overdraftLimit ?? 0)
  let bal = n.opening
  let backlog = 0
  let shownBacklog = 0
  let firstGapDate = null
  for (const [i, p] of periods.entries()) {
    bal += p.income + p.repaid
    const wanted = p.planned + backlog
    p.transfer = Math.min(wanted, Math.max(0, bal - req[i]))
    backlog = wanted - p.transfer
    p.deferred = Math.max(0, p.planned - p.transfer)
    bal -= p.transfer
    if (i < shown.length && bal - p.dueTotal - p.spread < floor && firstGapDate === null) {
      // Walk the days to name the date the cash runs out.
      let run = bal
      for (let k = 0; k < p.days && firstGapDate === null; k++) {
        const day = addDays(p.start, k)
        const off = daysBetween(asOf, day)
        run -= p.due.filter((e: Loose) => e.date === day).reduce((s: Loose, e: Loose) => s + e.amount, 0) + (spreadTo(off + 1) - spreadTo(off))
        if (run < floor) firstGapDate = day
      }
    }
    bal -= p.dueTotal + p.spread
    p.endBalance = bal
    if (i === shown.length - 1) shownBacklog = backlog
  }

  // The money-runs-out walk.
  const outEnd = addMonths(asOf, policy.runOutMonths)
  const long = events(n, alloc, asOf, outEnd, true)
  const inBy = new Map()
  const outBy = new Map()
  for (const e of long.incomeEvents) inBy.set(e.date, (inBy.get(e.date) ?? 0) + e.amount)
  for (const e of long.dated) outBy.set(e.date, (outBy.get(e.date) ?? 0) + e.amount)
  const spreadLong = (k: Loose) => Math.round((long.spreadMonthly * 12 * k) / 365)
  let cash = n.opening
  let runsOutOn = null
  for (let k = 0, day = asOf; day < outEnd; k++, day = addDays(day, 1)) {
    cash += (inBy.get(day) ?? 0) - (outBy.get(day) ?? 0) - (spreadLong(k + 1) - spreadLong(k))
    if (cash < floor) { runsOutOn = day; break }
  }

  const minBalance = shown.length ? Math.min(...shown.map((p: Loose) => p.endBalance)) : n.opening
  const timingGap = Math.max(0, floor - minBalance)
  // An unknown opening walked from 0 can only invent a gap (cash on hand only adds): no short date is claimed from it, and
  // the gap is kept apart so the builder asks what is on hand (iOS round 13b, P5a; double council, council-opening-balance.md).
  const hidden = n.openingUnknown && (timingGap > 0 || runsOutOn !== null)
  return {
    opening: n.opening, overdraftLimit: n.overdraftLimit ?? 0, from: asOf, to: end, runTo: runEnd, periods: shown, minBalance, timingGap: hidden ? 0 : timingGap, firstGapDate: hidden ? null : firstGapDate,
    runsOutOn: hidden ? null : runsOutOn, runsOutBasis: 'current', runOutHorizon: outEnd, ...(hidden ? { openingUnknownGap: Math.max(1, timingGap) } : {}),
    transfersPlanned: shown.reduce((s: Loose, p: Loose) => s + p.planned, 0), transfersMade: shown.reduce((s: Loose, p: Loose) => s + p.transfer, 0), backlog: shownBacklog,
    undatedIncome: shown.some((p: Loose) => p.undatedIncome), dueAssumed: shown.some((p: Loose) => p.due.some((e: Loose) => e.dueAssumed)),
    payouts: n.payouts.filter((p: Loose) => p.date >= asOf && p.date < end),
  }
}
