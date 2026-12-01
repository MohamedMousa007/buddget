// From "what the model heard" to confirmed profile records. The model only proposes typed candidates, each with the
// words it came from. Everything after that is plain code: checking the amounts against the quote, matching against
// what the profile already holds, and writing a record only once the user has accepted it.

const norm = (s) => String(s ?? '').trim().toLowerCase().replace(/\s+/g, ' ')

const KEY = {
  incomes: (e) => norm(e.label),
  accounts: (e) => norm(e.label),
  cards: (e) => norm(e.label),
  spend: (e) => (e.cat === 'subscriptions.item' ? `sub:${norm(e.label)}` : e.cat),
  irregular: (e) => `${e.cat}:${norm(e.label)}`,
  debts: (e) => `${norm(e.creditor)}:${e.kind}`,
  goals: (e) => norm(e.label),
  gameya: (e) => norm(e.label),
  longterm: (e) => norm(e.label),
}

const ARABIC_DIGITS = '٠١٢٣٤٥٦٧٨٩'
const digits = (s) => s.replace(/[٠-٩]/g, (d) => ARABIC_DIGITS.indexOf(d)).replace(/[,٬]/g, '')

/** Every amount in the candidate must be readable in the quoted words; otherwise the card asks the user to check it. */
function amountsInQuote(data, quote) {
  const text = digits(quote ?? '').toLowerCase()
  const nums = (text.match(/\d+(\.\d+)?/g) ?? []).map(Number)
  const thousands = /k\b|thousand|ألف|الف|آلاف/.test(text)
  const amounts = []
  const walk = (v) => {
    if (!v || typeof v !== 'object') return
    if (typeof v.amt === 'number') amounts.push(v.amt)
    if (typeof v.mg === 'number') amounts.push(v.mg / 1000)
    Object.values(v).forEach(walk)
  }
  walk(data)
  return amounts.every((a) => nums.includes(a) || (thousands && nums.includes(a / 1000)))
}

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b)

/** candidates -> proposals: create, update (with the changed fields), duplicate, set, or clarify. Changes nothing. */
export function resolve(profile, candidates) {
  return candidates.map((c) => {
    const checks = []
    if (c.domain !== 'set' && c.domain !== 'answered' && !c.options && c.quote !== null && !amountsInQuote(c.data, c.quote)) checks.push('amount_not_in_quote')
    if (c.assumed?.includes('currency')) checks.push('currency_assumed')
    if (c.options) return { ...c, action: 'clarify', checks }
    if (c.domain === 'answered') return { ...c, action: 'answered', checks: [] }
    if (c.domain === 'set') return { ...c, action: 'set', checks }
    const key = KEY[c.domain](c.data)
    const match = (profile[c.domain] ?? []).find((e) => KEY[c.domain](e) === key)
    if (!match) return { ...c, action: 'create', checks }
    const changes = Object.keys(c.data).filter((k) => !same(c.data[k], match[k]))
    return { ...c, action: changes.length ? 'update' : 'duplicate', targetId: match.id, changes, checks }
  })
}

function setPath(obj, path, value) {
  const keys = path.split('.')
  const last = keys.pop()
  let o = obj
  for (const k of keys) o = o[k] = { ...(o[k] ?? {}) }
  o[last] = value && typeof value === 'object' && !Array.isArray(value) ? { ...(o[last] ?? {}), ...value } : value
}

/**
 * Writes accepted proposals into a copy of the profile. decisions[candidateId] is 'reject', { edit: data } or
 * { answer: optionKey }; anything else means accepted as shown. A clarify card with no answer writes nothing.
 */
export function apply(profile, proposals, decisions = {}, meta = {}) {
  const next = structuredClone(profile)
  next.rejected = [...(next.rejected ?? [])]
  next.provenance = { ...(next.provenance ?? {}) }
  for (const p of proposals) {
    const d = decisions[p.id]
    if (d === 'reject') {
      next.rejected.push({ id: p.id, quote: p.quote, at: meta.at })
      continue
    }
    let data = d?.edit ?? p.data
    let domain = p.domain
    if (p.action === 'clarify') {
      const opt = p.options.find((o) => o.key === d?.answer)
      if (!opt) continue
      if (opt.set) {
        setPath(next, opt.set.path, opt.set.value)
        next.provenance[opt.set.path] = { source: meta.source ?? 'typed', status: 'confirmed', at: meta.at, quote: p.quote }
        continue
      }
      if (!opt.data) continue
      data = opt.data
      domain = opt.domain ?? p.domain
    }
    if (p.action === 'duplicate') continue
    if (p.action === 'answered') {
      next.answered = [...new Set([...(next.answered ?? []), p.data])]
      continue
    }
    const prov = { source: meta.source ?? 'typed', status: 'confirmed', at: meta.at, quote: p.quote, utterance: meta.utterance ?? null, edited: Boolean(d?.edit) }
    if (p.action === 'set') {
      setPath(next, p.path, data)
      next.provenance[p.path] = prov
      continue
    }
    const list = (next[domain] = [...(next[domain] ?? [])])
    const key = KEY[domain](data)
    const at = list.findIndex((e) => KEY[domain](e) === key)
    if (at >= 0) list[at] = { ...list[at], ...data, prov }
    else list.push({ id: `${domain}.${p.id}`, ...data, prov })
  }
  return next
}

/** The same write path for a guided answer, so a typed sentence and a tapped answer end in identical records. */
export function answer(profile, questionId, facts, meta = {}) {
  const proposals = resolve(profile, facts.map((f, i) => ({ id: `${questionId}.${i}`, quote: null, ...f })))
  const next = apply(profile, proposals, {}, { ...meta, source: 'question' })
  next.answered = [...new Set([...(next.answered ?? []), questionId])]
  return next
}
