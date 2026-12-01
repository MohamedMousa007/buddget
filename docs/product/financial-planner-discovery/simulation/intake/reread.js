// Re-reading an edited transcript (council amendment D). Deterministic: no model, no guessing of categories. Nothing
// is written: each result is an offer the person accepts or not, and accepting goes through resolve/apply with the
// person's own edited words as the quote, so the amount-in-quote guard still holds.
import { normText, numbersIn, CAT_WORDS } from './resolve.js'
import { CATS } from '../engine/catalog.js'

const sentences = (text) => String(text ?? '').split(/(?<=[.!?؟\n])\s*/).map((x) => x.trim()).filter(Boolean)
const clean = (s) => normText(s).replace(/[.!?؟]+$/, '').trim()
/** The words of a sentence with every number (digits or words) replaced by #, to find the same place with new amounts. */
function shape(s) {
  const t = clean(s)
  return t.replace(/\d+(?:[.,]\d+)*/g, '#')
}
const amounts = (s) => numbersIn(clean(s)).filter((n) => n.unit === 'plain' || n.unit === 'months').map((n) => n.value)
const words = (s) => numbersIn(clean(s)).filter((n) => n.words).map((n) => n.text)
const shapeAll = (s) => words(s).reduce((t, w) => t.split(normText(w)).join('#'), shape(s))

/** A catalogue category whose label or listed word appears verbatim in the sentence; a suggestion only. */
function suggestion(sentence) {
  const t = ` ${clean(sentence).toLowerCase()} `
  for (const [cat, meta] of Object.entries(CATS)) if (t.includes(` ${meta.label.toLowerCase()} `) || t.includes(` ${meta.label.toLowerCase()}.`)) return cat
  for (const [cat, ws] of Object.entries(CAT_WORDS)) if (ws.some((w) => new RegExp(`(^|[^a-z؀-ۿ])${w}`, 'i').test(t))) return cat
  return null
}

/**
 * { cards[], found[], unread[] } for an edit from `oldText` to `newText`. `cards` are the saved cards ({ id, quote, data }),
 * to which the profile's pending cards are added. Card status: unchanged, amountChanged (with from and to: offer
 * "update this card from X to Y?"), quoteGone (offer keep, change or remove).
 */
export function reread({ oldText, newText, cards = [], profile = {} }) {
  const all = [...cards, ...(profile.pending ?? []).filter((p) => !cards.some((c) => c.id === p.id))].filter((c) => c && c.quote)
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
      const k = was.findIndex((x, i) => x !== is[i])
      covered.add(clean(s))
      return { id: c.id, status: 'amountChanged', quote: c.quote, newQuote: s, from: was[k] ?? null, to: is[k] ?? null, offer: 'update', options: ['update', 'keep'] }
    }
    return { id: c.id, status: 'quoteGone', quote: c.quote, options: ['keep', 'change', 'remove'] }
  })
  const found = []
  const unread = []
  for (const s of fresh) {
    if (covered.has(clean(s))) continue
    const nums = numbersIn(clean(s)).filter((n) => n.unit === 'plain')
    if (!nums.length) { unread.push({ quote: s, message: 'I could not read this part; add it with a question or by hand' }); continue }
    for (const n of nums) found.push({ quote: s, amount: n.value, cat: null, suggest: suggestion(s) })
  }
  return { cards: out, found, unread }
}
