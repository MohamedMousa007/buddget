// The market snapshot cut on the device (document 26, section 3.4): the rates and gold price the app already holds, the
// bundled held rates as the fallback, and the country pack. Pure: the caller passes the date and what the app holds.
// The cut is small on purpose (only the currencies the plan can convert), because a plan stores it whole so it can be
// rebuilt on the same market later, and its id is a function of its content, so two different markets never share an id.
import { tryConvertCurrency } from '@/lib/utils/currency'
import type { FxRate, Loose, Snapshot } from '../types'
import { POLICY } from '../policy'
import { hash } from '../money'
import { COUNTRIES } from './countries'
import HELD from './heldRates.json'

const HELD_FX: Record<string, Loose> = HELD.HELD_FX
/** The held rates are quoted in this currency; it has no row of its own. */
const HELD_BASE = 'EGP'
const DAY = 864e5
const ageDays = (from: string, now: string) => (Date.parse(now) - Date.parse(from)) / DAY

/** What the app holds (`FinanceStore`, `useAssetPricesStore`) and the day, as the caller read them. */
export interface AppMarket {
  /** The plan currency: the user's base currency. */
  base: string
  /** Where the person lives (`profiles.country`). */
  country: string | null
  /** Today, `YYYY-MM-DD` (no clock is read here). */
  now: string
  /** The app's pair table (`USD_EGP`); read only when `ratesFetchedOn` is set, otherwise it holds defaults. */
  rates: Record<string, number> | null
  /** Day the app last fetched live rates; null = never, so the table is not a reading. */
  ratesFetchedOn: string | null
  /** The 24 karat price per gram in `base`, and when it was fetched; null = no price. */
  goldPerGram24k: number | null
  goldFetchedOn: string | null
  /** Every code the plan may convert (records, income, accounts) besides the base. */
  currencies: readonly string[]
}

/** The rate of one unit of `cur` in `base` held in the bundle; null when the bundle holds no row for either. */
function heldRate(cur: string, base: string): Loose | null {
  const a = cur === HELD_BASE ? { perUnit: 1, asOf: HELD.HELD_FX.USD?.asOf, src: 'base' } : HELD_FX[cur]
  const b = base === HELD_BASE ? { perUnit: 1 } : HELD_FX[base]
  if (!a || !b || !(b.perUnit > 0)) return null
  // Buy and sell are the bank's two sides of one currency in the held base; they carry over only when nothing is rebased.
  const sided = base === HELD_BASE ? { buy: a.buy ?? null, sell: a.sell ?? null } : {}
  return { perUnit: a.perUnit / b.perUnit, asOf: a.asOf, src: a.src, repeats: 1, held: true, ...sided }
}

/**
 * One rate. The app's own is used when it is a fresh reading (fetched within the feed's maximum age) that has not
 * jumped beyond the feed band from the held one; otherwise the held rate stands, and says why. Null = no rate at all.
 */
export function fxFor(cur: string, i: Pick<AppMarket, 'base' | 'now' | 'rates' | 'ratesFetchedOn'>): FxRate | null {
  const held = heldRate(cur, i.base)
  const app = i.rates && i.ratesFetchedOn ? tryConvertCurrency(1, cur, i.base, i.rates) : null
  if (app === null || !(app > 0)) return held
  const reasons: string[] = []
  if (ageDays(i.ratesFetchedOn as string, i.now) > POLICY.maxAgeDays.fx) reasons.push('the app rate is older than the maximum age')
  if (held && Math.abs(app - held.perUnit) / held.perUnit > POLICY.feed.jumpBand.fx) reasons.push('the app rate moved beyond the band from the held rate')
  if (reasons.length) return held ? { ...held, stale: { reasons } } : null
  return { perUnit: Math.round(app * 1e6) / 1e6, asOf: i.ratesFetchedOn as string, src: 'app rates', repeats: 1 }
}

const approved = (x: Loose) => (x && x.status === 'approved' && x.value != null ? x : null)

/** The snapshot for one person today. Immutable once cut: the id changes whenever any value does. */
export function cutPlannerSnapshot(i: AppMarket): Snapshot {
  const fx: Record<string, FxRate> = {}
  for (const cur of [...new Set(i.currencies)].sort()) {
    if (cur === i.base) continue
    const r = fxFor(cur, i)
    if (r) fx[cur] = r
  }
  const pack: Loose = i.country ? COUNTRIES[i.country as keyof typeof COUNTRIES] ?? null : null
  const packValue = (k: string) => approved(pack?.[k])
  // Gold: the app's live price when it is fresh, else the pack's dated one when it is in the plan currency.
  const goldFresh = i.goldPerGram24k != null && i.goldPerGram24k > 0 && i.goldFetchedOn != null && ageDays(i.goldFetchedOn, i.now) <= POLICY.maxAgeDays.gold
  const packGold = packValue('gold21k')
  const packGoldOk = packGold && packValue('currency')?.value === i.base
  const gold = goldFresh
    ? { perGram24k: i.goldPerGram24k, asOf: i.goldFetchedOn, src: 'app price table', local21k: { price: Math.round(((i.goldPerGram24k as number) * 875) / 999 * 100) / 100, buy: null, sell: null, asOf: i.goldFetchedOn, src: 'app price table' } }
    : packGoldOk
      ? { perGram24k: packValue('gold24k')?.value ?? null, asOf: packGold.date, src: packGold.source, local21k: { price: packGold.value, buy: null, sell: null, asOf: packGold.date, src: packGold.source, indicative: true } }
      : null
  const infl = packValue('inflation')
  const term = packValue('termRate')
  const liquid = packValue('liquidRate')
  const body = {
    asOf: i.now,
    base: i.base,
    country: i.country,
    fx,
    gold,
    liquidRate: liquid ? { apr: liquid.value, asOf: liquid.date, src: liquid.source } : null,
    safeReturn: term ? { apr: term.value, asOf: term.date, src: term.source } : null,
    inflation: infl ? { ...infl.value, latest: infl.value.base, asOf: infl.date, src: infl.source } : null,
  }
  return { id: `${i.country ?? 'XX'}-${i.now}-${hash(body)}`, ...body } as Snapshot
}

/** Every currency code the profile mentions as an amount's currency (`cur`), plus the plan currency. */
export function currenciesIn(profile: Loose): string[] {
  const found = new Set<string>([profile.planCur])
  const walk = (v: unknown) => {
    if (Array.isArray(v)) v.forEach(walk)
    else if (v && typeof v === 'object') {
      for (const [k, x] of Object.entries(v)) {
        if ((k === 'cur' || k === 'currency') && typeof x === 'string' && /^[A-Z]{3}$/.test(x)) found.add(x)
        else walk(x)
      }
    }
  }
  walk(profile)
  return [...found].filter(Boolean).sort()
}
