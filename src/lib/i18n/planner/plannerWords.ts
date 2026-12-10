// The Budget Builder's words with the figure and date formats a screen needs (flag planner_v3). No React: tests use it directly.
import { fmtInline } from '@/lib/planner/money'
import { createPlannerCopy, type PlannerCopy, type PlannerLocale } from './plannerCopy'

export type PlannerWords = PlannerCopy & {
  /** A figure inside right-to-left text keeps its own direction. */
  ltr: (x: string | number) => string
  money: (minor: number, cur: string) => string
  /** A calendar day ("3 Dec") and with its year, from an ISO date; read as written, never shifted by a time zone. */
  day: (iso: string) => string
  dayY: (iso: string) => string
  /** A share as a percent with at most one decimal, from a fraction (0.153 is "15.3%"). */
  pct: (x: number) => string
  /** "1 month", "3 months"; Arabic keeps one word after the figure. */
  plural: (n: number, one: string, many?: string) => string
  /** An ordinal day of the month. */
  ord: (n: number) => string
}

const utc = (iso: string) => {
  const [y, m, d] = iso.slice(0, 10).split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, d))
}

export function makePlannerWords(locale: PlannerLocale): PlannerWords {
  const copy = createPlannerCopy(locale)
  const ltr = (x: string | number) => (copy.locale === 'ar' ? `⁦${x}⁩` : String(x))
  const dayFmt = new Intl.DateTimeFormat(copy.locale === 'ar' ? 'ar-u-nu-latn' : 'en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' })
  const day = (iso: string) => dayFmt.format(utc(iso))
  return {
    ...copy,
    ltr,
    money: (minor, cur) => ltr(fmtInline(minor, cur)),
    day,
    dayY: (iso) => `${day(iso)} ${iso.slice(0, 4)}`,
    pct: (x) => ltr(`${Math.round(x * 1000) / 10}%`),
    plural: (n, one, many = `${one}s`) => (copy.locale === 'ar' ? `${ltr(n)}\u00A0${one}` : `${n} ${n === 1 ? one : many}`),
    ord: (n) => (copy.locale === 'ar' ? String(n) : `${n}${n % 10 === 1 && n !== 11 ? 'st' : n % 10 === 2 && n !== 12 ? 'nd' : n % 10 === 3 && n !== 13 ? 'rd' : 'th'}`),
  }
}
