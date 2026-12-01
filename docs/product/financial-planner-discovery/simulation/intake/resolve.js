// From "what the model heard" to confirmed profile records. The model only proposes typed candidates, each with the
// words it came from. Everything after that is plain code: checking the quote against what the user said and every
// number against the quote, matching against what the profile already holds, and writing a record only once the user
// has accepted it.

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

// ---- reading numbers the way people write them ----
const EASTERN = '٠١٢٣٤٥٦٧٨٩'
const PERSIAN = '۰۱۲۳۴۵۶۷۸۹'
/** Lower case, one space, Latin digits, Arabic separators made Latin, no tatweel. Used on the quote and the utterance. */
export function normText(s) {
  return String(s ?? '')
    .replace(/[٠-٩]/g, (d) => EASTERN.indexOf(d))
    .replace(/[۰-۹]/g, (d) => PERSIAN.indexOf(d))
    .replace(/٫/g, '.').replace(/٬/g, ',').replace(/ـ/g, '')
    .toLowerCase().replace(/\s+/g, ' ').trim()
}

const L = 'a-z\\u0600-\\u06ff'
const SCALE = [[/^\s*(k|thousands?|ألف|الف|آلاف|الاف)(?![a-z؀-ۿ])/, 1000], [/^\s*(million|millions|مليون|ملايين)(?![a-z؀-ۿ])/, 1e6]]
const MONTHS_AFTER = /^\s*(months?|mo|شهر|شهور|أشهر|اشهر)(?![a-z])/
const PERCENT_AFTER = /^\s*(%|٪|percent|في المية|في المائة)/
const KARAT_AFTER = /^\s*(karat|carat|kt|قيراط)/
const KARAT_BEFORE = /(عيار)\s*$/
const YEAR_BEFORE = new RegExp(`(^|[^${L}])(since|in|by|من|سنة|عام)\\s*$`)
const NUMBER_WORDS = /(^|[^a-z؀-ۿ])(one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|fifteen|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|hundred|thousand|million|half|quarter|dozen|واحد|اتنين|اثنين|تلاتة|ثلاثة|اربعة|أربعة|خمسة|ستة|سبعة|تمانية|ثمانية|تسعة|عشرة|عشر|عشرين|تلاتين|ثلاثين|اربعين|خمسين|مية|ميه|مائة|مئة|ميت|خمسمية|ألف|الف|آلاف|الاف|ألفين|الفين|تلت|ربع|نص|مليون)(?![a-z؀-ۿ])/

/** "7,500", "7.500", "2.5", "1,234.56": the last separator is a decimal point unless it is followed by exactly three digits. */
function readDigits(raw) {
  const seps = raw.match(/[.,]/g) ?? []
  if (seps.length === 0) return Number(raw)
  const groups = raw.split(/[.,]/)
  const last = raw.search(/[.,][^.,]*$/)
  const mixed = new Set(seps).size > 1
  const decimal = mixed || (seps.length === 1 && groups[groups.length - 1].length !== 3)
  return decimal ? Number(`${raw.slice(0, last).replace(/[.,]/g, '')}.${raw.slice(last + 1)}`) : Number(raw.replace(/[.,]/g, ''))
}

/** Every number in a normalised text, with the scale word bound to it and what kind of number it is. */
function numbersIn(text) {
  const out = []
  for (const m of text.matchAll(/\d+(?:[.,]\d+)*/g)) {
    const after = text.slice(m.index + m[0].length)
    const before = text.slice(0, m.index)
    let value = readDigits(m[0])
    for (const [re, x] of SCALE) if (re.test(after)) value *= x
    const unit = MONTHS_AFTER.test(after) ? 'months' : PERCENT_AFTER.test(after) ? 'percent' : KARAT_AFTER.test(after) || KARAT_BEFORE.test(before) ? 'karat'
      : YEAR_BEFORE.test(before) && Number.isInteger(value) && value >= 1900 && value <= 2100 ? 'year' : 'plain'
    out.push({ value, unit })
  }
  return out
}

const CURRENCY = [
  ['EGP', /(^|[^a-z؀-ۿ])(egp|pounds?|le|جنيه|جنية|جنيهات)(?![a-z؀-ۿ])/],
  ['USD', /(\$|(^|[^a-z؀-ۿ])(usd|dollars?|دولار|دولارات)(?![a-z؀-ۿ]))/],
  ['SAR', /(^|[^a-z؀-ۿ])(sar|riyals?|ريال|ريالات)(?![a-z؀-ۿ])/],
  ['EUR', /(€|(^|[^a-z؀-ۿ])(eur|euros?|يورو)(?![a-z؀-ۿ]))/],
]
const DATE_KEYS = new Set(['due', 'deadline', 'payoutDate', 'endsOn', 'expectedBy', 'anchor', 'date'])

/** The numbers a candidate carries, by field, and the numbers its dates account for. */
function fieldsOf(data) {
  const fields = []
  const dateNums = []
  const walk = (v, key) => {
    if (!v || typeof v !== 'object') return
    if (Array.isArray(v)) return v.forEach((x) => walk(x, key))
    if (typeof v.amt === 'number') fields.push({ what: 'amount', value: v.amt, cur: v.cur, units: ['plain'] })
    if (typeof v.mg === 'number') fields.push({ what: 'grams', value: v.mg / 1000, units: ['plain'] })
    if (typeof v.purity === 'number') fields.push({ what: 'purity', purity: v.purity, units: ['karat', 'plain'] })
    if (typeof v.remaining === 'number') fields.push({ what: 'remaining', value: v.remaining, units: ['months', 'plain'] })
    if (typeof v.horizonMonths === 'number') fields.push({ what: 'horizon', value: v.horizonMonths, units: ['months', 'plain'] })
    if (typeof v.apr === 'number') fields.push({ what: 'apr', value: v.apr, units: ['percent', 'plain'] })
    for (const [k, x] of Object.entries(v)) {
      if (DATE_KEYS.has(k) && typeof x === 'string') { const [y, mo, d] = x.split('-').map(Number); dateNums.push(y, mo, d) }
      else if (k === 'day' || k === 'month') dateNums.push(x)
      else if (k === 'days' && Array.isArray(x)) dateNums.push(...x)
      else walk(x, k)
    }
  }
  walk(data)
  return { fields, dateNums }
}

const cents = (x) => Math.round(x * 100)
const karatFits = (k, purity) => Math.abs((k / 24) * 1000 - purity) <= 2 || (k === 24 && purity >= 995)

/**
 * The guard. Every number the candidate carries must be readable in the quoted words, the quote must be what the user
 * said, and a currency must be said or marked as assumed. Returns check codes: red ones (quote_not_in_text,
 * amount_not_in_quote, currency_mismatch) and neutral ones (currency_assumed, needs_readback, check_which_number,
 * date_assumed).
 */
export function guard(c, { utterance, guided = false } = {}) {
  const checks = []
  if (c.quote === null || c.quote === undefined) {
    if (!guided) checks.push('quote_not_in_text')
    return checks
  }
  const quote = normText(c.quote)
  if (!guided && (utterance == null || !normText(utterance).includes(quote))) checks.push('quote_not_in_text')
  const payloads = [c.data, ...(c.options ?? []).map((o) => o.data ?? o.set?.value)]
  const { fields, dateNums } = payloads.reduce((acc, d) => { const f = fieldsOf(d); return { fields: [...acc.fields, ...f.fields], dateNums: [...acc.dateNums, ...f.dateNums] } }, { fields: [], dateNums: [] })
  if (c.assumed?.includes('date')) checks.push('date_assumed')
  if (fields.length === 0) return checks
  const nums = numbersIn(quote)
  if (nums.length === 0 && NUMBER_WORDS.test(quote)) checks.push('needs_readback')
  else {
    const used = new Set()
    const fits = (f, t) => f.units.includes(t.unit) && (f.what === 'purity' ? karatFits(t.value, f.purity) : cents(t.value) === cents(f.value))
    let missing = false
    for (const f of fields) {
      const i = nums.findIndex((t) => fits(f, t))
      if (i === -1) missing = true
      else nums.forEach((t, j) => fits(f, t) && used.add(j))
    }
    nums.forEach((t, j) => (t.unit === 'year' || dateNums.includes(t.value)) && used.add(j))
    if (missing) checks.push('amount_not_in_quote')
    if (used.size < nums.length) checks.push('check_which_number')
  }
  const said = CURRENCY.filter(([, re]) => re.test(quote)).map(([cur]) => cur)
  const curs = [...new Set(fields.filter((f) => f.cur).map((f) => f.cur))]
  if (curs.length && said.length === 0) checks.push('currency_assumed')
  else if (curs.some((x) => !said.includes(x))) checks.push('currency_mismatch')
  return checks
}

export const RED_CHECKS = new Set(['quote_not_in_text', 'amount_not_in_quote', 'currency_mismatch'])
const mainAmount = (r) => JSON.stringify(r.value ?? r.balance ?? r.target ?? r.contribution ?? r.payment ?? null)
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b)

/**
 * candidates -> proposals: create, update (with the changed fields), duplicate, set, or clarify. Changes nothing.
 * A typed or spoken fact updates a record only when its label matches; the guided path (`guided`) knows its target and
 * matches by key.
 */
export function resolve(profile, candidates, opts = {}) {
  return candidates.map((c) => {
    const checks = guard(c, opts)
    if (c.options) return { ...c, action: 'clarify', checks }
    if (c.domain === 'answered') return { ...c, action: 'answered', checks: [] }
    if (c.domain === 'set') return { ...c, action: 'set', checks }
    const key = KEY[c.domain](c.data)
    const sameKey = (profile[c.domain] ?? []).filter((e) => KEY[c.domain](e) === key)
    const labelled = (e) => (e.label || c.data.label ? norm(e.label) === norm(c.data.label) && Boolean(e.label) : mainAmount(e) === mainAmount(c.data))
    const match = opts.guided ? sameKey[0] : sameKey.find(labelled)
    if (!match) {
      // Same kind of thing, no names on either side, a different amount: it could be a correction or a second one.
      const twin = !opts.guided && sameKey.find((e) => !e.label && !c.data.label)
      if (twin) return { ...c, action: 'clarify', checks, options: [{ key: 'update', label: 'Update it', data: c.data, targetId: twin.id }, { key: 'add', label: 'Add as another', data: c.data, create: true }] }
      return { ...c, action: 'create', checks }
    }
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

// "About 40,000" is something the user said, not something they confirmed; only explicit words and taps confirm.
const statusOf = (p, meta) => (meta.source === 'question' || p.certainty === 'explicit' ? 'confirmed' : 'stated')

/**
 * Writes accepted proposals into a copy of the profile. decisions[candidateId] is 'accept', 'reject', { edit: data } or
 * { answer: optionKey }; anything else means accepted as shown, except a card with a red check or one that must be read
 * back in digits, which is written only on its own tap ('accept' or an edit). A clarify card with no answer writes nothing.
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
    const ownTap = d === 'accept' || Boolean(d?.edit) || Boolean(d?.answer)
    if (!ownTap && p.checks.some((x) => RED_CHECKS.has(x) || x === 'needs_readback')) continue
    let data = d?.edit ?? p.data
    let domain = p.domain
    let targetId = p.targetId ?? null
    let action = p.action
    const prov = { source: meta.source ?? 'typed', status: statusOf(p, meta), certainty: p.certainty ?? null, at: meta.at, quote: p.quote, utterance: meta.utterance ?? null, edited: Boolean(d?.edit) }
    if (p.action === 'clarify') {
      const opt = p.options.find((o) => o.key === d?.answer)
      if (!opt) continue
      if (opt.set) {
        setPath(next, opt.set.path, opt.set.value)
        next.provenance[opt.set.path] = { ...prov, status: 'confirmed' }
        continue
      }
      if (!opt.data) continue
      data = opt.data
      domain = opt.domain ?? p.domain
      targetId = opt.targetId ?? null
      action = targetId ? 'update' : 'create'
    }
    if (action === 'duplicate') continue
    if (action === 'answered') {
      next.answered = [...new Set([...(next.answered ?? []), p.data])]
      continue
    }
    if (action === 'set') {
      setPath(next, p.path, data)
      next.provenance[p.path] = prov
      continue
    }
    const list = (next[domain] = [...(next[domain] ?? [])])
    const at = targetId ? list.findIndex((e) => e.id === targetId) : -1
    if (at >= 0) list[at] = { ...list[at], ...data, prov }
    else list.push({ id: `${domain}.${p.id}`, ...data, prov })
  }
  return next
}

/** The same write path for a guided answer, so a typed sentence and a tapped answer end in identical records. */
export function answer(profile, questionId, facts, meta = {}) {
  const proposals = resolve(profile, facts.map((f, i) => ({ id: `${questionId}.${i}`, quote: null, ...f })), { guided: true })
  const next = apply(profile, proposals, {}, { ...meta, source: 'question' })
  next.answered = [...new Set([...(next.answered ?? []), questionId])]
  return next
}
