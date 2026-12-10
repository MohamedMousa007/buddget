import { canonicalAmount, currencyDecimals, toLatin } from '@/lib/ui/amountParse'

export type AmountSanitizeMode = 'decimal' | 'integer' | 'pin'

const MAX_DIGITS = 12
const PIN_LENGTH = 4

/** Normalises typed/pasted text into a canonical amount string (latin digits, one '.'). */
export function sanitizeAmount(raw: string, mode: AmountSanitizeMode = 'decimal', currency?: string): string {
  return sanitizeFrom(raw, raw, mode, currency)
}

/** `typed`: the text as it was in the field, which decides whether its leading zeros go. */
function sanitizeFrom(raw: string, typed: string, mode: AmountSanitizeMode, currency?: string): string {
  const out = mode === 'decimal' ? canonicalAmount(raw, currencyDecimals(currency)) : toLatin(raw).replace(/\D/g, '').slice(0, mode === 'pin' ? PIN_LENGTH : MAX_DIGITS)
  return mode === 'pin' ? out : noLeadingZeros(out, typed)
}

/**
 * "003000" is 3000 (iOS round 9: a value typed over a "0" showed as "0,003,000"); one zero stays before "." or alone.
 * Only when the text itself starts with a zero: ",000" left by deleting the "1" of "1,000" keeps its zeros for the next digit.
 */
const noLeadingZeros = (s: string, raw: string): string => (/^\s*[0٠۰]/.test(raw) ? s.replace(/^0+(?=\d)/, '') : s)

/** A stored amount as the text an amount field starts from: whole stays whole ("245"), else the currency's decimals ("85.50"). */
export function amountInputText(n: number, currency?: string): string {
  if (!Number.isFinite(n)) return ''
  if (Number.isInteger(n)) return String(n)
  const digits = currencyDecimals(currency)
  // Crypto keeps only the digits it has ("0.0012", not "0.00120000").
  return digits > 3 ? String(Number(n.toFixed(digits))) : n.toFixed(digits)
}

/** Canonical amount text ("2000.5") with its integer part grouped for display ("2,000.5"); a trailing "." or "0.50" stays as typed. */
export function groupAmountText(canonical: string): string {
  if (!canonical) return ''
  const [int, dec] = canonical.split('.')
  const grouped = (int || '0').replace(/\B(?=(\d{3})+(?!\d))/g, ',')
  return dec !== undefined ? `${grouped}.${dec}` : grouped
}

/**
 * {@link sanitizeAmount} for a field that shows its value grouped: the commas it displays are thousands marks, so they
 * are dropped before the text is read ("2,0005" is 20005, not 2.0005). Only "." (or the Arabic "٫") is a decimal mark.
 */
export function sanitizeGroupedAmount(raw: string, mode: AmountSanitizeMode = 'decimal', currency?: string): string {
  return sanitizeFrom(toLatin(raw).replace(/,/g, ''), raw, mode, currency)
}

/** How many characters of a typed amount count toward the caret (digits in any script and the decimal mark, not commas). */
export function amountCharsBefore(raw: string, caret: number): number {
  return (raw.slice(0, caret).match(/[0-9٠-٩۰-۹.٫]/g) ?? []).length
}

/** The caret index in grouped `shown` text that sits after `count` digits or decimal marks. */
export function caretInGrouped(shown: string, count: number): number {
  if (count <= 0) return 0
  let seen = 0
  for (let i = 0; i < shown.length; i++) {
    if (shown[i] !== ',') seen++
    if (seen === count) return i + 1
  }
  return shown.length
}
