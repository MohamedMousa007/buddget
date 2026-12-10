import type { Cadence, IsoDate } from './types'
// Dates are ISO strings (YYYY-MM-DD) handled in UTC, so a plan never depends on the device clock or timezone.

const T = (s: IsoDate) => {
  const [y, m, d] = s.split('-').map(Number)
  return Date.UTC(y, m - 1, d)
}
const iso = (t: number): IsoDate => new Date(t).toISOString().slice(0, 10)
const DAY = 864e5

/** A real calendar date written YYYY-MM-DD (2026-02-30 and 2026-13-45 are not). */
export const isDate = (s: unknown): s is IsoDate => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && iso(T(s)) === s

export const addDays = (s: IsoDate, n: number): IsoDate => iso(T(s) + n * DAY)
export const daysBetween = (a: IsoDate, b: IsoDate): number => Math.round((T(b) - T(a)) / DAY)
const daysIn = (y: number, m: number) => new Date(Date.UTC(y, m, 0)).getUTCDate()

export function addMonths(s: IsoDate, n: number): IsoDate {
  const [y, m, d] = s.split('-').map(Number)
  const first = new Date(Date.UTC(y, m - 1 + n, 1))
  const yy = first.getUTCFullYear()
  const mm = first.getUTCMonth() + 1
  return iso(Date.UTC(yy, mm - 1, Math.min(d, daysIn(yy, mm))))
}

/** Whole months from a to b, at least 1: a deadline this month still gets one contribution. */
export function monthsUntil(a: IsoDate, b: IsoDate): number {
  const [ay, am, ad] = a.split('-').map(Number)
  const [by, bm, bd] = b.split('-').map(Number)
  return Math.max(1, (by - ay) * 12 + (bm - am) + (bd >= ad ? 0 : -1))
}

// Exact yearly counts, not "4.33 weeks": 52 weekly and 26 biweekly payments a year.
const PER_MONTH: Record<string, number> = { weekly: 52 / 12, biweekly: 26 / 12, semimonthly: 2, monthly: 1, quarterly: 1 / 3, annual: 1 / 12 }

/** Multiplier from one occurrence to a monthly equivalent. 0 for one-off and undated cadences. */
export const monthlyFactor = (c: Cadence): number => PER_MONTH[c.type] ?? 0

const dayOk = (d: unknown): boolean => Number.isInteger(d) && (d as number) >= 1 && (d as number) <= 31

/** Why a cadence cannot be scheduled, or null. `allowed` lists the cadence types this kind of record may use. */
export function cadenceError(c: Cadence | null | undefined, allowed: string[]): string | null {
  if (!c || typeof c !== 'object') return 'no schedule given'
  if (!allowed.includes(c.type)) return `a "${c.type}" schedule is not supported here`
  if ((c.type === 'weekly' || c.type === 'biweekly' || c.type === 'quarterly') && !isDate(c.anchor)) return `a ${c.type} schedule needs a valid start date`
  if (c.type === 'monthly' && c.day !== undefined && !dayOk(c.day)) return 'the day of the month is not between 1 and 31'
  if (c.type === 'monthly' && c.next !== undefined && !isDate(c.next)) return 'the next pay date is not a valid date'
  if (c.type === 'monthly' && c.window !== undefined && !(Array.isArray(c.window) && c.window.length === 2 && c.window.every(dayOk) && c.window[0] <= c.window[1])) return 'a pay window needs a first and a last day of the month'
  if (c.type === 'semimonthly' && !(Array.isArray(c.days) && c.days.length > 0 && c.days.every(dayOk))) return 'a twice-monthly schedule needs its two days'
  if (c.type === 'annual' && !(Number.isInteger(c.month) && c.month! >= 1 && c.month! <= 12)) return 'a yearly schedule needs its month'
  if (c.type === 'annual' && c.day !== undefined && !dayOk(c.day)) return 'the day of the month is not between 1 and 31'
  if (c.type === 'annual' && c.next !== undefined && !isDate(c.next)) return 'the next due date is not a valid date'
  if (c.type === 'once' && !isDate(c.date)) return 'a one-off needs a valid date'
  return null
}

/** Occurrence dates d with from <= d < to. */
export function occurrences(c: Cadence, from: IsoDate, to: IsoDate): IsoDate[] {
  const out: IsoDate[] = []
  const push = (d: IsoDate | undefined) => d !== undefined && d >= from && d < to && out.push(d)
  const step = (anchor: IsoDate, days: number) => {
    let d = anchor
    while (d > from) d = addDays(d, -days)
    while (d < from) d = addDays(d, days)
    for (; d < to; d = addDays(d, days)) out.push(d)
  }
  const eachMonth = (fn: (y: number, m: number) => void) => {
    for (let d = `${from.slice(0, 8)}01`; d < to; d = addMonths(d, 1)) fn(Number(d.slice(0, 4)), Number(d.slice(5, 7)))
  }
  const md = (y: number, m: number, day: number) => iso(Date.UTC(y, m - 1, Math.min(day, daysIn(y, m))))
  if (c.type === 'weekly') step(c.anchor!, 7)
  else if (c.type === 'biweekly') step(c.anchor!, 14)
  // A pay that falls in a window (the 10th to the 20th) is placed on the last day of it: the latest it can arrive.
  // A monthly pay whose next date the app snapped to a working day (document 24): that month's date is the snapped one.
  // QA1-6: nothing is paid before the next pay date the app gave: a computed date in an earlier month is not a pay day.
  else if (c.type === 'monthly') eachMonth((y: number, m: number) => { const key = `${y}-${String(m).padStart(2, '0')}`; if (!c.next || key >= c.next.slice(0, 7)) push(c.next && c.next.slice(0, 7) === key ? c.next : md(y, m, c.day ?? c.window?.[1] ?? 1)) })
  else if (c.type === 'semimonthly') eachMonth((y: number, m: number) => c.days!.forEach((day: number) => push(md(y, m, day))))
  else if (c.type === 'quarterly') for (let d = c.anchor!, i = 0; d < to && i < 400; d = addMonths(c.anchor!, 3 * ++i)) push(d)
  else if (c.type === 'annual') eachMonth((y: number, m: number) => { const d = md(y, m, c.day ?? 1); if (m === c.month && (!c.next || d >= c.next)) push(d) })
  else if (c.type === 'once') push(c.date)
  return out.sort()
}
