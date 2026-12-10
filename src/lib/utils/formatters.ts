import { format, formatDistanceToNow, isToday, isYesterday, parseISO } from 'date-fns'
import type { Currency } from '@/lib/store/types'
import { THREE_DECIMAL_CURRENCIES } from '@/lib/ui/amountParse'

/**
 * Numeric formatting always uses `en-US` so digits render as 0-9 and separators as `,` / `.`
 * in every UI language. Arabic month/weekday *names* still come from the active locale —
 * see `useLocalizedFormatters` and `toLatinDigits` for date strings.
 */
function numberLocale(): string {
  return 'en-US'
}

/**
 * Replace Arabic-Indic (٠-٩) and Extended Arabic-Indic (۰-۹) digits with Western 0-9.
 * Use on date strings formatted with an Arabic locale to keep the names (e.g. "أبريل")
 * but render numbers in Latin digits.
 */
export function toLatinDigits(input: string): string {
  return input.replace(/[\u0660-\u0669\u06F0-\u06F9]/g, (d) => {
    const code = d.charCodeAt(0)
    const base = code >= 0x06f0 ? 0x06f0 : 0x0660
    return String(code - base)
  })
}

/** NaN and the infinities have no honest rendering in a money or percent label: show zero rather than "NaN" or "∞". */
const finite = (n: number): number => (Number.isFinite(n) ? n : 0)

/** Compact number ("1.2K" / "1.2 ألف"): the suffix follows the app language, digits stay Latin. A value that rounds to zero carries no sign. */
export function formatCompact(n: number, locale: 'en' | 'ar' = 'en'): string {
  const v = finite(n)
  return new Intl.NumberFormat(locale === 'ar' ? 'ar-EG-u-nu-latn' : 'en-US', { notation: 'compact', maximumFractionDigits: 1 }).format(Math.abs(v) < 0.05 ? 0 : v)
}

/**
 * Compact currency signs. Most Middle-East currencies have no dedicated
 * Unicode symbol — banks / ATMs / price tags use short Latin abbreviations
 * (Dh, SR, KD, QR, BD, JD …) which read cleanly in LTR UIs without mixing
 * in Arabic glyphs. Single-char glyphs stick to the digits ("$1,234");
 * 2-char abbreviations get a space ("Dh 1,234").
 *
 * `XAU` stays as `g` — it's weight, not currency, and gets special-cased
 * in `formatCurrency`. Stablecoins use their native Unicode where one
 * exists (₮), otherwise a close-enough sign ($ for USDC since it's USD-
 * pegged).
 */
export const CURRENCY_SYMBOLS: Record<string, string> = {
  // AED uses the Central Bank of the UAE's March-2025 dirham mark, rendered
  // via inline SVG in `CurrencyLabel` since font support is still rare.
  // The string form "Dh" below is the plain-text fallback used anywhere
  // string formatting is required (exports, toasts, notifications).
  AED: 'Dh',
  USD: '$',
  EGP: 'EGP',
  EUR: '€',
  GBP: '£',
  // Text-context fallback. In the UI we render an SVG via `CurrencyLabel`
  // (see `SarSymbol`) because the Unicode codepoint U+20C0 is supported
  // unevenly across fonts. "SR" stays for CSV/emails/toasts.
  SAR: 'SR',
  KWD: 'KD',
  QAR: 'QR',
  BHD: 'BD',
  OMR: 'RO',
  MAD: 'DH',
  TND: 'DT',
  JOD: 'JD',
  XAU: 'g',
  USDT: '₮',
  USDC: '$',
  BTC: '₿',
  ETH: 'Ξ',
}

const CRYPTO_CURRENCIES = new Set(['BTC', 'ETH'])

/** Sign goes before the symbol ("-$5.00"); a value that rounds to zero carries no sign. */
function withSign(negative: boolean, body: string): string {
  return negative ? `-${body}` : body
}

function moneyParts(rawAmount: number, currency: string, showCents: boolean | 'smart') {
  const amount = finite(rawAmount)
  const abs = Math.abs(amount)
  const fiatDigits = THREE_DECIMAL_CURRENCIES.has(currency as string) ? 3 : 2
  const crypto = CRYPTO_CURRENCIES.has(currency as string)
  const cents = showCents === 'smart' ? crypto || Math.round(abs * 10 ** fiatDigits) % 10 ** fiatDigits !== 0 : showCents
  const maxDigits = !cents ? 0 : crypto ? 8 : fiatDigits
  const minDigits = cents ? fiatDigits : 0
  const formatted = abs.toLocaleString(numberLocale(), { minimumFractionDigits: minDigits, maximumFractionDigits: maxDigits })
  const negative = amount < 0 && Math.round(abs * 10 ** maxDigits) !== 0
  return { negative, formatted }
}

/**
 * The one inline order (Light touch): number, then the currency code ("5,500 EGP"), in every language.
 * `number` is already formatted by the caller, so each surface keeps its own rounding and masking.
 */
export function withCurrency(number: string, currency: string): string {
  return currency ? `${number} ${currency}` : number
}

/** `formatCurrency` rounding and sign, written inline as "-5,500.00 EGP". Gold stays "2.5g". */
export function formatAmount(amount: number, currency: Currency | string, showCents: boolean | 'smart' = true): string {
  if (currency === 'XAU') return formatCurrency(amount, currency)
  const { negative, formatted } = moneyParts(amount, currency, showCents)
  return withCurrency(withSign(negative, formatted), currency)
}

/**
 * `showCents`: true (default) always shows the currency's decimals, false none, `'smart'` only when the amount has
 * cents ("1,250" but "1,250.50"); crypto keeps its own precision.
 */
export function formatCurrency(rawAmount: number, currency: Currency | string, showCents: boolean | 'smart' = true): string {
  const amount = finite(rawAmount)
  if (currency === 'XAU') {
    const grams = Math.abs(amount)
    return withSign(amount < 0 && grams >= 0.0005, `${formatQuantity(grams, 'gold')}g`)
  }

  const symbol = CURRENCY_SYMBOLS[currency] || currency
  const { negative, formatted } = moneyParts(amount, currency, showCents)

  // Single-char sign → stick (e.g. `$1,234`, `﷼500`, `₿0.01`).
  // Multi-char abbrev → space (e.g. `د.إ 1,234`, `EGP 500`).
  if (Array.from(symbol).length === 1) {
    return withSign(negative, `${symbol}${formatted}`)
  }
  return withSign(negative, `${symbol} ${formatted}`)
}

/**
 * Currency-attached formatter for dense hero / card surfaces. Emits `"$1,234"`
 * or `"AED 1.2M"` depending on width. Use for per-column stats where the full
 * number sometimes doesn't fit a 3-col mobile grid — pass `compact: 'auto'`
 * to let the helper decide, or `'on'` / `'off'` to force.
 */
export function formatMoneyHero(
  amount: number,
  currency: Currency | string,
  options: { compact?: 'auto' | 'on' | 'off'; fullMaxChars?: number; locale?: 'en' | 'ar' } = {},
): string {
  const { compact = 'auto', fullMaxChars = 9, locale = 'en' } = options
  if (currency === 'XAU') return formatCurrency(amount, 'XAU')
  amount = finite(amount)

  const symbol = CURRENCY_SYMBOLS[currency] || currency
  const loc = numberLocale()
  const rounded = Math.round(Math.abs(amount))
  const negative = amount < 0 && rounded !== 0

  const fullNumber = rounded.toLocaleString(loc, {
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  })
  const compactNumber = formatCompact(rounded, locale)

  const stick = Array.from(symbol).length === 1
  const join = (n: string) => withSign(negative, stick ? `${symbol}${n}` : `${symbol} ${n}`)
  const full = join(fullNumber)

  if (compact === 'off') return full
  if (compact === 'on') return join(compactNumber)
  return full.length > fullMaxChars ? join(compactNumber) : full
}

/**
 * English-only relative labels. For UI that follows the app language, use `useLocalizedFormatters` from `@/hooks/useLocalizedFormatters`.
 */
export function formatDate(dateStr: string): string {
  const date = parseISO(dateStr)
  if (isToday(date)) return 'Today'
  if (isYesterday(date)) return 'Yesterday'
  return format(date, 'd MMM yyyy')
}

export function formatDateShort(dateStr: string): string {
  return format(parseISO(dateStr), 'd MMM')
}

export function formatRelativeTime(dateStr: string): string {
  return formatDistanceToNow(parseISO(dateStr), { addSuffix: true })
}

export function formatMonth(dateStr: string): string {
  return format(parseISO(dateStr + '-01'), 'MMMM yyyy')
}

export function formatMonthShort(dateStr: string): string {
  return format(parseISO(dateStr + '-01'), 'MMM yyyy')
}

export function formatPercent(value: number): string {
  return `${Math.round(Math.max(-Number.MAX_SAFE_INTEGER, Math.min(Number.MAX_SAFE_INTEGER, finite(value))))}%`
}

/** Round to the nearest whole unit, grouped ("1,234"). No currency symbol — pair with one at the call site. */
export function formatWhole(n: number): string {
  return (Math.sign(finite(n)) * Math.round(Math.abs(finite(n))) + 0).toLocaleString(numberLocale())
}

const QUANTITY_MAX_DECIMALS: Record<string, number> = { crypto: 8, gold: 3, stock: 4, property: 2 }

/** Unit-aware holding quantity: keeps the decimals that matter ("0.0123" BTC, "2.5" g), trims trailing zeros. */
export function formatQuantity(n: number, assetType?: string): string {
  const max = (assetType && QUANTITY_MAX_DECIMALS[assetType]) || 4
  return (Math.round(finite(n) * 10 ** max) / 10 ** max + 0).toLocaleString(numberLocale(), { maximumFractionDigits: max })
}

/** Two decimals, grouped ("1,368.81"). Absolute value — callers place the sign. */
export function formatFixed2(n: number): string {
  return Math.abs(finite(n)).toLocaleString(numberLocale(), { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}

/** Whole when it is whole ("14,500"), else two decimals ("386.40"). Absolute value. */
export function formatFlex(n: number): string {
  const r = Math.round(Math.abs(finite(n)) * 100) / 100
  return Number.isInteger(r) ? formatWhole(r) : formatFixed2(r)
}

/** `formatFlex` with a true minus for negatives: "−15,219.99". */
export function formatSignedFlex(raw: number): string {
  const r = Math.round(finite(raw) * 100) / 100
  return `${r < 0 ? '\u2212' : ''}${formatFlex(r)}`
}

/** Signed with a true minus: "+21,436" / "−5,131" / "0". `digits` 0 or 2. */
export function formatSigned(raw: number, digits: 0 | 2 = 0): string {
  const n = finite(raw)
  const body = digits ? formatFixed2(n) : formatWhole(Math.abs(n))
  if (Math.abs(n) < (digits ? 0.005 : 0.5)) return digits ? formatFixed2(0) : '0'
  return `${n > 0 ? '+' : '\u2212'}${body}`
}

/** `formatSigned` that shows cents only when the value is not whole: "+21,436" / "−619.99". */
export function formatSignedAuto(raw: number): string {
  const n = finite(raw)
  return formatSigned(n, Number.isInteger(Math.round(n * 100) / 100) ? 0 : 2)
}

export function groupByDate(dateStr: string): string {
  const date = parseISO(dateStr)
  if (isToday(date)) return 'Today'
  if (isYesterday(date)) return 'Yesterday'
  return format(date, 'EEEE, d MMMM')
}

const CSV_FORMULA_TRIGGER = /^[=+\-@\t\r]/
const PLAIN_NUMBER = /^[-+]?\d+(\.\d+)?([eE][-+]?\d+)?$/

export const CSV_BOM = '\uFEFF'

/** Excel reads UTF-8 (Arabic) correctly only with a BOM. */
export function withCsvBom(csv: string): string {
  return csv.startsWith(CSV_BOM) ? csv : CSV_BOM + csv
}

/** Quotes a CSV cell. Text that a spreadsheet would run as a formula gets a leading apostrophe; real numbers stay numbers. */
export function escapeCsvField(value: unknown): string {
  const stringValue = String(value ?? '')
  const safe = typeof value !== 'number' && CSV_FORMULA_TRIGGER.test(stringValue) && !PLAIN_NUMBER.test(stringValue) ? `'${stringValue}` : stringValue
  return `"${safe.replace(/"/g, '""')}"`
}
