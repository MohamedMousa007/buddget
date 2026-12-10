import { CURRENCY_SYMBOLS } from '@/lib/utils/formatters'

// Only a plain, complete amount is swapped; anything doubtful (a percentage, a range, a date, a rate pair, "1.5 million")
// is left as written. The code must not already belong to a figure before it ("100 USD 2 times").
const CODE_FIRST = new RegExp(
  `(?<![\\d/][ \\u00a0]?)([-−]?)\\b(${Object.keys(CURRENCY_SYMBOLS).join('|')})[ \\u00a0]+([-−]?\\d(?:[\\d,]*\\d)?(?:\\.\\d+)?[KMBkm]?)` +
    `(?![\\p{L}\\p{N}%]|[.,\\-–/]\\d|[ \\u00a0](?:\\d|thousand|million|billion|ألف|آلاف|مليون|مليار))`,
  'gu',
)

/** "EGP 2,400" → "2,400 EGP". The model is told the order but does not always keep it, so the reply is normalised on screen. */
export const numberThenCode = (text: string): string => text.replace(CODE_FIRST, '$1$3 $2')
