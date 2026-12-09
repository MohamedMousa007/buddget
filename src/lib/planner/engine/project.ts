import type { Loose } from '../types'
import { allocate } from './allocate'
import { addDays, addMonths, monthsUntil, occurrences } from '../schedule'

/**
 * The roll-forward. The monthly waterfall is exact for one month; dates need the months after it. Each month the
 * allocation is run again on the state that month leaves behind: goals fill and stop asking, known costs are paid on
 * their date and restart at their after-catch-up pace, debts amortise and end, circles end, the reserve grows, and
 * every pace is spread over the months that are left, not over a fresh full horizon. No solver: the same waterfall,
 * month after month. Dates are the first day of the month after the one that completes the item.
 */
export function project(n: Loose, policy: Loose, snap: Loose, scenario: Loose, prefs: Loose, months: Loose = policy.projectionMonths) {
  let s = {
    ...n,
    goals: n.goals.map((g: Loose) => ({ ...g })),
    irregular: n.irregular.map((x: Loose) => ({ ...x, held: 0, cycleAmount: x.fromCash, first: true })),
    debts: n.debts.map((d: Loose) => ({ ...d, bal: d.flat ? d.flat.total : d.balance })),
    commitments: n.commitments.map((c: Loose) => ({ ...c })),
    reserve: { ...n.reserve },
  }
  const goalDate: Loose = {}
  const debtDate: Loose = {}
  const debtInterest: Loose = {}
  const knownAtDue: Loose = {}
  const freed = []
  let starterDate = n.reserve.now >= n.reserve.starterTarget ? n.asOf : null
  let fullDate = n.reserve.now >= n.reserve.fullTarget ? n.asOf : null
  const fundedIn = (a: Loose, id: Loose) => a.lines.find((l: Loose) => l.id === id)?.funded ?? 0
  const first = []

  for (let k = 0; k < months; k++) {
    const date = addMonths(n.asOf, k)
    const next = addMonths(n.asOf, k + 1)
    const r = s.reserve
    const view = {
      ...s,
      asOf: date,
      costlyMonthsLeft: Math.max(1, policy.costlyDebtMonths - k),
      goals: s.goals.filter((g: Loose) => !g.past && (g.remaining === null || g.remaining > 0)).map((g: Loose) => {
        if (!g.deadline || g.remaining === null) return g
        const late = g.deadline <= date
        const m = late ? 1 : monthsUntil(date, g.deadline)
        return { ...g, deadline: late ? date : g.deadline, months: m, past: false, pace: Math.ceil(g.remaining / m) }
      }),
      irregular: s.irregular.filter((x: Loose) => !x.past).map((x: Loose) => {
        const m = monthsUntil(date, x.due)
        const left = Math.max(0, x.cycleAmount - x.held)
        const pace = Math.ceil(left / m)
        const steady = x.paceAfter !== null ? Math.min(pace, x.paceAfter) : Math.ceil(left / Math.max(m, policy.oneOffSpreadMonths))
        return { ...x, months: m, fromCash: left, pace, steady, catchUp: pace - steady }
      }),
      debts: s.debts.filter((d: Loose) => d.balanceUnknown || d.bal > 0).map((d: Loose) => {
        if (d.balanceUnknown) return d
        if (d.once) {
          const m = d.once.date > date ? monthsUntil(date, d.once.date) : 1
          const steady = Math.ceil(d.bal / Math.max(m, policy.oneOffSpreadMonths))
          return { ...d, balance: d.bal, minMonthly: steady, catchUp: Math.ceil(d.bal / m) - steady, once: { ...d.once, past: false } }
        }
        // QA1-1: the last payment must cover the month's interest too, or a few piastres are left and two months are added.
        const owedNow = d.bal + (d.flat || d.kind === 'installment' ? 0 : Math.round(d.bal * d.r))
        const minMonthly = d.expected ? Math.ceil(d.bal / Math.max(1, d.expectMonths - k)) : Math.min(d.minMonthly, owedNow)
        // A flat-rate loan's state is its contractual total; the principal share of it weights a shortage.
        return { ...d, balance: d.flat ? Math.round((d.balance * d.bal) / d.flat.total) : d.bal, minMonthly }
      }),
      commitments: s.commitments.filter((c: Loose) => !c.endsOn || c.endsOn >= date),
      reserve: {
        ...r,
        starterPace: Math.ceil(Math.max(0, r.starterTarget - r.now) / Math.max(1, policy.starterFundMonths - k)),
        fullPace: Math.ceil(Math.max(0, r.fullTarget - Math.max(r.now, r.starterTarget)) / Math.max(1, r.horizon - k)),
      },
    }
    const a = allocate(view, policy, snap, scenario, prefs)
    if (k === 0) first.push(a)

    // Goals fill.
    for (const g of view.goals) {
      const own = s.goals.find((x: Loose) => x.id === g.id)
      if (own.remaining === null) continue
      own.remaining = Math.max(0, own.remaining - fundedIn(a, g.id))
      if (own.remaining === 0 && !goalDate[g.id]) goalDate[g.id] = next
    }
    // Known costs: set-asides build up; the bill is paid in the month it falls due, then the next cycle starts.
    for (const x of s.irregular) {
      if (x.past) continue
      x.held += fundedIn(a, x.id)
      if (x.due >= next) continue
      if (x.first) knownAtDue[x.id] = { due: x.due, short: Math.max(0, x.cycleAmount - x.held) }
      x.held = Math.max(0, x.held - x.cycleAmount)
      x.first = false
      const after = x.cadence.type === 'once' ? null : occurrences(x.cadence, addDays(x.due, 1), addMonths(x.due, 13))[0]
      if (after) { x.due = after; x.cycleAmount = x.amount } else x.past = true
    }
    // Debts amortise; a cleared debt frees its payment.
    for (const d of s.debts) {
      if (d.balanceUnknown || (d.bal <= 0 && !d.cardSpend)) continue
      const paid = fundedIn(a, `${d.id}#min`) + fundedIn(a, `${d.id}#extra`) + fundedIn(a, `${d.id}#flex`)
      const interest = d.flat || d.kind === 'installment' ? 0 : Math.round(d.bal * d.r)
      // D40: what goes on a card that carries a balance is added to it each month.
      d.bal = Math.max(0, d.bal + interest - paid + (d.cardSpend ?? 0))
      debtInterest[d.id] = (debtInterest[d.id] ?? 0) + interest
      if (d.bal === 0 && !debtDate[d.id]) {
        debtDate[d.id] = next
        if (d.scheduled && d.minMonthly > 0) freed.push({ id: d.id, date: next, label: `${d.label} ends`, amount: fundedIn(first[0], `${d.id}#min`) || d.minMonthly })
      }
    }
    // Circles end; once the payout is collected the contribution is owed to the members.
    for (const c of s.commitments) {
      if (c.endsOn && c.endsOn < next && c.endsOn >= date) freed.push({ id: c.id, date: c.endsOn, label: `${c.label} ends`, amount: c.monthly })
      const p = n.payouts.find((x: Loose) => x.id === `${c.id}.payout`)
      if (p && p.date < next) c.collected = true
    }
    // The reserve grows; a certificate counts from the month it matures (B8).
    r.now += fundedIn(a, 'reserve.starter') + fundedIn(a, 'reserve.full')
    for (const x of n.locked) if (x.maturesOn && x.maturesOn >= date && x.maturesOn < next) r.now += x.atMaturity
    if (!starterDate && r.now >= r.starterTarget) starterDate = next
    if (!fullDate && r.now >= r.fullTarget) fullDate = next
    s = { ...s, reserve: r }
  }

  const sort = (a: Loose, b: Loose) => (a.date < b.date ? -1 : a.date > b.date ? 1 : a.id < b.id ? -1 : a.id > b.id ? 1 : 0)
  return {
    months, until: addMonths(n.asOf, months),
    goals: n.goals.map((g: Loose) => ({ id: g.id, date: g.remaining === 0 ? n.asOf : goalDate[g.id] ?? null })),
    // `interest` is what this roll-forward charged up to the date (QA1-1b): the date and the interest of one debt come from one run.
    debts: n.debts.map((d: Loose) => ({ id: d.id, date: debtDate[d.id] ?? null, interest: debtInterest[d.id] ?? 0 })),
    known: n.irregular.map((x: Loose) => ({ id: x.id, ...(knownAtDue[x.id] ?? { due: x.due, short: null }) })),
    reserve: { starterDate, fullDate },
    freed: freed.sort(sort),
  }
}
