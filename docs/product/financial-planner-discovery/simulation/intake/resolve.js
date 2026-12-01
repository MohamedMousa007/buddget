// From "what the model heard" to confirmed profile records. The model only proposes typed candidates, each with the
// words it came from. Everything after that is plain code: checking the quote against what the user said and every
// number against the quote, matching against what the profile already holds, and writing a record only once the user
// has accepted it. One thing is recorded once: anything already held that could be the same thing gets a
// "same as this one?" card before a second record is written, on the typed, spoken and guided paths alike.
import { POLICY } from '../engine/policy.js'
import { hash } from '../engine/money.js'
import { wordNumbersIn, fold } from './numbers.js'
import { QUESTION_CADENCE } from '../engine/questions.js'
export { answer, answerChecked, answerFromFields } from './answers.js'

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

/** Every number in a normalised text, written in digits or said in words, with its scale and kind. */
export function numbersIn(text) {
  const out = []
  for (const m of text.matchAll(/\d+(?:[.,]\d+)*/g)) {
    const after = text.slice(m.index + m[0].length)
    const before = text.slice(0, m.index)
    let value = readDigits(m[0])
    for (const [re, x] of SCALE) if (re.test(after)) value *= x
    const unit = MONTHS_AFTER.test(after) ? 'months' : PERCENT_AFTER.test(after) ? 'percent' : KARAT_AFTER.test(after) || KARAT_BEFORE.test(before) ? 'karat'
      : YEAR_BEFORE.test(before) && Number.isInteger(value) && value >= 1900 && value <= 2100 ? 'year' : 'plain'
    out.push({ value, unit, words: false })
  }
  for (const w of wordNumbersIn(text)) out.push({ value: w.value, unit: w.unit, words: true, text: w.text })
  return out
}

// ---- what schedule the words say ----
const SCHEDULE_WORDS = [
  ['weekly', /(\ba week\b|\bper week\b|\bweekly\b|\bevery week\b|\beach week\b|\bevery (thursday|friday|saturday|sunday|monday|tuesday|wednesday)\b|في الاسبوع|كل اسبوع|اسبوعيا|بالاسبوع)/],
  ['biweekly', /(\bevery two weeks\b|\bevery other week\b|\bfortnight|كل اسبوعين)/],
  ['semimonthly', /(\btwice a month\b|مرتين في الشهر|على الشهر مرتين|\bon the \d+(st|nd|rd|th) and\b)/],
  ['monthly', /(\ba month\b|\bper month\b|\bmonthly\b|\bevery month\b|\beach month\b|\bin a (normal|good|slow|bad|typical) month\b|\b(normal|good|slow|bad|typical|best|worst) month\b|في الشهر|كل شهر|شهريا|بالشهر|اول كل شهر|اول الشهر|اخر الشهر|(احسن|اوحش|اقل|اكتر|اكثر) شهر|\bon the \d+(st|nd|rd|th)\b|\bthe \d+(st|nd|rd|th) of (every|each) month\b)/],
  ['quarterly', /(\ba quarter\b|\bquarterly\b|\bevery three months\b|كل تلات شهور|كل ثلاثة اشهر)/],
  ['annual', /(\bin (january|february|march|april|may|june|july|august|september|october|november|december)\b|في (يناير|فبراير|مارس|ابريل|مايو|يونيو|يوليو|اغسطس|سبتمبر|اكتوبر|نوفمبر|ديسمبر)|\ba year\b|\bper year\b|\byearly\b|\bannual(ly)?\b|\bevery year\b|\beach year\b|في السنه|كل سنه|سنويا|بالسنه)/],
  ['daily', /(\ba day\b|\bdaily\b|\bper day\b|باليوميه|كل يوم|في اليوم|يوميا)/],
]
/** Schedule words in a quote, as engine cadence types. Arabic is folded first so hamza and taa marbuta variants meet. */
export function scheduleWordsIn(quote) {
  const t = fold(normText(quote))
  return SCHEDULE_WORDS.filter(([, re]) => re.test(t)).map(([type]) => type)
}
// What each heard word allows as a stored cadence. An irregular income is "a typical month", so month words agree.
const AGREES = { weekly: ['weekly'], biweekly: ['biweekly'], semimonthly: ['semimonthly', 'monthly'], monthly: ['monthly', 'semimonthly', 'irregular'], quarterly: ['quarterly'], annual: ['annual'], daily: ['irregular'] }
const SCHEDULED_DOMAINS = new Set(['spend', 'incomes'])
const SCHEDULED = SCHEDULED_DOMAINS

const CURRENCY = [
  ['EGP', /(^|[^a-z؀-ۿ])(egp|pounds?|le|جنيه|جنية|جنيهات)(?![a-z؀-ۿ])/],
  ['USD', /(\$|(^|[^a-z؀-ۿ])(usd|dollars?|دولار|دولارات)(?![a-z؀-ۿ]))/],
  ['SAR', /(^|[^a-z؀-ۿ])(sar|riyals?|ريال|ريالات)(?![a-z؀-ۿ])/],
  ['EUR', /(€|(^|[^a-z؀-ۿ])(eur|euros?|يورو)(?![a-z؀-ۿ]))/],
  ['AED', /(^|[^a-z؀-ۿ])(aed|dirhams?|درهم|دراهم)(?![a-z؀-ۿ])/],
]
const DATE_KEYS = new Set(['due', 'deadline', 'payoutDate', 'endsOn', 'expectedBy', 'anchor', 'date', 'maturesOn'])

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
      else if ((k === 'days' || k === 'window') && Array.isArray(x)) dateNums.push(...x)
      else walk(x, k)
    }
  }
  walk(data)
  return { fields, dateNums }
}

const cents = (x) => Math.round(x * 100)
const karatFits = (k, purity) => Math.abs((k / 24) * 1000 - purity) <= 2 || (k === 24 && purity >= 995)

/**
 * The guard. Every number the candidate carries must be readable in the quoted words, digits or spoken numerals; the
 * quote must be what the user said; a currency must be said or marked as assumed; a schedule must be said and agree
 * with the words. Returns check codes: red ones (quote_not_in_text, amount_not_in_quote, currency_mismatch) and
 * neutral ones (currency_assumed, needs_readback, check_which_number, date_assumed, schedule_not_said,
 * schedule_mismatch). A spoken amount that matches is read back to the user, never rejected.
 */
export function guard(c, { utterance, guided = false } = {}) {
  const checks = []
  if (c.quote === null || c.quote === undefined) {
    if (!guided) checks.push('quote_not_in_text')
    return checks
  }
  const quote = normText(c.quote)
  if (!guided && (utterance == null || !normText(utterance).includes(quote))) checks.push('quote_not_in_text')
  if (c.assumed?.includes('date')) checks.push('date_assumed')
  const heard = scheduleWordsIn(c.quote)
  const cadence = c.data?.cadence
  if (cadence && heard.length && !heard.some((w) => AGREES[w].includes(cadence.type))) checks.push('schedule_mismatch')
  else if (SCHEDULED_DOMAINS.has(c.domain) && cadence && heard.length === 0) checks.push('schedule_not_said')
  else if (SCHEDULED_DOMAINS.has(c.domain) && !cadence && heard.length && !c.targetKnown) checks.push('schedule_heard')
  const payloads = [c.data, ...(c.options ?? []).map((o) => o.data ?? o.set?.value)]
  const { fields, dateNums } = payloads.reduce((acc, d) => { const f = fieldsOf(d); return { fields: [...acc.fields, ...f.fields], dateNums: [...acc.dateNums, ...f.dateNums] } }, { fields: [], dateNums: [] })
  if (fields.length === 0) return checks
  const nums = numbersIn(quote)
  const used = new Set()
  const fits = (f, t) => f.units.includes(t.unit) && (f.what === 'purity' ? karatFits(t.value, f.purity) : cents(t.value) === cents(f.value))
  let missing = false
  let spoken = false
  // "Half of it" (نصها, half of it), a quarter, a third: an amount derived from a quoted number by a fraction the
  // words name. Read back to the person, never silent.
  const fq = fold(quote)
  const fractions = [[/(^|[^a-z؀-ۿ])(نصها|نصه|نصهم|نص|نصف|half)(?![a-z])/, 0.5], [/(^|[^a-z؀-ۿ])(ربعها|ربعه|ربع|quarter)(?![a-z])/, 0.25], [/(^|[^a-z؀-ۿ])(تلتها|تلته|تلت|ثلث|third)(?![a-z])/, 1 / 3]].filter(([re]) => re.test(fq)).map(([, x]) => x)
  for (const f of fields) {
    let i = nums.findIndex((t) => fits(f, t))
    if (i === -1 && f.what === 'amount') {
      const k = nums.findIndex((t) => t.unit === 'plain' && fractions.some((x) => cents(t.value * x) === cents(f.value)))
      if (k !== -1) { used.add(k); spoken = true; continue }
    }
    if (i === -1) missing = true
    else {
      if (nums[i].words) spoken = true
      nums.forEach((t, j) => fits(f, t) && used.add(j))
    }
  }
  nums.forEach((t, j) => (t.unit === 'year' || dateNums.includes(t.value)) && used.add(j))
  if (missing) checks.push('amount_not_in_quote')
  if (spoken && !missing) checks.push('needs_readback')
  if (used.size < nums.length) checks.push('check_which_number')
  const said = CURRENCY.filter(([, re]) => re.test(quote)).map(([cur]) => cur)
  const curs = [...new Set(fields.filter((f) => f.cur).map((f) => f.cur))]
  if (curs.length && said.length === 0) checks.push('currency_assumed')
  else if (curs.some((x) => !said.includes(x))) checks.push('currency_mismatch')
  return checks
}

export const RED_CHECKS = new Set(['quote_not_in_text', 'amount_not_in_quote', 'currency_mismatch'])
const mainAmount = (r) => JSON.stringify(r.value ?? r.balance ?? r.target ?? r.contribution ?? r.payment ?? null)
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b)

// ---- could this be the same thing? ----
const tokensOf = (s) => norm(s).replace(/[^a-z0-9\u0600-\u06ff' ]+/g, ' ').split(' ').filter(Boolean)
const bigrams = (s) => { const t = norm(s).replace(/\s+/g, ' '); const out = []; for (let i = 0; i < t.length - 1; i++) out.push(t.slice(i, i + 2)); return out }
/**
 * How alike two labels are, 0 to 1: the share of character pairs they have in common (Dice), or 1 when every word of
 * the shorter label appears in the longer one ("Account" and "Main account", "Brother" and "Money from brother").
 */
export function labelLikeness(a, b) {
  const x = norm(a)
  const y = norm(b)
  if (!x || !y) return 0
  if (x === y) return 1
  const [short, long] = tokensOf(x).length <= tokensOf(y).length ? [x, y] : [y, x]
  const longWords = new Set(tokensOf(long))
  if (tokensOf(short).every((w) => longWords.has(w))) return 1
  const bx = bigrams(x)
  const by = bigrams(y)
  const pool = [...by]
  let common = 0
  for (const g of bx) { const k = pool.indexOf(g); if (k >= 0) { common++; pool.splice(k, 1) } }
  return bx.length + by.length ? (2 * common) / (bx.length + by.length) : 0
}
const amountOf = (r) => r.value ?? r.balance ?? r.target ?? r.contribution ?? r.payment ?? null
/** Two amounts in the same unit within the band, or two variable incomes whose slow-to-typical ranges overlap. */
function amountsAlike(a, b, band) {
  // Two debts paying the same instalment are compared on the instalment as well as on what is owed.
  if (a.payment && b.payment && a.payment.cur === b.payment.cur && typeof a.payment.amt === 'number' && Math.abs(a.payment.amt - b.payment.amt) <= band * Math.max(a.payment.amt, b.payment.amt)) return true
  const va = amountOf(a)
  const vb = amountOf(b)
  if (!va || !vb) return false
  if (va.mg !== undefined || vb.mg !== undefined) return va.mg === vb.mg && va.purity === vb.purity
  if (va.cur !== vb.cur || typeof va.amt !== 'number' || typeof vb.amt !== 'number') return false
  const range = (r, v) => [Math.min(v.amt, r.low?.cur === v.cur ? r.low.amt : v.amt), v.amt]
  const [la, ha] = range(a, va)
  const [lb, hb] = range(b, vb)
  if (la <= hb && lb <= ha && (la < ha || lb < hb)) return true
  return Math.abs(va.amt - vb.amt) <= band * Math.max(va.amt, vb.amt)
}
/** Same kind: the same category for bills and known costs (in either list), the same kind or creditor for debts. */
const lumpy = (r) => Boolean(r.due) || ['annual', 'quarterly', 'once'].includes(r.cadence?.type)
const RELATIONAL = new Set(['family', 'friend'])
function sameKind(domain, c, e) {
  // A yearly or one-off cost of the same group may be filed under a neighbouring category ("licence and insurance").
  if (domain === 'spend' || domain === 'irregular') return c.cat === e.cat || (lumpy(c) && lumpy(e) && String(c.cat).split('.')[0] === String(e.cat).split('.')[0])
  // Debts to lenders are one kind for matching: a split sentence can file one loan as an instalment and as cheques (v3).
  if (domain === 'debts') return (c.kind && c.kind === e.kind) || (c.creditor && norm(c.creditor) === norm(e.creditor)) || (!RELATIONAL.has(c.kind) && !RELATIONAL.has(e.kind))
  return true
}
// Words that show a bundle already covers a category ("Utilities, internet and mobile", "food, electricity and medicine").
export const CAT_WORDS = {
  'utilities.electricity': ['electric', 'كهربا'], 'utilities.internet': ['internet', 'انترنت', 'نت'], 'utilities.mobile': ['mobile', 'phone', 'موبايل', 'تليفون'],
  'utilities.water': ['water', 'مياه', 'ميه'], 'utilities.gas': ['gas', 'غاز', 'انبوب'], 'health.medication': ['medicine', 'medication', 'دوا', 'علاج'],
}
const bundles = (rec, cat) => rec.cat !== cat && (CAT_WORDS[cat] ?? []).some((w) => tokensOf(fold(rec.label ?? '')).some((t) => t.startsWith(fold(w))))
const yearlyIncome = (r) => !r.cadence || ['irregular', 'annual', 'once'].includes(r.cadence.type)
/** The profile already holds a season month by month: an income said again as a total may be the same money (v7). */
const seasonHeld = (profile) => (profile.incomes ?? []).some((i) => Array.isArray(i?.byMonth)) || (profile.incomes ?? []).filter((i) => i?.cadence?.type === 'annual').length >= 2
/** Records already held that could be the same thing as candidate data `c`, with where they live. */
export function lookalikes(profile, domain, c, policy) {
  if (domain === 'incomes' && yearlyIncome(c) && seasonHeld(profile)) {
    const season = (profile.incomes ?? []).filter((i) => Array.isArray(i?.byMonth) || i?.cadence?.type === 'annual')
    return [{ domain, rec: { id: season[0].id, label: 'the season you already gave month by month' }, season: true }]
  }
  const pools = domain === 'spend' || domain === 'irregular' ? ['spend', 'irregular'] : domain === 'debts' ? ['debts', 'cards', 'accounts'] : [domain]
  const out = []
  for (const d of pools) {
    for (const e of profile[d] ?? []) {
      if (!e || typeof e !== 'object') continue
      // A credit card tapped at setup is the card debt named in the words; an overdrawn account is the overdraft named.
      const rec = d === 'cards' ? (e.type === 'credit' ? { ...e, kind: 'credit_card', value: e.balance } : null)
        : d === 'accounts' && domain === 'debts' ? (e.role === 'spending' && e.balance?.amt < 0 ? { ...e, kind: 'overdraft', value: { amt: -e.balance.amt, cur: e.balance.cur } } : null) : e
      if (!rec || !(sameKind(domain, c, rec) || ((domain === 'spend' || domain === 'irregular') && bundles(rec, c.cat)))) continue
      const bothUnlabelled = (domain === 'spend' || domain === 'irregular') && !rec.label && !c.label && rec.cat === c.cat
      // Two yearly or one-off costs of the same category are rarely two things (v6: "45,000 a year" and "the second term").
      const sameYearly = (domain === 'spend' || domain === 'irregular') && rec.cat === c.cat && lumpy(c) && lumpy(rec)
      if (bundles(rec, c.cat) && rec.cat !== c.cat && !sameKind(domain, c, rec)) out.push({ domain: d, rec, bundle: true })
      else if (bothUnlabelled || sameYearly || labelLikeness(rec.label ?? rec.creditor, c.label ?? c.creditor) >= policy.sameLabelLikeness || amountsAlike(c, rec, policy.sameAmountBand)) out.push({ domain: d, rec })
    }
  }
  return out
}
// What a debt named in the words adds to the card or the overdrawn account it is the same as.
const pick = (o, keys) => Object.fromEntries(keys.filter((k) => o[k] !== undefined).map((k) => [k, o[k]]))
const cardData = (d) => ({ ...(d.value ? { balance: d.value } : {}), ...pick(d, ['payment', 'cadence', 'consequence', 'apr', 'rateType', 'limit']) })
const overdraftData = (d) => ({ ...(d.value ? { balance: { amt: -d.value.amt, cur: d.value.cur } } : {}), ...(d.apr != null ? { overdraftApr: d.apr } : {}), ...(d.limit ? { overdraftLimit: d.limit } : {}) })
// Words that make a thing recur (a date such as "in September" alone does not).
const RECURRING = /\b(every|each) (year|month)\b|\ba year\b|\byearly\b|\bannual(ly)?\b|كل سنه|سنويا|كل شهر|في السنه/
const PART_WORDS = /\b(term|semester|instal+ments?|part|first|second|third|half)\b|قسط|ترم|دفعة|الترم|نص/i
export const labelOf = (r) => r.label ?? r.creditor ?? r.cat ?? r.id

/**
 * candidates -> proposals: create, update (with the changed fields), duplicate, set, or clarify. Changes nothing.
 * A record is updated directly only when its label (or, on the guided path, its key or the question's own record)
 * matches. Anything else already held that could be the same thing makes a "same as this one?" card.
 */
const RECORD_LISTS = new Set(Object.keys(KEY))
export function resolve(profile, candidates, opts = {}) {
  const policy = { ...POLICY, ...(opts.policy ?? {}) }
  // Earlier cards of the same message count as held: two cards from one sentence are compared with each other (v6).
  const held = { ...profile }
  return candidates.map((c) => {
    if (!c || typeof c !== 'object') return { id: null, action: 'rejected', reason: 'a card must be an object', checks: [] }
    if (c.domain === 'answered') return typeof c.data === 'string' ? { ...c, action: 'answered', checks: [] } : { ...c, action: 'rejected', reason: '"answered" needs a question id', checks: [] }
    if (c.domain !== 'set' && !RECORD_LISTS.has(c.domain)) return { ...c, action: 'rejected', reason: `unknown domain "${c.domain}"`, checks: [] }
    if (c.domain !== 'set' && !c.options && (!c.data || typeof c.data !== 'object' || Array.isArray(c.data))) return { ...c, action: 'rejected', reason: `a ${c.domain} card needs a data object`, checks: [] }
    const out = resolveOne(held, c, opts, policy, profile)
    if (opts.batch !== false && (out.action === 'create' || out.action === 'clarify') && c.data && RECORD_LISTS.has(c.domain) && c.domain !== 'cards') held[c.domain] = [...(held[c.domain] ?? []), { ...c.data, id: `${c.domain}.${c.id}`, pendingCard: true }]
    return out
  })
}

function resolveOne(profile, c, opts, policy, original) {
  {
    const known = opts.target && (original[c.domain] ?? []).find((e) => e.id === opts.target)
    const checks = guard({ ...c, targetKnown: Boolean(known) }, opts)
    if (c.options) return { ...c, action: 'clarify', checks }
    // A "goal" said with a recurring schedule ("every year") may be a cost the person pays: they choose which.
    if (c.domain === 'goals' && !c.options && !opts.guided && c.data?.target && RECURRING.test(fold(normText(c.quote ?? '')))) {
      const month = c.data.deadline ? Number(c.data.deadline.slice(5, 7)) : null
      return { ...c, action: 'clarify', checks, options: [
        { key: 'yearly', label: 'A cost I pay every year: plan it monthly', domain: 'spend', data: { cat: 'household.yearly', label: c.data.label, value: c.data.target, ...(month ? { cadence: { type: 'annual', month } } : {}) } },
        { key: 'goal', label: 'Something I am saving toward', data: c.data },
      ] }
    }
    if (c.domain === 'set') return { ...c, action: 'set', checks }
    const key = KEY[c.domain](c.data)
    const sameKey = (profile[c.domain] ?? []).filter((e) => KEY[c.domain](e) === key)
    const labelled = (e) => (e.label || c.data.label ? norm(e.label) === norm(c.data.label) && Boolean(e.label) : mainAmount(e) === mainAmount(c.data))
    // `strict`: a guided write that must not merge by category alone (a choice on a card) matches by label, like typing.
    const match = known ?? (opts.guided && !opts.strict ? sameKey[0] : sameKey.find(labelled))
    if (!match) {
      const alike = lookalikes(profile, c.domain, c.data, policy)
      if (alike.length) {
        const options = [
          ...alike.map(({ domain, rec }) => ({
            key: alike.length === 1 ? 'update' : `update:${rec.id}`, label: `Same as "${labelOf(rec)}": update it`, data: c.data,
            ...(domain === c.domain ? { targetId: rec.id } : domain === 'cards' ? { domain: 'cards', targetId: rec.id, data: cardData(c.data) } : domain === 'accounts' ? { domain: 'accounts', targetId: rec.id, data: overdraftData(c.data) } : { replaces: { domain, id: rec.id }, create: true }),
          })),
          ...(alike.length === 1 ? [{ key: 'keep', label: `Same as "${labelOf(alike[0].rec)}": keep what I have`, data: null }] : []),
          // A cost named with a term, an instalment or a part may be another payment of the same thing: both are kept.
          ...(PART_WORDS.test(`${c.data.label ?? ''} ${c.quote ?? ''}`) && alike.length === 1 ? [{ key: 'another', label: `Another payment of "${labelOf(alike[0].rec)}": keep both`, data: { ...c.data, partOf: alike[0].rec.id }, create: true }] : []),
          { key: 'add', label: 'A different one: add it', data: c.data, create: true },
        ]
        const season = alike.some((a) => a.season)
        // A bill already inside a bundle ("food, electricity and medicine") is kept or added, never written over the bundle.
        if (alike.every((a) => a.bundle)) return { ...c, action: 'clarify', checks, options: [{ key: 'keep', label: `Already in "${labelOf(alike[0].rec)}": keep what I have`, data: null }, { key: 'add', label: 'A separate bill: add it', data: c.data, create: true }], sameAs: alike.map(({ rec }) => rec.id) }
        return { ...c, action: 'clarify', checks, options: season ? [{ key: 'keep', label: `Same as ${labelOf(alike[0].rec)}: keep what I have`, data: null }, { key: 'add', label: 'A different income: add it', data: c.data, create: true }] : options, sameAs: alike.map(({ rec }) => rec.id) }
      }
      return { ...c, action: 'create', checks }
    }
    const changes = Object.keys(c.data).filter((k) => !same(c.data[k], match[k]))
    return { ...c, action: changes.length ? 'update' : 'duplicate', targetId: match.id, changes, checks }
  }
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
 * back, which is written only on its own tap ('accept' or an edit). A "which one?" card with no answer is kept in
 * `pending`, so the engine asks about it instead of the fact being lost.
 */
export function apply(profile, proposals, decisions = {}, meta = {}) {
  const next = structuredClone(profile)
  next.rejected = [...(next.rejected ?? [])]
  next.provenance = { ...(next.provenance ?? {}) }
  next.pending = [...(next.pending ?? [])]
  for (const p of proposals) {
    const d = decisions[p.id]
    if (d === 'reject') {
      next.rejected.push({ id: p.id, quote: p.quote, at: meta.at })
      continue
    }
    if (p.action === 'rejected') continue
    const ownTap = d === 'accept' || Boolean(d?.edit) || Boolean(d?.answer)
    // A "which one?" card with no answer is kept, even if it also needs reading back: it is asked, never lost.
    if (!ownTap && p.action !== 'clarify' && p.checks.some((x) => RED_CHECKS.has(x) || x === 'needs_readback')) continue
    let data = d?.edit ?? p.data
    let domain = p.domain
    let targetId = p.targetId ?? null
    let action = p.action
    let replaces = null
    const heard = scheduleWordsIn(p.quote ?? '')
    // A schedule the words did not give (or contradict) is held; words heard on a record with no schedule hold a new one.
    let prov = { source: meta.source ?? 'typed', status: statusOf(p, meta), certainty: p.certainty ?? null, at: meta.at, quote: p.quote, utterance: meta.utterance ?? null, edited: Boolean(d?.edit) }
    if (p.action === 'clarify') {
      const opt = p.options.find((o) => o.key === d?.answer)
      if (!opt) {
        if (!next.pending.some((x) => x.id === p.id)) next.pending.push({ id: p.id, domain: p.domain, quote: p.quote ?? null, certainty: p.certainty ?? null, checks: p.checks, options: p.options, sameAs: p.sameAs ?? null, source: meta.source ?? 'typed', at: meta.at ?? null })
        continue
      }
      next.pending = next.pending.filter((x) => x.id !== p.id)
      if (opt.removes) {
        next[opt.removes.domain] = (next[opt.removes.domain] ?? []).filter((e) => e.id !== opt.removes.id)
        next.rejected.push({ id: opt.removes.id, at: meta.at ?? null, removedBy: `card:${p.id}` })
        continue
      }
      if (opt.set) {
        setPath(next, opt.set.path, opt.set.value)
        next.provenance[opt.set.path] = { ...prov, status: 'confirmed' }
        continue
      }
      if (!opt.data) continue
      data = opt.data
      domain = opt.domain ?? p.domain
      targetId = opt.targetId ?? null
      replaces = opt.replaces ?? null
      action = targetId ? 'update' : 'create'
    }
    // A tapped answer that repeats what is on file confirms it: the record's source and any held schedule are refreshed.
    if (action === 'duplicate' && meta.source === 'question' && targetId) action = 'update'
    if (action === 'duplicate') continue
    const isUpdate = action === 'update'
    const holds = SCHEDULED.has(domain) && (p.checks.includes('schedule_mismatch') || (!isUpdate && p.checks.some((x) => x === 'schedule_not_said' || x === 'schedule_heard')))
    if (holds && !d?.edit) prov = { ...prov, schedule: { said: false, heard: heard[0] ?? null } }
    if (action === 'answered') {
      next.answered = [...new Set([...(next.answered ?? []), p.data])]
      continue
    }
    if (action === 'set') {
      setPath(next, p.path, data)
      next.provenance[p.path] = prov
      continue
    }
    if (replaces) next[replaces.domain] = (next[replaces.domain] ?? []).filter((e) => e.id !== replaces.id)
    const list = (next[domain] = [...(next[domain] ?? [])])
    const at = targetId ? list.findIndex((e) => e.id === targetId) : -1
    // Provenance is kept per record: the latest source wins, the first words the user said are kept with it.
    // An update whose schedule the words did not give keeps the schedule already held.
    if (at >= 0 && !holds && p.checks.includes('schedule_not_said') && data?.cadence) { const { cadence, ...rest } = data; data = rest }
    if (at >= 0) list[at] = { ...list[at], ...data, prov: { ...prov, firstQuote: list[at].prov?.firstQuote ?? list[at].prov?.quote ?? null } }
    else list.push({ id: `${domain}.${p.id}`, ...data, prov })
  }
  if (next.pending.length === 0) delete next.pending
  return next
}

/** The record a question is about, from its id ("debt.payment:debts.k8", "fix:incomes.c1:invalid"), or null. */
export function questionTarget(profile, questionId) {
  const rest = String(questionId).split(':').slice(1)
  for (const id of [rest.join(':'), rest[0]]) {
    if (!id) continue
    for (const [domain, list] of Object.entries(profile)) if (Array.isArray(list) && list.some((e) => e?.id === id)) return { domain, id }
  }
  return null
}

/**
 * The same write path for a guided answer, so a typed sentence and a tapped answer end in identical records. A question
 * about one record updates that record; any other fact that could be the same as something held becomes a pending
 * "same as this one?" card. `card:<id>` answers a pending card with facts [{ choice: optionKey }].
 */
export function answerRaw(profile, questionId, facts, meta = {}) {
  if (String(questionId).startsWith('card:')) {
    const id = questionId.slice(5)
    const card = (profile.pending ?? []).find((x) => x.id === id)
    const choice = facts.find((f) => f.choice)?.choice
    const opt0 = card?.options.find((o) => o.key === choice)
    if (!card || !opt0) return profile
    // An option that needs an amount takes it from the answer; one whose thing is already on file closes the card.
    const AMOUNT = { debts: 'value', accounts: 'balance', goals: 'target', spend: 'value', irregular: 'value', incomes: 'value', gameya: 'contribution' }
    const optDomain = opt0.domain ?? card.domain
    const given = facts.find((f) => f.amount)?.amount
    const lacks = opt0.data && AMOUNT[optDomain] && !(opt0.data[AMOUNT[optDomain]] || opt0.data.payment)
    const opt = given && lacks ? { ...opt0, data: { ...opt0.data, [AMOUNT[optDomain]]: given } } : opt0
    if (lacks && !given) {
      const held = opt0.data && lookalikes(profile, optDomain, opt0.data, { ...POLICY, ...(meta.policy ?? {}) }).filter((a) => a.domain === optDomain)
      const closed = { ...profile, pending: (profile.pending ?? []).filter((x) => x.id !== id), answered: [...new Set([...(profile.answered ?? []), questionId])] }
      if (held?.length) { if (!closed.pending.length) delete closed.pending; return closed }
      return profile
    }
    // A choice that creates a record is checked again: it may be the same as something already held (A2).
    const recheck = opt.create || (!opt.targetId && !opt.set && !opt.replaces)
    const again = recheck && opt.data && !opt.data.cardId ? resolve(profile, [{ id: `${id}.same`, domain: opt.domain ?? card.domain, data: opt.data, quote: null }], { guided: true, strict: true, policy: meta.policy })[0] : null
    if (again && again.action !== 'create' && !(again.action === 'clarify' && card.sameAs)) {
      const pend = { ...profile, pending: (profile.pending ?? []).filter((x) => x.id !== id) }
      const next = apply(pend, [again], {}, { ...meta, source: 'question' })
      next.answered = [...new Set([...(next.answered ?? []), questionId])]
      return next
    }
    const next = apply(profile, [{ ...card, action: 'clarify', data: null, options: card.options.map((o) => (o.key === choice ? opt : o)) }], { [id]: { answer: choice } }, { ...meta, source: 'question' })
    next.answered = [...new Set([...(next.answered ?? []), questionId])]
    return next
  }
  const target = questionTarget(profile, questionId)
  // "It is already counted: remove it." The record the question is about is removed and the removal kept.
  if (target && facts.some((f) => f.remove)) {
    const next = structuredClone(profile)
    const gone = (next[target.domain] ?? []).find((e) => e.id === target.id)
    next[target.domain] = next[target.domain].filter((e) => e.id !== target.id)
    next.rejected = [...(next.rejected ?? []), { id: target.id, quote: gone?.prov?.quote ?? null, at: meta.at ?? null, removedBy: questionId }]
    next.answered = [...new Set([...(next.answered ?? []), questionId])]
    return next
  }
  // A question that names its period ("in a month") gives that schedule to an answer that carries none.
  const implied = QUESTION_CADENCE[questionId]
  const withCadence = (f) => (implied && (f.domain === 'spend' || f.domain === 'incomes') && f.data && !f.data.cadence && !(target && target.domain === f.domain) ? { ...f, data: { ...f.data, cadence: implied } } : f)
  // A record made by an answer gets an id that never nests the question's own id.
  const stem = String(questionId).includes(':') ? `${String(questionId).split(':')[0]}-${hash(questionId)}` : questionId
  const proposals = facts.map(withCadence).map((f, i) => resolve(profile, [{ id: `${stem}.${i}`, quote: null, ...f }], { guided: true, target: target && target.domain === f.domain ? target.id : null })[0])
  const next = apply(profile, proposals, {}, { ...meta, source: 'question' })
  next.answered = [...new Set([...(next.answered ?? []), questionId])]
  return next
}
