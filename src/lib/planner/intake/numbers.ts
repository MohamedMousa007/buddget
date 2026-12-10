// Egyptian colloquial number words, read the way people say amounts: units, teens, tens, hundreds, duals (ألفين,
// متين), compounds joined by و, fractions (نص, ربع, تلت, "إلا ربع") and scale words (ألف, آلاف, مليون). Pure; the
// guard uses it so a spoken amount is read back to the user instead of being rejected.
import type { Loose } from '../types'

/** Arabic letters folded so spelling variants meet: hamza forms, taa marbuta, alef maqsura, tatweel, diacritics. */
export const fold = (s: Loose) => String(s ?? '')
  .replace(/[ً-ْـ]/g, '')
  .replace(/[أإآٱ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي')

const W = (words: Loose, value: Loose, kind: Loose) => words.split(' ').map((w: Loose) => [fold(w), { value, kind }])
// kind: unit (1-19 and tens), hundred, thousand (a scale of 1,000), million, frac.
const LEXICON: Map<string, Loose> = new Map([
  ...W('واحد واحده', 1, 'unit'),
  ...W('اتنين اثنين اتنان اثنان', 2, 'unit'),
  ...W('تلاته ثلاثه تلات ثلاث', 3, 'unit'),
  ...W('اربعه اربع', 4, 'unit'),
  ...W('خمسه خمس', 5, 'unit'),
  ...W('سته ست', 6, 'unit'),
  ...W('سبعه سبع', 7, 'unit'),
  ...W('تمانيه ثمانيه تماني ثماني تمن ثمان', 8, 'unit'),
  ...W('تسعه تسع', 9, 'unit'),
  ...W('عشره عشر', 10, 'unit'),
  ...W('حداشر احداشر', 11, 'unit'),
  ...W('اتناشر اثناشر', 12, 'unit'),
  ...W('تلتاشر ثلاثتاشر تلاتاشر', 13, 'unit'),
  ...W('اربعتاشر اربعطاشر', 14, 'unit'),
  ...W('خمستاشر خمسطاشر', 15, 'unit'),
  ...W('ستاشر سطاشر', 16, 'unit'),
  ...W('سبعتاشر سبعطاشر', 17, 'unit'),
  ...W('تمنتاشر تمنطاشر', 18, 'unit'),
  ...W('تسعتاشر تسعطاشر', 19, 'unit'),
  ...W('عشرين عشرون', 20, 'unit'),
  ...W('تلاتين ثلاثين', 30, 'unit'),
  ...W('اربعين', 40, 'unit'),
  ...W('خمسين', 50, 'unit'),
  ...W('ستين', 60, 'unit'),
  ...W('سبعين', 70, 'unit'),
  ...W('تمانين ثمانين', 80, 'unit'),
  ...W('تسعين', 90, 'unit'),
  ...W('ميه مية ميت مائه مئه', 100, 'hundred'),
  ...W('متين ميتين مئتين مائتين', 200, 'hundred'),
  ...W('تلتميه تلتمية تلتميت تلاتميه تلاتمية ثلاثمائه ثلثمائه', 300, 'hundred'),
  ...W('ربعميه ربعمية ربعميت اربعميه اربعمية اربعميت اربعمائه', 400, 'hundred'),
  ...W('خمسميه خمسمية خمسميت خمسمائه', 500, 'hundred'),
  ...W('ستميه ستمية ستميت ستمائه', 600, 'hundred'),
  ...W('سبعميه سبعمية سبعميت سبعمائه', 700, 'hundred'),
  ...W('تمنميه تمنمية تمنميت ثمانمائه', 800, 'hundred'),
  ...W('تسعميه تسعمية تسعميت تسعمائه', 900, 'hundred'),
  ...W('الف', 1000, 'thousand'),
  ...W('الاف تلاف تالاف', 1000, 'thousands'),
  ...W('الفين الفان', 2000, 'dual_thousand'),
  ...W('مليون', 1e6, 'million'),
  ...W('ملايين', 1e6, 'millions'),
  ...W('مليونين', 2e6, 'dual_million'),
  ...W('نص نصف', 0.5, 'frac'),
  ...W('ربع', 0.25, 'frac'),
  ...W('تلت ثلث', 1 / 3, 'frac'),
])
// Words that are also everyday nouns (تمن = price, ست = lady, ربع/نص/تلت = a part of something): counted only when a
// scale word or a counted noun follows, or when they join a number already being read.
const AMBIGUOUS = new Set(['تمن', 'ثمان', 'ست', 'نص', 'نصف', 'ربع', 'تلت', 'ثلث', 'سبع', 'تسع', 'عشر'].map(fold))
const COUNTED = new Set(['شهر', 'شهور', 'اشهر', 'سنه', 'سنين', 'سنوات', 'ايام', 'يوم', 'جرام', 'جنيه', 'جنية', 'جنيهات', 'دولار', 'ريال', 'درهم', 'اسابيع', 'اسبوع', 'قسط', 'اقساط'].map(fold))
const MONTH_WORDS = new Set(['شهر', 'شهور', 'اشهر'].map(fold))
const EXCEPT = fold('الا')

/** Splits text into word tokens with their position, peeling a leading و (and) or ب/ل (by, for) off a number word. */
function tokens(text: Loose) {
  const out: Loose = []
  for (const m of String(text).matchAll(/[؀-ۿ]+/g)) {
    const raw = fold(m[0])
    let word = raw
    let joined = false
    if (!LEXICON.has(word) && /^[وبل]/.test(word) && LEXICON.has(word.slice(1))) { joined = word[0] === 'و'; word = word.slice(1) }
    if (!LEXICON.has(word) && /^ال/.test(word) && LEXICON.has(word.slice(2))) word = word.slice(2)
    out.push({ word, joined, start: m.index, end: m.index + m[0].length, raw })
  }
  return out
}

/**
 * Every number said in words, as { value, unit, start, end, text }. unit is 'months' when a month word follows,
 * else 'plain'. "ألف وخمسميت" is 1,500; "تلات تلاف" 3,000; "نص مليون" 500,000; "ألفين إلا ربع" 1,750.
 */
export function wordNumbersIn(text: Loose) {
  const toks = tokens(text)
  const found: Loose = []
  let i = 0
  while (i < toks.length) {
    const t = toks[i]
    const lex = LEXICON.get(t.word)
    const next = toks[i + 1]
    const nextLex = next && LEXICON.get(next.word)
    const scaleNext = nextLex && ['thousand', 'thousands', 'million', 'millions', 'hundred'].includes(nextLex.kind)
    if (!lex || (AMBIGUOUS.has(t.word) && !scaleNext && !(next && COUNTED.has(next.word)))) { i++; continue }
    let total = 0
    let current = 0
    let lastScale = 1
    let j = i
    let end = t.end
    for (; j < toks.length; j++) {
      const k = toks[j]
      const x = LEXICON.get(k.word)
      if (j > i && k.word === EXCEPT && toks[j + 1] && LEXICON.get(toks[j + 1].word)?.kind === 'frac') {
        const f = LEXICON.get(toks[j + 1].word).value
        total = total + current - f * lastScale
        current = 0
        end = toks[j + 1].end
        j++
        continue
      }
      if (!x) break
      if (j > i && !k.joined && (x.kind === 'unit' || x.kind === 'hundred' || x.kind === 'dual_thousand') && current + total > 0) {
        // A new number starts unless it is joined by و ("ألف وخمسميت") or is a scale for what came before.
        break
      }
      end = k.end
      if (x.kind === 'unit' || x.kind === 'hundred') current += x.value
      else if (x.kind === 'frac') {
        if (j > i && k.joined && lastScale > 1) { total += x.value * lastScale; continue }
        current += x.value
      } else if (x.kind === 'thousand' || x.kind === 'thousands') {
        total += (current || 1) * 1000
        current = 0
        lastScale = 1000
      } else if (x.kind === 'dual_thousand') {
        total += (current || 1) * 2000
        current = 0
        lastScale = 1000
      } else if (x.kind === 'million' || x.kind === 'millions') {
        total = (total + (current || 1)) * 1e6
        current = 0
        lastScale = 1e6
      } else if (x.kind === 'dual_million') {
        total += (current || 1) * 2e6
        current = 0
        lastScale = 1e6
      }
    }
    const value = Math.round((total + current) * 100) / 100
    const after = toks[j]
    found.push({ value, unit: after && MONTH_WORDS.has(after.word) ? 'months' : 'plain', start: t.start, end, text: String(text).slice(t.start, end) })
    i = Math.max(j, i + 1)
  }
  return found
}

/** The single number a phrase says in words, or null. */
export function parseArabicNumber(text: Loose) {
  const all = wordNumbersIn(text)
  return all.length === 1 ? all[0].value : null
}
