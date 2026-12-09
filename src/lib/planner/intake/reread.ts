// Re-reading an edited transcript (council amendment D). Deterministic: no model, no guessing of categories. Nothing
// is written: each result is an offer the person accepts or not, and accepting goes through resolve/apply with the
// person's own edited words as the quote, so the amount-in-quote guard still holds.
import { normText, numbersIn, CAT_WORDS } from './resolve'
import { CATS } from '../catalog'
import type { Loose } from '../types'

const sentences = (text: Loose) => String(text ?? '').split(/(?<=[.!?؟\n])\s*/).map((x) => x.trim()).filter(Boolean)
const clean = (s: Loose) => normText(s).replace(/[.!?؟]+$/, '').trim()
/** The words of a sentence with every number (digits or words) replaced by #, to find the same place with new amounts. */
function shape(s: Loose) {
  const t = clean(s)
  return t.replace(/\d+(?:[.,]\d+)*/g, '#')
}
const amounts = (s: Loose) => numbersIn(clean(s)).filter((n: Loose) => n.unit === 'plain' || n.unit === 'months').map((n: Loose) => n.value)
const words = (s: Loose) => numbersIn(clean(s)).filter((n: Loose) => n.words).map((n: Loose) => n.text)
const shapeAll = (s: Loose) => words(s).reduce((t: Loose, w: Loose) => t.split(normText(w)).join('#'), shape(s))

/** A catalogue category whose label or listed word appears verbatim in the sentence; a suggestion only. */
function suggestion(sentence: Loose) {
  const t = ` ${clean(sentence).toLowerCase().replace(/[,;:،؛]/g, ' ')} `
  for (const [cat, meta] of Object.entries<Loose>(CATS)) if (t.includes(` ${meta.label.toLowerCase()} `) || t.includes(` ${meta.label.toLowerCase()}.`)) return cat
  for (const [cat, ws] of Object.entries<Loose>(CAT_WORDS)) if (ws.some((w: Loose) => new RegExp(`(^|[^a-z؀-ۿ])${w}`, 'i').test(t))) return cat
  return null
}

const SEPARATOR = /\s*(?:(?<![\d٠-٩۰-۹]),|,(?![\d٠-٩۰-۹])|[;،؛]|\band\b|\bplus\b|\s+و\s+|\s+و(?=\p{L}))\s*/giu
const NUMBER_WORD = /^(?:one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|hundred|thousand|million)\b/i
const CURRENCY_WORD = /\b(?:egp|le|l\.e|pounds?|usd|sar|eur|dollars?|riyals?|k)\b|جنيه|ريال|دولار/giu
/**
 * QA2-1: one sentence can hold several amounts ("rent 4000, electricity 500 and I owe my brother 2000"). Each amount is
 * read with its own words only (a clause of the sentence, as the person wrote it), so its quote and the part of life
 * suggested for it never come from a neighbouring amount. An amount alone in its clause ("rent, 4000") takes the words
 * before it. A sentence with one amount, or none that splits, is one clause, as before.
 */
export function clausesOf(sentence: Loose) {
  const text = String(sentence)
  const cuts: Loose = []
  let at = 0
  for (const m of text.matchAll(SEPARATOR)) {
    // "four thousand and five hundred" is one amount: do not cut inside it.
    if (/and|plus/i.test(m[0]) && NUMBER_WORD.test(text.slice(m.index + m[0].length)) && /(?:hundred|thousand|million|\d)\s*$/i.test(text.slice(0, m.index))) continue
    // A joined "و" ("وكهرباء") starts a new item only before a part of life; "وقود" (fuel) is one word.
    if (/^\s+و(?=\p{L})/u.test(m[0]) && !suggestion(text.slice(m.index + m[0].length).split(/\s/)[0])) continue
    cuts.push([at, m.index])
    at = m.index + m[0].length
  }
  cuts.push([at, text.length])
  const out: Loose = []
  let pending = null
  for (const [a, b] of cuts) {
    const seg = text.slice(a, b).trim()
    if (!seg) continue
    const start = a + text.slice(a, b).indexOf(seg)
    const nums = numbersIn(clean(seg)).filter((n: Loose) => n.unit === 'plain')
    if (!nums.length) { if (/\p{L}/u.test(seg) && pending === null) pending = start; continue }
    const alone = !/\p{L}/u.test(clean(seg).replace(CURRENCY_WORD, '').replace(/\d[\d.,]*/g, '')) && !nums.some((n: Loose) => n.words)
    out.push({ quote: alone && pending !== null ? text.slice(pending, start + seg.length).trim() : seg, nums })
    pending = null
  }
  return out
}

/**
 * { cards[], found[], unread[] } for an edit from `oldText` to `newText`. `cards` are the saved cards ({ id, quote, data }),
 * to which the profile's pending cards are added. Card status: unchanged, amountChanged (with from and to: offer
 * "update this card from X to Y?"), quoteGone (offer keep, change or remove).
 */
export function reread({ oldText, newText, cards = [], profile = {} }: Loose) {
  const all = [...cards, ...(profile.pending ?? []).filter((p: Loose) => !cards.some((c: Loose) => c.id === p.id))].filter((c) => c && c.quote)
  const now = clean(newText)
  const before = new Set(sentences(oldText).map(clean))
  const fresh = sentences(newText).filter((s) => !before.has(clean(s)))
  const covered = new Set()
  const out = all.map((c) => {
    const q = clean(c.quote)
    if (now.includes(q)) return { id: c.id, status: 'unchanged', quote: c.quote }
    const qs = shapeAll(c.quote)
    for (const s of sentences(newText)) {
      const ss = shapeAll(s)
      const at = ss.indexOf(qs)
      if (at < 0) continue
      const offset = (ss.slice(0, at).match(/#/g) ?? []).length
      const was = amounts(c.quote)
      const is = amounts(s).slice(offset, offset + was.length)
      const k = was.findIndex((x: Loose, i: Loose) => x !== is[i])
      covered.add(clean(s))
      return { id: c.id, status: 'amountChanged', quote: c.quote, newQuote: s, from: was[k] ?? null, to: is[k] ?? null, offer: 'update', options: ['update', 'keep'] }
    }
    return { id: c.id, status: 'quoteGone', quote: c.quote, options: ['keep', 'change', 'remove'] }
  })
  const found: Loose = []
  const unread: Loose = []
  for (const s of fresh) {
    if (covered.has(clean(s))) continue
    const nums = numbersIn(clean(s)).filter((n: Loose) => n.unit === 'plain')
    if (!nums.length) { unread.push({ quote: s, message: 'I could not read this part; add it with a question or by hand' }); continue }
    for (const c of clausesOf(s)) for (const n of c.nums) found.push({ quote: c.quote, amount: n.value, cat: null, suggest: suggestion(c.quote) })
  }
  return { cards: out, found, unread }
}
