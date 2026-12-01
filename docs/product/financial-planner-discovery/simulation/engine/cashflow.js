import { addDays, daysBetween, occurrences } from './schedule.js'

// Money that can wait for spare cash. A known cost is not here: what is set aside for it stays in cash, and the bill
// leaves cash on its due date like any other must-pay.
const TRANSFER_KINDS = new Set(['reserve', 'debt_extra', 'debt_flex', 'goal', 'longterm'])

/**
 * The dated ledger. A month can balance in total and still run dry before payday; this model walks the actual pay
 * dates and due dates. Each period starts at a pay date. A backward pass works out how much cash must be on hand
 * after each pay to cover what is due before the next one; a forward pass then moves money to savings, goals and extra
 * debt payments only out of cash that is not needed for that, and defers the rest to a later pay date.
 * The ledger runs `ledgerLookaheadDays` past the reported window so the last reported pay holds cash for what follows.
 */
export function cashflow(n, alloc, policy) {
  const asOf = n.asOf
  const end = addDays(asOf, policy.horizonDays)
  const runEnd = addDays(end, policy.ledgerLookaheadDays)
  const line = (id) => alloc.lines.find((l) => l.id === id)
  const ratio = (l) => (l && l.want > 0 ? l.funded / l.want : 0)

  // Income with no known date is assumed to arrive on the last day of the month: the latest plausible day.
  const incomeEvents = []
  for (const i of n.incomes) {
    if (i.typical <= 0) continue
    const scale = i.basis / i.typical
    const cadence = i.undated ? { type: 'monthly', day: 31 } : i.cadence
    for (const date of occurrences(cadence, asOf, runEnd)) incomeEvents.push({ date, amount: Math.round(i.perOcc * scale), label: i.label, undated: i.undated })
  }

  const dated = []
  const addDated = (cadence, perOcc, r, label, extra = {}) => {
    if (r <= 0) return
    for (const date of occurrences(cadence, asOf, runEnd)) if (!extra.endsOn || date <= extra.endsOn) dated.push({ date, amount: Math.round(perOcc * r), label, ...(extra.dueAssumed ? { dueAssumed: true } : {}) })
  }
  for (const l of n.lines) if (l.dated) addDated(l.cadence, l.perOcc, ratio(line(l.id)), l.label)
  for (const c of n.commitments) addDated(c.cadence, c.perOcc, ratio(line(c.id)), c.label, { endsOn: c.endsOn, dueAssumed: c.dueAssumed })
  for (const d of n.debts) if (d.scheduled && d.minMonthly > 0) addDated(d.cadence, d.perOcc, ratio(line(`${d.id}#min`)), `${d.label} payment`, { dueAssumed: d.dueAssumed })
  // A known cost leaves cash on its due date: the amount less what sits in savings for it and any payout on its way.
  // An essential cost is paid whatever was set aside; a discretionary one only as far as the plan funds it.
  for (const x of n.irregular) {
    if (x.past) continue
    const r = x.essential ? 1 : ratio(line(x.id))
    if (r <= 0) continue
    for (const date of occurrences(x.cadence, asOf, runEnd)) dated.push({ date, amount: Math.round((date === x.due ? x.fromCash : x.amount) * r), label: x.label, known: true })
  }
  dated.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : a.label < b.label ? -1 : a.label > b.label ? 1 : a.amount - b.amount))

  // Undated everyday spending is spread evenly; cumulative rounding keeps the daily pieces adding up exactly.
  const spreadMonthly = n.lines.filter((l) => !l.dated).reduce((s, l) => s + line(l.id).funded, 0)
  const spreadTo = (k) => Math.round((spreadMonthly * 12 * k) / 365)
  // Transfers are planned in proportion to time, so pay that arrives unevenly (a yearly bonus) cannot hide money.
  const transfersMonthly = alloc.lines.filter((l) => TRANSFER_KINDS.has(l.kind)).reduce((s, l) => s + l.funded, 0)
  const plannedTo = (k) => Math.round((transfersMonthly * 12 * k) / 365)

  const paydays = [...new Set(incomeEvents.map((e) => e.date))].sort()
  const bounds = [asOf, ...paydays.filter((d) => d > asOf), runEnd]
  const periods = bounds.slice(0, -1).map((start, i) => {
    const stop = bounds[i + 1]
    const pays = incomeEvents.filter((e) => e.date === start)
    const due = dated.filter((e) => e.date >= start && e.date < stop)
    const from = daysBetween(asOf, start)
    const to = daysBetween(asOf, stop)
    const spread = spreadTo(to) - spreadTo(from)
    return {
      start, end: stop, days: to - from, income: pays.reduce((s, e) => s + e.amount, 0), incomeLabels: pays.map((e) => e.label),
      undatedIncome: pays.some((e) => e.undated), due, dueTotal: due.reduce((s, e) => s + e.amount, 0), spread, perDay: Math.round(spread / (to - from)),
      planned: plannedTo(to) - plannedTo(from),
    }
  })

  const req = new Array(periods.length).fill(0)
  for (let i = periods.length - 1; i >= 0; i--) {
    const next = i + 1 < periods.length ? Math.max(0, req[i + 1] - periods[i + 1].income) : 0
    periods[i].holdForNext = next
    req[i] = periods[i].dueTotal + periods[i].spread + next
  }

  const shown = periods.filter((p) => p.start < end)
  let bal = n.opening
  let backlog = 0
  let shownBacklog = 0
  let firstGapDate = null
  for (const [i, p] of periods.entries()) {
    bal += p.income
    const wanted = p.planned + backlog
    p.transfer = Math.min(wanted, Math.max(0, bal - req[i]))
    backlog = wanted - p.transfer
    p.deferred = Math.max(0, p.planned - p.transfer)
    bal -= p.transfer
    if (i < shown.length && bal - p.dueTotal - p.spread < 0 && firstGapDate === null) {
      // Walk the days to name the date the cash runs out.
      let run = bal
      for (let k = 0; k < p.days && firstGapDate === null; k++) {
        const day = addDays(p.start, k)
        const off = daysBetween(asOf, day)
        run -= p.due.filter((e) => e.date === day).reduce((s, e) => s + e.amount, 0) + (spreadTo(off + 1) - spreadTo(off))
        if (run < 0) firstGapDate = day
      }
    }
    bal -= p.dueTotal + p.spread
    p.endBalance = bal
    if (i === shown.length - 1) shownBacklog = backlog
  }

  const minBalance = shown.length ? Math.min(...shown.map((p) => p.endBalance)) : n.opening
  return {
    opening: n.opening, from: asOf, to: end, runTo: runEnd, periods: shown, minBalance, timingGap: Math.max(0, -minBalance), firstGapDate,
    transfersPlanned: shown.reduce((s, p) => s + p.planned, 0), transfersMade: shown.reduce((s, p) => s + p.transfer, 0), backlog: shownBacklog,
    undatedIncome: shown.some((p) => p.undatedIncome), dueAssumed: shown.some((p) => p.due.some((e) => e.dueAssumed)),
    payouts: n.payouts.filter((p) => p.date >= asOf && p.date < end),
  }
}
