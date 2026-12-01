// Countries and currencies the page offers. Names come from the browser's own Intl tables (no network, no model);
// which currencies can plan comes from the held exchange rates, which countries have local prices from the packs.
import { SNAPSHOT } from './data/snapshot.js'
import { COUNTRIES } from './data/countries.js'

import { isArabic } from './copy.js'
const names = (lang, type) => { try { return new Intl.DisplayNames([lang], { type }) } catch { return null } }
const CUR = { en: names('en', 'currency'), ar: names('ar', 'currency') }
const REG = { en: names('en', 'region'), ar: names('ar', 'region') }
const curNamesNow = () => CUR[isArabic() ? 'ar' : 'en']
const regionNamesNow = () => REG[isArabic() ? 'ar' : 'en']

/** "Kuwaiti Dinar (KWD)", or the code alone when no name is known. */
export function curName(code) {
  let n = null
  try { n = curNamesNow()?.of(code) ?? null } catch { n = null }
  return n && n !== code ? `${n} (${code})` : code
}

/** Every currency a plan can be in: the snapshot's base plus every held rate, by name. */
export const PLAN_CURRENCIES = [...new Set([SNAPSHOT.base, ...Object.keys(SNAPSHOT.fx)])].sort((a, b) => curName(a).localeCompare(curName(b)))
export const canPlanIn = (code) => PLAN_CURRENCIES.includes(code)

/** Every currency an amount may be in: the held ones, then the rest of ISO 4217 (money in those is left out, said so). */
const ALL_ISO = (() => { try { return Intl.supportedValuesOf('currency') } catch { return [] } })()
export const OTHER_CURRENCIES = ALL_ISO.filter((c) => !canPlanIn(c)).sort((a, b) => curName(a).localeCompare(curName(b)))

/** Country name for a two-letter code. */
export function countryName(code) {
  if (COUNTRIES[code]?.name && !isArabic()) return COUNTRIES[code].name
  try { const n = regionNamesNow()?.of(code); return n && n !== code ? n : code } catch { return code }
}

/** Every country the browser can name, by name. Codes that name a region rather than a country are left out. */
const NOT_COUNTRY = new Set(['EU', 'EZ', 'UN', 'ZZ', 'QO', 'XA', 'XB', 'AA', 'QM', 'QN', 'QP', 'QQ', 'QR', 'QS', 'QT', 'QU', 'QV', 'QW', 'QX', 'QY', 'QZ', 'XC', 'XD', 'XE', 'XF', 'XG', 'XH', 'XI', 'XJ', 'XL', 'XM', 'XN', 'XO', 'XP', 'XQ', 'XR', 'XS', 'XT', 'XU', 'XV', 'XW', 'XX', 'XY', 'XZ'])
export const ALL_COUNTRIES = (() => {
  const out = []
  for (let a = 65; a < 91; a++) for (let b = 65; b < 91; b++) {
    const c = String.fromCharCode(a, b)
    if (NOT_COUNTRY.has(c)) continue
    const n = countryName(c)
    if (n !== c) out.push([c, n])
  }
  return out.sort((x, y) => x[1].localeCompare(y[1]))
})()

/** The currency a country usually uses, from its pack, else from a short table of common ones; a suggestion only. */
const USUAL = { EG: 'EGP', SA: 'SAR', AE: 'AED', KW: 'KWD', QA: 'QAR', BH: 'BHD', OM: 'OMR', JO: 'JOD', US: 'USD', GB: 'GBP', DE: 'EUR', FR: 'EUR', IT: 'EUR', ES: 'EUR', NL: 'EUR', TR: 'TRY', MA: 'MAD', TN: 'TND', LB: 'LBP', IQ: 'IQD', CA: 'CAD', AU: 'AUD', IN: 'INR', PK: 'PKR' }
export const usualCurrency = (code) => COUNTRIES[code]?.currency?.value ?? USUAL[code] ?? null

/** What the plan may use where the person lives: 'held' (approved local prices), 'proposed', or 'none'. */
export function packOf(code) {
  const c = COUNTRIES[code]
  if (!c) return 'none'
  return c.inflation?.status === 'approved' && c.inflation?.value ? 'held' : 'proposed'
}
export const packDate = (code) => COUNTRIES[code]?.inflation?.date ?? null

/** Banks and wallets for the provider picker, as plain names (no logos: the page is on a public link). Egypt only. */
export const EG_BANKS = ['National Bank of Egypt', 'Banque Misr', 'CIB', 'QNB Alahli', 'Banque du Caire', 'Alex Bank', 'HSBC Egypt', 'Arab African International Bank']
export const WALLETS = ['Vodafone Cash', 'InstaPay', 'Orange Cash', 'Etisalat Cash', 'Fawry']
