// A stable key beside every user-facing string the engine writes, so a later pass can translate without changing the
// plan. The engine takes no locale: English is produced once, and { key, template, params } lets any language render
// the same sentence. The template is the English with its variable parts (names, quoted words, dates, amounts,
// percentages) replaced by {pa}, {pb}, ...; the key is the prefix plus a hash of the template, so one key always
// means one English template.
import type { Loose } from './types'
import { hash } from './money'

// Placeholder names use letters only, so a later number pattern never matches inside one.
const letters = (i: Loose) => { let s = ''; do { s = String.fromCharCode(97 + (i % 26)) + s; i = Math.floor(i / 26) - 1 } while (i >= 0); return s }
const esc = (s: Loose) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/** { key, template, params, text } for an English string. `names` are words from the person's own records. */
export function keyed(prefix: Loose, text: Loose, names: Loose = []) {
  const params: Loose = {}
  let template = String(text ?? '')
  let i = 0
  const take = (re: Loose) => {
    template = template.replace(re, (m) => { const k = `p${letters(i++)}`; params[k] = m; return `{${k}}` })
  }
  take(/"[^"]*"/g)
  for (const n of [...new Set(names.filter((x: Loose) => typeof x === 'string' && x.trim().length > 1))].sort((a: Loose, b: Loose) => b.length - a.length)) {
    take(new RegExp(`(?<![\\w{])${esc(n)}(?![\\w}])`, 'g'))
  }
  take(/\b\d{4}-\d{2}-\d{2}\b/g)
  take(/\b[A-Z]{3} \d[\d,]*(\.\d+)?\b/g)
  take(/\d[\d,]*(\.\d+)?%?/g)
  return { key: `${prefix}.${hash(template)}`, template, params, text: String(text ?? '') }
}

/** The English (or any language's) sentence from a template and its params. */
export const render = (template: Loose, params: Loose) => template.replace(/\{(p[a-z]+)\}/g, (m: Loose, k: Loose) => (k in params ? params[k] : m))

/** Words from the person's own records that may appear inside a sentence. */
export function namesOf(profile: Loose) : Loose {
  const out = []
  for (const xs of Object.values<Loose>(profile ?? {})) if (Array.isArray(xs)) for (const r of xs) if (r && typeof r === 'object') out.push(r.label, r.creditor)
  return out
}
