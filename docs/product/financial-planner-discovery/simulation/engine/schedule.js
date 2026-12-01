// Dates are ISO strings (YYYY-MM-DD) handled in UTC, so a plan never depends on the device clock or timezone.

const T = (s) => {
  const [y, m, d] = s.split('-').map(Number)
  return Date.UTC(y, m - 1, d)
}
const iso = (t) => new Date(t).toISOString().slice(0, 10)
const DAY = 864e5

export const addDays = (s, n) => iso(T(s) + n * DAY)
export const daysBetween = (a, b) => Math.round((T(b) - T(a)) / DAY)
const daysIn = (y, m) => new Date(Date.UTC(y, m, 0)).getUTCDate()

export function addMonths(s, n) {
  const [y, m, d] = s.split('-').map(Number)
  const first = new Date(Date.UTC(y, m - 1 + n, 1))
  const yy = first.getUTCFullYear()
  const mm = first.getUTCMonth() + 1
  return iso(Date.UTC(yy, mm - 1, Math.min(d, daysIn(yy, mm))))
}

/** Whole months from a to b, at least 1: a deadline this month still gets one contribution. */
export function monthsUntil(a, b) {
  const [ay, am, ad] = a.split('-').map(Number)
  const [by, bm, bd] = b.split('-').map(Number)
  return Math.max(1, (by - ay) * 12 + (bm - am) + (bd >= ad ? 0 : -1))
}

// Exact yearly counts, not "4.33 weeks": 52 weekly and 26 biweekly payments a year.
const PER_MONTH = { weekly: 52 / 12, biweekly: 26 / 12, semimonthly: 2, monthly: 1, quarterly: 1 / 3, annual: 1 / 12 }

/** Multiplier from one occurrence to a monthly equivalent. 0 for one-off and undated cadences. */
export const monthlyFactor = (c) => PER_MONTH[c.type] ?? 0

/** Occurrence dates d with from <= d < to. */
export function occurrences(c, from, to) {
  const out = []
  const push = (d) => d >= from && d < to && out.push(d)
  const step = (anchor, days) => {
    let d = anchor
    while (d > from) d = addDays(d, -days)
    while (d < from) d = addDays(d, days)
    for (; d < to; d = addDays(d, days)) out.push(d)
  }
  const eachMonth = (fn) => {
    for (let d = `${from.slice(0, 8)}01`; d < to; d = addMonths(d, 1)) fn(Number(d.slice(0, 4)), Number(d.slice(5, 7)))
  }
  const md = (y, m, day) => iso(Date.UTC(y, m - 1, Math.min(day, daysIn(y, m))))
  if (c.type === 'weekly') step(c.anchor, 7)
  else if (c.type === 'biweekly') step(c.anchor, 14)
  else if (c.type === 'monthly') eachMonth((y, m) => push(md(y, m, c.day ?? 1)))
  else if (c.type === 'semimonthly') eachMonth((y, m) => c.days.forEach((day) => push(md(y, m, day))))
  else if (c.type === 'quarterly') for (let d = c.anchor, i = 0; d < to && i < 400; d = addMonths(c.anchor, 3 * ++i)) push(d)
  else if (c.type === 'annual') eachMonth((y, m) => m === c.month && push(md(y, m, c.day ?? 1)))
  else if (c.type === 'once') push(c.date)
  return out.sort()
}
