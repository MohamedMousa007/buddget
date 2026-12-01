import { addDays, daysBetween, occurrences } from './schedule.js'

const TRANSFER_KINDS = new Set(['reserve', 'debt_extra', 'debt_flex', 'goal', 'sinking', 'longterm'])

/**
 * The dated ledger. A month can balance in total and still run dry before payday; this model walks the actual pay
 * dates and due dates. Each period starts at a pay date. A backward pass works out how much cash must be on hand
 * after each pay to cover what is due before the next one; a forward pass then moves money to savings, goals and extra
 * debt payments only out of cash that is not needed for that, and defers the rest to a later pay date.
 */
export function cashflow(n, alloc, policy) {
  const asOf = n.asOf
  const end = addDays(asOf, policy.horizonDays)
  const line = (id) => alloc.lines.find((l) => l.id === id)
  const ratio = (l) => (l && l.want > 0 ? l.funded / l.want : 0)

  const incomeEvents = []
  for (const i of n.incomes) {
    if (i.typical <= 0) continue
    const scale = i.basis / i.typical
    const cadence = i.undated ? { type: 'monthly', day: 1 } : i.cadence
    for (const date of occurrences(cadence, asOf, end)) incomeEvents.push({ date, amount: Math.round(i.perOcc * scale), label: i.label, undated: i.undated })
  }

  const dated = []
  const addDated = (cadence, perOcc, r, label, endsOn) => {
    if (r <= 0) return
    for (const date of occurrences(cadence, asOf, end)) if (!endsOn || date <= endsOn) dated.push({ date, amount: Math.round(perOcc * r), label })
  }
  for (const l of n.lines) if (l.dated) addDated(l.cadence, l.perOcc, ratio(line(l.id)), l.label)
  for (const c of n.commitments) addDated(c.cadence, c.perOcc, ratio(line(c.id)), c.label, c.endsOn)
  for (const d of n.debts) if (d.scheduled) addDated(d.cadence, d.perOcc, ratio(line(`${d.id}#min`)), `${d.label} payment`)
  dated.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0))

  // Undated everyday spending is spread evenly; cumulative rounding keeps the daily pieces adding up exactly.
  const spreadMonthly = n.lines.filter((l) => !l.dated).reduce((s, l) => s + line(l.id).funded, 0)
  const spreadTo = (k) => Math.round((spreadMonthly * 12 * k) / 365)
  const transfersMonthly = alloc.lines.filter((l) => TRANSFER_KINDS.has(l.kind)).reduce((s, l) => s + l.funded, 0)

  const paydays = [...new Set(incomeEvents.map((e) => e.date))].sort()
  const bounds = [asOf, ...paydays.filter((d) => d > asOf), end]
  const periods = bounds.slice(0, -1).map((start, i) => {
    const stop = bounds[i + 1]
    const pays = incomeEvents.filter((e) => e.date === start)
    const due = dated.filter((e) => e.date >= start && e.date < stop)
    const spread = spreadTo(daysBetween(asOf, stop)) - spreadTo(daysBetween(asOf, start))
    const income = pays.reduce((s, e) => s + e.amount, 0)
    return {
      start, end: stop, days: daysBetween(start, stop), income, incomeLabels: pays.map((e) => e.label), due,
      dueTotal: due.reduce((s, e) => s + e.amount, 0), spread, perDay: Math.round(spread / daysBetween(start, stop)),
      planned: n.incomeBasis > 0 ? Math.round((transfersMonthly * income) / n.incomeBasis) : 0,
    }
  })

  const req = new Array(periods.length).fill(0)
  for (let i = periods.length - 1; i >= 0; i--) {
    const next = i + 1 < periods.length ? Math.max(0, req[i + 1] - periods[i + 1].income) : 0
    periods[i].holdForNext = next
    req[i] = periods[i].dueTotal + periods[i].spread + next
  }

  let bal = n.opening
  let backlog = 0
  let firstGapDate = null
  for (const [i, p] of periods.entries()) {
    bal += p.income
    const wanted = p.planned + backlog
    p.transfer = Math.min(wanted, Math.max(0, bal - req[i]))
    backlog = wanted - p.transfer
    p.deferred = Math.max(0, p.planned - p.transfer)
    bal -= p.transfer
    if (bal - p.dueTotal - p.spread < 0 && firstGapDate === null) {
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
  }

  const minBalance = Math.min(...periods.map((p) => p.endBalance))
  return {
    opening: n.opening, from: asOf, to: end, periods, minBalance, timingGap: Math.max(0, -minBalance), firstGapDate,
    transfersPlanned: periods.reduce((s, p) => s + p.planned, 0), transfersMade: periods.reduce((s, p) => s + p.transfer, 0), backlog,
    payouts: n.payouts.filter((p) => p.date >= asOf && p.date < end),
  }
}
