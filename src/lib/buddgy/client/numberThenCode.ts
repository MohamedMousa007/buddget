import { CURRENCY_SYMBOLS } from '@/lib/utils/formatters'

const CODES = Object.keys(CURRENCY_SYMBOLS).join('|')
const NUMBER = '[-−]?\\d(?:[\\d,]*\\d)?(?:\\.\\d+)?[KMBkm]?'
// Models put direction marks and narrow spaces between the code and the figure in Arabic.
const GAP = '[ \\u00a0\\u202f\\u200e\\u200f\\u061c]+'

// Only a plain, complete amount is swapped; anything doubtful (a percentage, a range, a date, a rate pair, "1.5 million")
// is left as written. The code must not already belong to a figure before it ("100 USD 2 times").
const CODE_FIRST = new RegExp(
  `(?<![\\d/][ \\u00a0]?)([-−]?)\\b(${CODES})${GAP}(${NUMBER})(?![\\p{L}\\p{N}%]|[.,\\-–/]\\d|[ \\u00a0](?:\\d|thousand|million|billion|ألف|آلاف|مليون|مليار))`,
  'gu',
)
const NUMBER_FIRST = new RegExp(`(?<![\\u2066\\d.,])(?<![\\d][-–/ \\u00a0])${NUMBER} (?:${CODES})\\b(?!/)`, 'gu')

/**
 * "EGP 2,400" → "2,400 EGP" for display. The model is told the order but does not always keep it. In an Arabic reply the
 * pair is also held left-to-right: without that, a correct "2,400 EGP" is drawn as "EGP 2,400" by right-to-left text.
 */
export function numberThenCode(text: string): string {
  const swapped = text.replace(CODE_FIRST, '$1$3 $2')
  return /\p{Script=Arabic}/u.test(swapped) ? swapped.replace(NUMBER_FIRST, '⁦$&⁩') : swapped
}
