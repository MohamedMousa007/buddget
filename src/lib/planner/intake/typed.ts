// One reader for every number a person types: amounts, days, counts, rates. Arabic-Indic (٠-٩) and Persian (۰-۹)
// digits, the Arabic decimal separator (٫) and thousands separator (٬), Western commas and any spaces all read as
// the same number as their Western form. Returns the number, or null when the text is not a number.
import type { Loose } from '../types'
const EASTERN: Loose = '٠١٢٣٤٥٦٧٨٩'
const PERSIAN: Loose = '۰۱۲۳۴۵۶۷۸۹'

export function readNumber(raw: Loose) {
  if (typeof raw === 'number') return Number.isFinite(raw) ? raw : null
  if (typeof raw !== 'string') return null
  let s = raw.replace(/[٠-٩]/g, (d) => EASTERN.indexOf(d)).replace(/[۰-۹]/g, (d) => PERSIAN.indexOf(d))
    .replace(/٫/g, '.').replace(/٬/g, ',').replace(/[\s   ]/g, '')
  if (!/^-?[\d.,]+$/.test(s)) return null
  // Thousands commas ("1,234,567" or "1,234.56"); a single comma before one or two digits is a decimal comma ("12,5").
  // With both marks, the one written last is the decimal point and the other is a thousands mark ("1.234,56" is 1234.56).
  if (s.includes(',') && s.includes('.')) {
    const dec = s.lastIndexOf(',') > s.lastIndexOf('.') ? ',' : '.'
    s = s.split(dec === ',' ? '.' : ',').join('').replace(dec, '.')
  } else if (/^-?\d{1,3}(\.\d{3}){2,}$/.test(s)) s = s.replace(/\./g, '')
  else if (/^-?\d{1,3}(,\d{3})+$/.test(s)) s = s.replace(/,/g, '')
  else if (/^-?\d+,\d{1,2}$/.test(s)) s = s.replace(',', '.')
  if (!/^-?\d+(\.\d+)?$/.test(s)) return null
  return Number(s)
}
