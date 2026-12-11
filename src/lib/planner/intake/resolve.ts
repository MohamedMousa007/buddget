// From "what the model heard" to confirmed profile records. The model only proposes typed candidates, each with the
// words it came from. Everything after that is plain code: checking the quote against what the user said and every
// number against the quote, matching against what the profile already holds, and writing a record only once the user
// has accepted it. One thing is recorded once: anything already held that could be the same thing gets a
// "same as this one?" card before a second record is written, on the typed, spoken and guided paths alike.
import { keyed } from '../keys'
import { CATS } from '../catalog'
import { POLICY } from '../policy'
import { hash, formatNumber } from '../money'
import { wordNumbersIn, fold } from './numbers'
import { QUESTION_CADENCE } from '../engine/questions'
import type { Loose } from '../types'
export { answer, answerChecked, answerFromFields } from './answers'

const norm = (s: Loose) => String(s ?? '').trim().toLowerCase().replace(/\s+/g, ' ')

const KEY: Loose = {
  incomes: (e: Loose) => norm(e.label),
  accounts: (e: Loose) => norm(e.label),
  cards: (e: Loose) => norm(e.label),
  spend: (e: Loose) => (e.cat === 'subscriptions.item' ? `sub:${norm(e.label)}` : e.cat),
  irregular: (e: Loose) => `${e.cat}:${norm(e.label)}`,
  debts: (e: Loose) => `${norm(e.creditor)}:${e.kind}`,
  goals: (e: Loose) => norm(e.label),
  gameya: (e: Loose) => norm(e.label),
  longterm: (e: Loose) => norm(e.label),
}

// ---- reading numbers the way people write them ----
const EASTERN: Loose = '٠١٢٣٤٥٦٧٨٩'
const PERSIAN: Loose = '۰۱۲۳۴۵۶۷۸۹'
/** Lower case, one space, Latin digits, Arabic separators made Latin, no tatweel. Used on the quote and the utterance. */
export function normText(s: Loose) {
  return String(s ?? '')
    .replace(/[٠-٩]/g, (d) => EASTERN.indexOf(d))
    .replace(/[۰-۹]/g, (d) => PERSIAN.indexOf(d))
    .replace(/٫/g, '.').replace(/٬/g, ',').replace(/ـ/g, '')
    .toLowerCase().replace(/\s+/g, ' ').trim()
}

const L = 'a-z\\u0600-\\u06ff'
const SCALE: Loose = [[/^\s*(k|thousands?|ألف|الف|آلاف|الاف)(?![a-z؀-ۿ])/, 1000], [/^\s*(million|millions|مليون|ملايين)(?![a-z؀-ۿ])/, 1e6]]
const MONTHS_AFTER = /^\s*(months?|mo|شهر|شهور|أشهر|اشهر)(?![a-z])/
const PERCENT_AFTER = /^\s*(%|٪|percent|في المية|في المائة)/
const KARAT_AFTER = /^\s*(karat|carat|kt|قيراط)/
const KARAT_BEFORE = /(عيار)\s*$/
const YEAR_BEFORE = new RegExp(`(^|[^${L}])(since|in|by|من|سنة|عام)\\s*$`)

/** "7,500", "7.500", "2.5", "1,234.56": the last separator is a decimal point unless it is followed by exactly three digits. */
function readDigits(raw: Loose) {
  const seps = raw.match(/[.,]/g) ?? []
  if (seps.length === 0) return Number(raw)
  const groups = raw.split(/[.,]/)
  const last = raw.search(/[.,][^.,]*$/)
  const mixed = new Set(seps).size > 1
  const decimal = mixed || (seps.length === 1 && groups[groups.length - 1].length !== 3)
  return decimal ? Number(`${raw.slice(0, last).replace(/[.,]/g, '')}.${raw.slice(last + 1)}`) : Number(raw.replace(/[.,]/g, ''))
}

/** Every number in a normalised text, written in digits or said in words, with its scale and kind. */
export function numbersIn(text: Loose) {
  const out: Loose = []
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
const SCHEDULE_WORDS: Loose = [
  ['weekly', /(\ba week\b|\bper week\b|\bweekly\b|\bevery week\b|\beach week\b|\bevery (thursday|friday|saturday|sunday|monday|tuesday|wednesday)\b|في الاسبوع|كل اسبوع|اسبوعيا|بالاسبوع)/],
  ['biweekly', /(\bevery two weeks\b|\bevery other week\b|\bfortnight|كل اسبوعين)/],
  ['semimonthly', /(\btwice a month\b|مرتين في الشهر|على الشهر مرتين|\bon the \d+(st|nd|rd|th) and\b)/],
  ['monthly', /(\ba month\b|\bper month\b|\bmonthly\b|\bevery month\b|\beach month\b|\bin a (normal|good|slow|bad|typical) month\b|\b(normal|good|slow|bad|typical|best|worst) month\b|في الشهر|كل شهر|شهريا|بالشهر|اول كل شهر|اول الشهر|اخر الشهر|(احسن|اوحش|اقل|اكتر|اكثر) شهر|\bon the \d+(st|nd|rd|th)\b|\bthe \d+(st|nd|rd|th) of (every|each) month\b)/],
  ['quarterly', /(\ba quarter\b|\bquarterly\b|\bevery three months\b|كل تلات شهور|كل ثلاثة اشهر)/],
  ['annual', /(\bin (january|february|march|april|may|june|july|august|september|october|november|december)\b|في (يناير|فبراير|مارس|ابريل|مايو|يونيو|يوليو|اغسطس|سبتمبر|اكتوبر|نوفمبر|ديسمبر)|\ba year\b|\bper year\b|\byearly\b|\bannual(ly)?\b|\bevery year\b|\beach year\b|في السنه|كل سنه|سنويا|بالسنه)/],
  ['daily', /(\ba day\b|\bdaily\b|\bper day\b|باليوميه|كل يوم|في اليوم|يوميا)/],
]
/** Schedule words in a quote, as engine cadence types. Arabic is folded first so hamza and taa marbuta variants meet. */
export function scheduleWordsIn(quote: Loose) {
  const t = fold(normText(quote))
  return SCHEDULE_WORDS.filter(([, re]: Loose) => re.test(t)).map(([type]: Loose) => type)
}
// What each heard word allows as a stored cadence. An irregular income is "a typical month", so month words agree.
const AGREES: Loose = { weekly: ['weekly'], biweekly: ['biweekly'], semimonthly: ['semimonthly', 'monthly'], monthly: ['monthly', 'semimonthly', 'irregular'], quarterly: ['quarterly'], annual: ['annual'], daily: ['irregular'] }
const SCHEDULED_DOMAINS = new Set(['spend', 'incomes'])
const SCHEDULED = SCHEDULED_DOMAINS

const CURRENCY: Loose = [
  ['EGP', /(^|[^a-z؀-ۿ])(egp|pounds?|le|جنيه|جنية|جنيهات)(?![a-z؀-ۿ])/],
  ['USD', /(\$|(^|[^a-z؀-ۿ])(usd|dollars?|دولار|دولارات)(?![a-z؀-ۿ]))/],
  ['SAR', /(^|[^a-z؀-ۿ])(sar|riyals?|ريال|ريالات)(?![a-z؀-ۿ])/],
  ['EUR', /(€|(^|[^a-z؀-ۿ])(eur|euros?|يورو)(?![a-z؀-ۿ]))/],
  ['AED', /(^|[^a-z؀-ۿ])(aed|dirhams?|درهم|دراهم)(?![a-z؀-ۿ])/],
]
const DATE_KEYS = new Set(['due', 'deadline', 'payoutDate', 'endsOn', 'expectedBy', 'anchor', 'date', 'maturesOn'])

/** The numbers a candidate carries, by field, and the numbers its dates account for. */
function fieldsOf(data: Loose) {
  const fields: Loose = []
  const dateNums: Loose = []
  const walk = (v: Loose, key?: Loose) => {
    if (!v || typeof v !== 'object') return
    if (Array.isArray(v)) return v.forEach((x) => walk(x, key))
    if (typeof v.amt === 'number') fields.push({ what: 'amount', value: v.amt, cur: v.cur, units: ['plain'] })
    if (typeof v.mg === 'number') fields.push({ what: 'grams', value: v.mg / 1000, units: ['plain'] })
    if (typeof v.purity === 'number') fields.push({ what: 'purity', purity: v.purity, units: ['karat', 'plain'] })
    if (typeof v.remaining === 'number') fields.push({ what: 'remaining', value: v.remaining, units: ['months', 'plain'] })
    if (typeof v.horizonMonths === 'number') fields.push({ what: 'horizon', value: v.horizonMonths, units: ['months', 'plain'] })
    if (typeof v.apr === 'number') fields.push({ what: 'apr', value: v.apr, units: ['percent', 'plain'] })
    for (const [k, x] of Object.entries<Loose>(v)) {
      if (DATE_KEYS.has(k) && typeof x === 'string') { const [y, mo, d] = x.split('-').map(Number); dateNums.push(y, mo, d) }
      else if (k === 'day' || k === 'month') dateNums.push(x)
      else if ((k === 'days' || k === 'window') && Array.isArray(x)) dateNums.push(...x)
      else walk(x, k)
    }
  }
  walk(data)
  return { fields, dateNums }
}

const cents = (x: Loose) => Math.round(x * 100)
const karatFits = (k: Loose, purity: Loose) => Math.abs((k / 24) * 1000 - purity) <= 2 || (k === 24 && purity >= 995)

/**
 * The guard. Every number the candidate carries must be readable in the quoted words, digits or spoken numerals; the
 * quote must be what the user said; a currency must be said or marked as assumed; a schedule must be said and agree
 * with the words. Returns check codes: red ones (quote_not_in_text, amount_not_in_quote, currency_mismatch) and
 * neutral ones (currency_assumed, needs_readback, check_which_number, date_assumed, schedule_not_said,
 * schedule_mismatch). A spoken amount that matches is read back to the user, never rejected.
 */
export function guard(c: Loose, { utterance, guided = false }: Loose = {}) {
  const checks: Loose = []
  if (c.quote === null || c.quote === undefined) {
    if (!guided) checks.push('quote_not_in_text')
    return checks
  }
  const quote = normText(c.quote)
  if (!guided && (utterance == null || !normText(utterance).includes(quote))) checks.push('quote_not_in_text')
  if (c.assumed?.includes('date')) checks.push('date_assumed')
  // n4 item 5: a date the words do not give is held as assumed and asked, never relied on (not a red check).
  else if (c.data && typeof c.data === 'object' && Object.entries<Loose>(c.data).some(([k, x]) => DATE_KEYS.has(k) && typeof x === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(x) && !dateInQuote(c.quote, x))) checks.push('date_not_in_quote')
  const heard = scheduleWordsIn(c.quote)
  const cadence = c.data?.cadence
  if (cadence && heard.length && !heard.some((w: Loose) => AGREES[w].includes(cadence.type))) checks.push('schedule_mismatch')
  else if (SCHEDULED_DOMAINS.has(c.domain) && cadence && heard.length === 0) checks.push('schedule_not_said')
  else if (SCHEDULED_DOMAINS.has(c.domain) && !cadence && heard.length && !c.targetKnown) checks.push('schedule_heard')
  const payloads = [c.data, ...(c.options ?? []).map((o: Loose) => o.data ?? o.set?.value)]
  const { fields, dateNums } = payloads.reduce((acc, d) => { const f = fieldsOf(d); return { fields: [...acc.fields, ...f.fields], dateNums: [...acc.dateNums, ...f.dateNums] } }, { fields: [], dateNums: [] })
  if (fields.length === 0) return checks
  const nums = numbersIn(quote)
  const used = new Set()
  const fits = (f: Loose, t: Loose) => f.units.includes(t.unit) && (f.what === 'purity' ? karatFits(t.value, f.purity) : cents(t.value) === cents(f.value))
  let missing = false
  let spoken = false
  // "Half of it" (نصها, half of it), a quarter, a third: an amount derived from a quoted number by a fraction the
  // words name. Read back to the person, never silent.
  const fq = fold(quote)
  const fractions: Loose = [[/(^|[^a-z؀-ۿ])(نصها|نصه|نصهم|نص|نصف|half)(?![a-z])/, 0.5], [/(^|[^a-z؀-ۿ])(ربعها|ربعه|ربع|quarter)(?![a-z])/, 0.25], [/(^|[^a-z؀-ۿ])(تلتها|تلته|تلت|ثلث|third)(?![a-z])/, 1 / 3]].filter(([re]: Loose) => re.test(fq)).map(([, x]: Loose) => x)
  const unread = new Set<Loose>()
  for (const f of fields) {
    const i = nums.findIndex((t: Loose) => fits(f, t))
    if (i === -1 && f.what === 'amount') {
      const k = nums.findIndex((t: Loose) => t.unit === 'plain' && fractions.some((x: Loose) => cents(t.value * x) === cents(f.value)))
      if (k !== -1) { used.add(k); spoken = true; continue }
    }
    if (i === -1) unread.add(f)
    else {
      if (nums[i].words) spoken = true
      nums.forEach((t: Loose, j: Loose) => fits(f, t) && used.add(j))
    }
  }
  // Judged option by option (n4): the card's own figure must be in the words; an option whose figure is not is marked on
  // its own (`optionChecks`) instead of sinking the whole card. With no figure of its own, a card needs one option that reads.
  const reads = (d: Loose) => fieldsOf(d).fields.every((f: Loose) => ![...unread].some((u) => u.what === f.what && u.value === f.value && u.purity === f.purity))
  missing = c.data && fieldsOf(c.data).fields.length ? !reads(c.data) : unread.size > 0 && !(c.options ?? []).some((o: Loose) => (o.data ?? o.set?.value) && fieldsOf(o.data ?? o.set?.value).fields.length && reads(o.data ?? o.set?.value))
  nums.forEach((t: Loose, j: Loose) => (t.unit === 'year' || dateNums.includes(t.value)) && used.add(j))
  if (missing) checks.push('amount_not_in_quote')
  if (spoken && !missing) checks.push('needs_readback')
  if (used.size < nums.length) checks.push('check_which_number')
  const said = CURRENCY.filter(([, re]: Loose) => re.test(quote)).map(([cur]: Loose) => cur)
  const curs = [...new Set(fields.filter((f: Loose) => f.cur).map((f: Loose) => f.cur))]
  if (curs.length && said.length === 0) checks.push('currency_assumed')
  else if (curs.some((x) => !said.includes(x))) checks.push('currency_mismatch')
  return checks
}

/** Each option of a card with its own checks: an option whose figure is not in the words carries amount_not_in_quote. */
export function optionChecks(c: Loose) {
  if (!c.options || c.quote == null) return c.options
  return c.options.map((o: Loose) => {
    const d = o.data ?? o.set?.value
    if (!d || !fieldsOf(d).fields.length) return o
    const own = guard({ id: c.id, domain: o.domain ?? c.domain, data: d, quote: c.quote }, { guided: true })
    return own.includes('amount_not_in_quote') ? { ...o, checks: ['amount_not_in_quote'] } : o
  })
}

// Months and relative dates as people say them (English, Arabic and Egyptian forms).
const MONTH_NAMES: Loose = [
  ['january', 'jan', 'يناير', 'كانون الثاني'], ['february', 'feb', 'فبراير', 'شباط'], ['march', 'mar', 'مارس', 'اذار'], ['april', 'apr', 'ابريل', 'نيسان'],
  ['may', 'مايو', 'ايار'], ['june', 'jun', 'يونيو', 'حزيران'], ['july', 'jul', 'يوليو', 'تموز'], ['august', 'aug', 'اغسطس', 'اب'],
  ['september', 'sep', 'sept', 'سبتمبر', 'ايلول'], ['october', 'oct', 'اكتوبر', 'تشرين الاول'], ['november', 'nov', 'نوفمبر', 'تشرين الثاني'], ['december', 'dec', 'ديسمبر', 'كانون الاول'],
]
const RELATIVE_DATE = /\b(next|this|coming) (month|year|week)\b|\bin \d+ (months?|weeks?|years?)\b|\b(tomorrow|today|soon|end of the month|beginning of the month)\b|الشهر الجاي|الشهر الجاى|الشهر ده|الشهر القادم|السنه الجايه|السنة الجاية|السنه الجاية|بعد \S+ (شهور|اشهر|سنين)|اخر الشهر|اول الشهر/
/** Whether the words name the month (or a relative date, a numeric date, or the year) of a date the card carries. */
export function dateInQuote(quote: Loose, iso: Loose) {
  const q = fold(normText(quote))
  const [y, m] = iso.split('-').map(Number)
  if (RELATIVE_DATE.test(q)) return true
  if (MONTH_NAMES[m - 1].some((w: Loose) => new RegExp(`(^|[^a-z؀-ۿ])${fold(w)}(?![a-z؀-ۿ])`).test(q))) return true
  if (new RegExp(`(^|\\D)${y}(\\D|$)`).test(q)) return true
  return new RegExp(`(^|\\D)\\d{1,2}\\s*[/.-]\\s*0?${m}(\\D|$)`).test(q)
}

export const RED_CHECKS = new Set(['quote_not_in_text', 'amount_not_in_quote', 'currency_mismatch'])
const mainAmount = (r: Loose) => JSON.stringify(r.value ?? r.balance ?? r.target ?? r.contribution ?? r.payment ?? null)
const same = (a: Loose, b: Loose) => JSON.stringify(a) === JSON.stringify(b)

// ---- could this be the same thing? ----
const tokensOf = (s: Loose) => norm(s).replace(/[^a-z0-9\u0600-\u06ff' ]+/g, ' ').split(' ').filter(Boolean)
const bigrams = (s: Loose) => { const t = norm(s).replace(/\s+/g, ' '); const out: Loose = []; for (let i = 0; i < t.length - 1; i++) out.push(t.slice(i, i + 2)); return out }
/**
 * How alike two labels are, 0 to 1: the share of character pairs they have in common (Dice), or 1 when every word of
 * the shorter label appears in the longer one ("Account" and "Main account", "Brother" and "Money from brother").
 */
export function labelLikeness(a: Loose, b: Loose) {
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
const amountOf = (r: Loose) => r.value ?? r.balance ?? r.target ?? r.contribution ?? r.payment ?? null
/** Two amounts in the same unit within the band, or two variable incomes whose slow-to-typical ranges overlap. */
function amountsAlike(a: Loose, b: Loose, band: Loose) {
  // Two debts paying the same instalment are compared on the instalment as well as on what is owed.
  if (a.payment && b.payment && a.payment.cur === b.payment.cur && typeof a.payment.amt === 'number' && Math.abs(a.payment.amt - b.payment.amt) <= band * Math.max(a.payment.amt, b.payment.amt)) return true
  const va = amountOf(a)
  const vb = amountOf(b)
  if (!va || !vb) return false
  if (va.mg !== undefined || vb.mg !== undefined) return va.mg === vb.mg && va.purity === vb.purity
  if (va.cur !== vb.cur || typeof va.amt !== 'number' || typeof vb.amt !== 'number') return false
  const range = (r: Loose, v: Loose) => [Math.min(v.amt, r.low?.cur === v.cur ? r.low.amt : v.amt), v.amt]
  const [la, ha] = range(a, va)
  const [lb, hb] = range(b, vb)
  if (la <= hb && lb <= ha && (la < ha || lb < hb)) return true
  return Math.abs(va.amt - vb.amt) <= band * Math.max(va.amt, vb.amt)
}
/** Same kind: the same category for bills and known costs (in either list), the same kind or creditor for debts. */
const lumpy = (r: Loose) => Boolean(r.due) || ['annual', 'quarterly', 'once'].includes(r.cadence?.type)
const RELATIONAL = new Set(['family', 'friend'])
function sameKind(domain: Loose, c: Loose, e: Loose) {
  // A yearly or one-off cost of the same group may be filed under a neighbouring category ("licence and insurance").
  if (domain === 'spend' || domain === 'irregular') return c.cat === e.cat || (lumpy(c) && lumpy(e) && String(c.cat).split('.')[0] === String(e.cat).split('.')[0])
  // Debts to lenders are one kind for matching: a split sentence can file one loan as an instalment and as cheques (v3).
  if (domain === 'debts') return (c.kind && c.kind === e.kind) || (c.creditor && norm(c.creditor) === norm(e.creditor)) || (!RELATIONAL.has(c.kind) && !RELATIONAL.has(e.kind))
  // Money to spend and money put aside are never the same account, whatever their amounts (iOS round 13b, P5a: current 15,000 beside savings 15,000).
  if (domain === 'accounts' && c.role && e.role) return c.role === e.role
  return true
}
// Words that show a bundle already covers a category ("Utilities, internet and mobile", "food, electricity and medicine").
export const CAT_WORDS: Loose = {
  'utilities.electricity': ['electric', 'كهربا'], 'utilities.internet': ['internet', 'انترنت', 'نت'], 'utilities.mobile': ['mobile', 'phone', 'موبايل', 'تليفون'],
  'utilities.water': ['water', 'مياه', 'ميه'], 'utilities.gas': ['gas', 'غاز', 'انبوب'], 'health.medication': ['medicine', 'medication', 'دوا', 'علاج'],
}
const bundles = (rec: Loose, cat: Loose) => rec.cat !== cat && (CAT_WORDS[cat] ?? []).some((w: Loose) => tokensOf(fold(rec.label ?? '')).some((t) => t.startsWith(fold(w))))
const yearlyIncome = (r: Loose) => !r.cadence || ['irregular', 'annual', 'once'].includes(r.cadence.type)
/** The profile already holds a season month by month: an income said again as a total may be the same money (v7). */
const seasonHeld = (profile: Loose) => (profile.incomes ?? []).some((i: Loose) => Array.isArray(i?.byMonth)) || (profile.incomes ?? []).filter((i: Loose) => i?.cadence?.type === 'annual').length >= 2
/** Records already held that could be the same thing as candidate data `c`, with where they live. */
export function lookalikes(profile: Loose, domain: Loose, c: Loose, policy: Loose) {
  if (domain === 'incomes' && yearlyIncome(c) && seasonHeld(profile)) {
    const season = (profile.incomes ?? []).filter((i: Loose) => Array.isArray(i?.byMonth) || i?.cadence?.type === 'annual')
    return [{ domain, rec: { id: season[0].id, label: 'the season you already gave month by month' }, season: true }]
  }
  const pools = domain === 'spend' || domain === 'irregular' ? ['spend', 'irregular'] : domain === 'debts' ? ['debts', 'cards', 'accounts'] : [domain]
  const out: Loose = []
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
      // One that may contain the other: a larger amount whose words name several things, or the same category on another schedule.
      else if (containsOther(rec, c)) out.push({ domain: d, rec, contains: true })
      else if (bothUnlabelled || sameYearly || Math.max(...[rec.label ?? rec.creditor, ...(rec.aliases ?? [])].map((x) => labelLikeness(x, c.label ?? c.creditor))) >= policy.sameLabelLikeness || amountsAlike(c, rec, policy.sameAmountBand)) out.push({ domain: d, rec })
    }
  }
  return out
}
const amt = (r: Loose) => (r.value ?? r.balance ?? r.target)?.amt
const SEVERAL = /,|\band\b|&| و/i
function containsOther(rec: Loose, c: Loose) {
  if (!rec.cat || rec.cat !== c.cat) return false
  const bigger = amt(rec) > amt(c) && (rec.value ?? rec.balance)?.cur === (c.value ?? c.balance)?.cur
  return (bigger && SEVERAL.test(`${rec.label ?? ''} ${rec.prov?.quote ?? ''}`)) || (rec.cadence?.type && c.cadence?.type && rec.cadence.type !== c.cadence.type)
}
// What a debt named in the words adds to the card or the overdrawn account it is the same as.
const pick = (o: Loose, keys: Loose) => Object.fromEntries(keys.filter((k: Loose) => o[k] !== undefined).map((k: Loose) => [k, o[k]]))
export const cardData = (d: Loose) => ({ ...(d.value ? { balance: d.value } : {}), ...pick(d, ['payment', 'cadence', 'consequence', 'apr', 'rateType', 'limit']) })
const overdraftData = (d: Loose) => ({ ...(d.value ? { balance: { amt: -d.value.amt, cur: d.value.cur } } : {}), ...(d.apr != null ? { overdraftApr: d.apr } : {}), ...(d.limit ? { overdraftLimit: d.limit } : {}) })
// Words that make a thing recur (a date such as "in September" alone does not).
const RECURRING = /\b(every|each) (year|month)\b|\ba year\b|\byearly\b|\bannual(ly)?\b|كل سنه|سنويا|كل شهر|في السنه/
const PART_WORDS = /\b(term|semester|instal+ments?|part|first|second|third|half)\b|قسط|ترم|دفعة|الترم|نص/i
// A record's name as the person sees it: its own label, else its category's name, never a raw key (n6).
export const labelOf = (r: Loose) => r.label ?? r.creditor ?? (r.cat ? CATS[r.cat]?.label : null) ?? r.cat ?? r.id

/**
 * candidates -> proposals: create, update (with the changed fields), duplicate, set, or clarify. Changes nothing.
 * A record is updated directly only when its label (or, on the guided path, its key or the question's own record)
 * matches. Anything else already held that could be the same thing makes a "same as this one?" card.
 */
const RECORD_LISTS = new Set(Object.keys(KEY))
export function resolve(profile: Loose, candidates: Loose, opts: Loose = {}) {
  const policy = { ...POLICY, ...(opts.policy ?? {}) }
  // Earlier cards of the same message count as held: two cards from one sentence are compared with each other (v6).
  const held = { ...profile }
  return candidates.map((c: Loose) => {
    if (!c || typeof c !== 'object') return { id: null, action: 'rejected', reason: 'a card must be an object', checks: [] }
    if (c.domain === 'answered') return typeof c.data === 'string' ? { ...c, action: 'answered', checks: [] } : { ...c, action: 'rejected', reason: '"answered" needs a question id', checks: [] }
    if (c.domain !== 'set' && !RECORD_LISTS.has(c.domain)) return { ...c, action: 'rejected', reason: `unknown domain "${c.domain}"`, checks: [] }
    if (c.domain !== 'set' && !c.options && (!c.data || typeof c.data !== 'object' || Array.isArray(c.data))) return { ...c, action: 'rejected', reason: `a ${c.domain} card needs a data object`, checks: [] }
    const out = resolveOne(held, c, opts, policy, profile)
    if (opts.batch !== false && (out.action === 'create' || out.action === 'clarify') && c.data && RECORD_LISTS.has(c.domain) && c.domain !== 'cards') held[c.domain] = [...(held[c.domain] ?? []), { ...c.data, id: `${c.domain}.${c.id}`, pendingCard: true }]
    return out
  })
}

function resolveOne(profile: Loose, c: Loose, opts: Loose, policy: Loose, original: Loose) {
  {
    const known = opts.target && (original[c.domain] ?? []).find((e: Loose) => e.id === opts.target)
    const checks = guard({ ...c, targetKnown: Boolean(known) }, opts)
    if (c.options) {
      // An option that lacks the figure the card itself carries from the words ("15 grams") takes it, so it is usable as offered.
      const own = c.data ? (c.data.value ?? c.data.balance ?? c.data.target ?? null) : null
      const filled = optionChecks(c).filter((o: Loose) => o.key !== 'none').map((o: Loose) => {
        const k = AMOUNT_OF[o.domain ?? c.domain]
        return own && o.data && k && !(o.data[k] || o.data.payment) ? { ...o, data: { ...o.data, [k]: own }, inherited: k } : o
      })
      return { ...c, action: 'clarify', checks, options: [...filled, opt(NONE_OPTION)] }
    }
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
    const sameKey = (profile[c.domain] ?? []).filter((e: Loose) => KEY[c.domain](e) === key)
    const labelled = (e: Loose) => (e.label || c.data.label ? norm(e.label) === norm(c.data.label) && Boolean(e.label) : mainAmount(e) === mainAmount(c.data))
    // `strict`: a guided write that must not merge by category alone (a choice on a card) matches by label, like typing.
    const match = known ?? (opts.guided && !opts.strict ? sameKey[0] : sameKey.find(labelled))
    if (!match) {
      const alike = lookalikes(profile, c.domain, c.data, policy)
      if (alike.length) {
        return { ...c, action: 'clarify', checks, options: sameAsOptions(c, alike), sameAs: alike.map(({ rec }: Loose) => rec.id) }
      }
      return { ...c, action: 'create', checks }
    }
    const changes = Object.keys(c.data).filter((k) => !same(c.data[k], match[k]))
    return { ...c, action: changes.length ? 'update' : 'duplicate', targetId: match.id, changes, checks }
  }
}

const KARAT_PURITY: Loose = { 24: 1000, 21: 875, 18: 750 }
const figure = (v: Loose) => (v?.amt != null ? formatNumber(v.amt) : v?.mg != null ? `${v.mg / 1000} grams` : null)
const AMOUNT_OF: Loose = { incomes: 'value', spend: 'value', irregular: 'value', debts: 'value', goals: 'target', accounts: 'balance', gameya: 'contribution', cards: 'balance', longterm: 'value' }
/** Says so when a choice would discard a figure the person gave explicitly. */
const dropNote = (rec: Loose, domain: Loose, next: Loose) => {
  const v = rec[AMOUNT_OF[domain]] ?? rec.value ?? rec.balance
  const given = rec.prov && (rec.prov.certainty === 'explicit' || rec.prov.status === 'confirmed')
  return given && figure(v) && JSON.stringify(v) !== JSON.stringify(next?.[AMOUNT_OF[domain]] ?? next?.value) ? ` (this drops your ${figure(v)} for ${labelOf(rec)})` : ''
}
const opt = (o: Loose) => ({ ...o, strings: keyed(`card.option.${o.key.split(':')[0]}`, o.label) })
export const NONE_OPTION: Loose = { key: 'none', label: 'None of these: I will add it myself', data: null, dismiss: true }
/**
 * The "same as this one?" card, always in this order: keep what I have; use the new one (saying what it drops); two
 * different things; when one may contain the other, already inside it or replace it with separate amounts; another
 * payment of the same cost; and a way out. Older labels stay as aliases so earlier answers still pick the same option.
 */
function sameAsOptions(c: Loose, alike: Loose) {
  const one = alike.length === 1
  const first = alike[0].rec
  const target = ({ domain, rec }: Loose) => (domain === c.domain ? { targetId: rec.id } : domain === 'cards' ? { domain: 'cards', targetId: rec.id, data: cardData(c.data) } : domain === 'accounts' ? { domain: 'accounts', targetId: rec.id, data: overdraftData(c.data) } : { replaces: { domain, id: rec.id }, create: true })
  const container = alike.find((a: Loose) => a.bundle || a.contains)
  const out = [
    { key: 'keep', label: 'Keep what I have', data: null, ...(one && !alike[0].season ? { fill: { domain: alike[0].domain, id: first.id, data: alike[0].domain === 'cards' ? cardData(c.data) : c.data } } : {}), aliases: [`Same as "${labelOf(first)}": keep what I have`, `Same as ${labelOf(first)}: keep what I have`] },
    ...alike.filter((a: Loose) => !a.season).map((a: Loose) => ({ key: one ? 'update' : `update:${a.rec.id}`, label: `Use the new one${one ? '' : ` for "${labelOf(a.rec)}"`}${dropNote(a.rec, a.domain, c.data)}`, data: c.data, aliases: [`Same as "${labelOf(a.rec)}": update it`], ...target(a) })),
    { key: 'add', label: 'They are two different things: keep both', data: c.data, create: true, aliases: ['A different one: add it', 'A different income: add it', 'A separate bill: add it'] },
    ...(container ? [
      { key: 'inside', label: `The new one is already inside "${labelOf(container.rec)}"`, data: null, aliases: [`Already in "${labelOf(container.rec)}": keep what I have`] },
      { key: 'split', label: `Replace "${labelOf(container.rec)}" with separate amounts`, data: c.data, create: true, adjust: { domain: container.domain, id: container.rec.id } },
    ] : []),
    // A cost named with a term, an instalment or a part may be another dated payment of the same cost (n4 item 4).
    ...(one && (c.domain === 'irregular' || c.domain === 'spend') && PART_WORDS.test(`${c.data.label ?? ''} ${c.quote ?? ''}`) ? [{ key: 'another', label: `Another payment of "${labelOf(first)}": one cost paid more than once a year`, payments: { domain: alike[0].domain, id: first.id, due: c.data.due ?? null, value: c.data.value ?? null, cat: c.data.cat ?? first.cat ?? null, label: c.data.label ?? null }, data: null, aliases: [`Another payment of "${labelOf(first)}": keep both`] }] : []),
    NONE_OPTION,
  ]
  return out.map(opt)
}

function setPath(obj: Loose, path: Loose, value: Loose) {
  const keys = path.split('.')
  const last = keys.pop()
  let o = obj
  for (const k of keys) o = o[k] = { ...(o[k] ?? {}) }
  o[last] = value && typeof value === 'object' && !Array.isArray(value) ? { ...(o[last] ?? {}), ...value } : value
}

// "About 40,000" is something the user said, not something they confirmed; only explicit words and taps confirm.
const statusOf = (p: Loose, meta: Loose) => (meta.source === 'question' || p.certainty === 'explicit' ? 'confirmed' : 'stated')

/**
 * Writes accepted proposals into a copy of the profile. decisions[candidateId] is 'accept', 'reject', { edit: data } or
 * { answer: optionKey }; anything else means accepted as shown, except a card with a red check or one that must be read
 * back, which is written only on its own tap ('accept' or an edit). A "which one?" card with no answer is kept in
 * `pending`, so the engine asks about it instead of the fact being lost.
 */
export function apply(profile: Loose, proposals: Loose, decisions: Loose = {}, meta: Loose = {}) {
  const next = structuredClone(profile)
  next.rejected = [...(next.rejected ?? [])]
  next.provenance = { ...(next.provenance ?? {}) }
  next.pending = [...(next.pending ?? [])]
  for (const p of proposals) {
    const d = decisions[p.id]
    // A card rejected or dropped never loses its figure silently: what it carried is kept, so the plan asks about it and
    // warns until the person answers or dismisses it (n4).
    const carried = (why: Loose) => {
      const data = p.data ?? p.options?.find((o: Loose) => o.data && fieldsOf(o.data).fields.some((f: Loose) => f.what === 'amount' || f.what === 'grams'))?.data ?? null
      const amount = data && fieldsOf(data).fields.some((f: Loose) => f.what === 'amount' || f.what === 'grams')
      return { id: p.id, quote: p.quote ?? null, at: meta.at ?? null, ...(amount && RECORD_LISTS.has(p.domain) ? { domain: p.domain, data, why } : {}) }
    }
    if (d === 'reject') {
      next.rejected.push(carried('rejected'))
      continue
    }
    if (p.action === 'rejected') { if (p.quote != null && p.data) next.rejected.push(carried('refused')); continue }
    const ownTap = d === 'accept' || Boolean(d?.edit) || Boolean(d?.answer)
    // A "which one?" card with no answer is kept, even if it also needs reading back: it is asked, never lost.
    if (!ownTap && p.action !== 'clarify' && p.checks.some((x: Loose) => RED_CHECKS.has(x) || x === 'needs_readback')) { next.rejected.push(carried('unconfirmed')); continue }
    let data = d?.edit ?? p.data
    let domain = p.domain
    let targetId = p.targetId ?? null
    let action = p.action
    let replaces = null
    const heard = scheduleWordsIn(p.quote ?? '')
    // A schedule the words did not give (or contradict) is held; words heard on a record with no schedule hold a new one.
    let prov: Loose = { source: meta.source ?? 'typed', status: statusOf(p, meta), certainty: p.certainty ?? null, at: meta.at, quote: p.quote, utterance: meta.utterance ?? null, edited: Boolean(d?.edit) }
    if ((p.checks ?? []).includes('date_not_in_quote') && !d?.edit) prov = { ...prov, dateAssumed: true }
    // Buddgy's estimate, accepted with one tap: written like any answer, but never known (D42) and with its basis.
    if (meta.estimate) prov = { ...prov, source: 'buddgy', status: 'estimate', basis: meta.estimate, note: meta.estimate.note }
    if (p.action === 'clarify') {
      const opt = p.options.find((o: Loose) => o.key === d?.answer)
      if (!opt) {
        if (!next.pending.some((x: Loose) => x.id === p.id)) next.pending.push({ id: p.id, domain: p.domain, quote: p.quote ?? null, certainty: p.certainty ?? null, checks: p.checks, options: p.options, sameAs: p.sameAs ?? null, source: meta.source ?? 'typed', at: meta.at ?? null })
        continue
      }
      next.pending = next.pending.filter((x: Loose) => x.id !== p.id)
      // "Keep what I have" keeps every figure on file: the held record keeps its own and gains the ones it lacked (n5).
      if (opt.fill) {
        const list = (next[opt.fill.domain] = [...(next[opt.fill.domain] ?? [])])
        const at = list.findIndex((e) => e.id === opt.fill.id)
        if (at >= 0) {
          const gaps = Object.fromEntries(Object.entries<Loose>(opt.fill.data ?? {}).filter(([k, x]) => x !== undefined && x !== null && list[at][k] === undefined && k !== 'label' && k !== 'creditor' && k !== 'kind'))
          if (Object.keys(gaps).length) list[at] = { ...list[at], ...gaps }
        }
        continue
      }
      if (opt.removes) {
        next[opt.removes.domain] = (next[opt.removes.domain] ?? []).filter((e: Loose) => e.id !== opt.removes.id)
        next.rejected.push({ id: opt.removes.id, at: meta.at ?? null, removedBy: `card:${p.id}` })
        continue
      }
      if (opt.set) {
        setPath(next, opt.set.path, opt.set.value)
        next.provenance[opt.set.path] = { ...prov, status: 'confirmed' }
        continue
      }
      // Another dated payment of a known cost already held: one record, one more payment (n4 item 4).
      if (opt.payments) {
        const list = (next[opt.payments.domain] = [...(next[opt.payments.domain] ?? [])])
        const at = list.findIndex((e) => e.id === opt.payments.id)
        if (at >= 0 && opt.payments.domain === 'irregular') {
          const rec = list[at]
          const payments = [...(rec.payments ?? [{ due: rec.due, value: rec.value }]), { due: opt.payments.due, value: opt.payments.value }].sort((a, b) => (String(a.due) < String(b.due) ? -1 : String(a.due) > String(b.due) ? 1 : 0))
          list[at] = { ...rec, payments, prov: { ...rec.prov, firstQuote: rec.prov?.firstQuote ?? rec.prov?.quote ?? null, quote: p.quote ?? null } }
          continue
        }
        // Another payment of a cost held as spending (a yearly line): a known cost of its own, in the same category.
        data = { cat: opt.payments.cat ?? list[at]?.cat, label: opt.payments.label ?? labelOf(list[at] ?? {}), value: opt.payments.value, due: opt.payments.due, partOf: opt.payments.id }
      } else if (!opt.data) continue
      // Replacing a bundle with separate amounts: the bundle keeps the rest, so nothing is counted twice or lost.
      if (opt.adjust) {
        const list = (next[opt.adjust.domain] = [...(next[opt.adjust.domain] ?? [])])
        const at = list.findIndex((e) => e.id === opt.adjust.id)
        const k = AMOUNT_OF[opt.adjust.domain]
        const by = opt.data?.[AMOUNT_OF[domain] ?? 'value']
        if (at >= 0 && list[at][k] && by && list[at][k].cur === by.cur) list[at] = { ...list[at], [k]: { ...list[at][k], amt: Math.max(0, list[at][k].amt - by.amt) } }
      }
      data = opt.payments ? data : opt.data
      domain = opt.domain ?? p.domain
      targetId = opt.targetId ?? null
      replaces = opt.replaces ?? null
      action = targetId ? 'update' : 'create'
    }
    // A tapped answer that repeats what is on file confirms it: the record's source and any held schedule are refreshed.
    if (action === 'duplicate' && meta.source === 'question' && targetId) action = 'update'
    if (action === 'duplicate') continue
    const isUpdate = action === 'update'
    const holds = SCHEDULED.has(domain) && (p.checks.includes('schedule_mismatch') || (!isUpdate && p.checks.some((x: Loose) => x === 'schedule_not_said' || x === 'schedule_heard')))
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
    if (replaces) next[replaces.domain] = (next[replaces.domain] ?? []).filter((e: Loose) => e.id !== replaces.id)
    const list = (next[domain] = [...(next[domain] ?? [])])
    const at = targetId ? list.findIndex((e) => e.id === targetId) : -1
    // Provenance is kept per record: the latest source wins, the first words the user said are kept with it.
    // An update whose schedule the words did not give keeps the schedule already held.
    if (at >= 0 && !holds && p.checks.includes('schedule_not_said') && data?.cadence) { const { cadence, ...rest } = data; data = rest }
    // An update never renames a record the person named: the other wording is kept as an alias (sorted, once).
    if (at >= 0 && list[at].label && data?.label && norm(data.label) !== norm(list[at].label)) {
      const aliases = [...new Set([...(list[at].aliases ?? []), data.label])].filter((x) => norm(x) !== norm(list[at].label)).sort()
      data = { ...data, label: list[at].label, aliases }
    }
    if (at >= 0) list[at] = { ...list[at], ...data, prov: { ...prov, firstQuote: list[at].prov?.firstQuote ?? list[at].prov?.quote ?? null } }
    else list.push({ id: `${domain}.${p.id}`, ...data, prov })
  }
  if (next.pending.length === 0) delete next.pending
  return next
}

/** The record a question is about, from its id ("debt.payment:debts.k8", "fix:incomes.c1:invalid"), or null. */
export function questionTarget(profile: Loose, questionId: Loose) {
  const rest = String(questionId).split(':').slice(1)
  for (const id of [rest.join(':'), rest[0]]) {
    if (!id) continue
    for (const [domain, list] of Object.entries<Loose>(profile)) if (Array.isArray(list) && list.some((e) => e?.id === id)) return { domain, id }
  }
  return null
}

/**
 * The same write path for a guided answer, so a typed sentence and a tapped answer end in identical records. A question
 * about one record updates that record; any other fact that could be the same as something held becomes a pending
 * "same as this one?" card. `card:<id>` answers a pending card with facts [{ choice: optionKey }].
 */
export function answerRaw(profile: Loose, questionId: Loose, facts: Loose, meta: Loose = {}) {
  if (String(questionId).startsWith('card:')) {
    const id = questionId.slice(5)
    const card = (profile.pending ?? []).find((x: Loose) => x.id === id)
    const choice = facts.find((f: Loose) => f.choice)?.choice
    let opt0 = card?.options.find((o: Loose) => o.key === choice)
    // Grams taken from the card's words still need their karat: without one in the answer, the option is as it was offered.
    const karat0 = facts.find((f: Loose) => f.karat)?.karat
    if (opt0?.inherited && opt0.data?.[opt0.inherited]?.mg !== undefined && !opt0.data[opt0.inherited].purity && !karat0) { const { [opt0.inherited]: _drop, ...rest } = opt0.data; opt0 = { ...opt0, data: rest } }
    if (!card || !opt0) return profile
    // An option that needs an amount takes it from the answer; one whose thing is already on file closes the card.
    const AMOUNT: Loose = { debts: 'value', accounts: 'balance', goals: 'target', spend: 'value', irregular: 'value', incomes: 'value', gameya: 'contribution' }
    const optDomain = opt0.domain ?? card.domain
    const given = facts.find((f: Loose) => f.amount)?.amount
    const lacks = opt0.data && AMOUNT[optDomain] && !(opt0.data[AMOUNT[optDomain]] || opt0.data.payment)
    let opt = given && lacks ? { ...opt0, data: { ...opt0.data, [AMOUNT[optDomain]]: given } } : opt0
    // A karat or a due date the option needs comes in the same answer (n4 item 3).
    const karat = facts.find((f: Loose) => f.karat)?.karat
    const due = facts.find((f: Loose) => f.due)?.due
    const goldKey = opt.data && Object.keys(opt.data).find((k) => opt.data[k] && typeof opt.data[k] === 'object' && typeof opt.data[k].mg === 'number')
    if (karat && goldKey) opt = { ...opt, data: { ...opt.data, [goldKey]: { ...opt.data[goldKey], purity: KARAT_PURITY[parseInt(karat, 10)] ?? opt.data[goldKey].purity } } }
    if (due && opt.data && optDomain === 'irregular') opt = { ...opt, data: { ...opt.data, due } }
    if (lacks && !given) {
      const held = opt0.data && lookalikes(profile, optDomain, opt0.data, { ...POLICY, ...(meta.policy ?? {}) }).filter((a: Loose) => a.domain === optDomain)
      const closed = { ...profile, pending: (profile.pending ?? []).filter((x: Loose) => x.id !== id), answered: [...new Set([...(profile.answered ?? []), questionId])] }
      if (held?.length) { if (!closed.pending.length) delete closed.pending; return closed }
      return profile
    }
    // A choice that creates a record is checked again: it may be the same as something already held (A2).
    const recheck = opt.create || (!opt.targetId && !opt.set && !opt.replaces)
    const again = recheck && opt.data && !opt.data.cardId ? resolve(profile, [{ id: `${id}.same`, domain: opt.domain ?? card.domain, data: opt.data, quote: null }], { guided: true, strict: true, policy: meta.policy })[0] : null
    if (again && again.action !== 'create' && !(again.action === 'clarify' && card.sameAs)) {
      const pend = { ...profile, pending: (profile.pending ?? []).filter((x: Loose) => x.id !== id) }
      const next = apply(pend, [again], {}, { ...meta, source: 'question' })
      next.answered = [...new Set([...(next.answered ?? []), questionId])]
      return next
    }
    const next = apply(profile, [{ ...card, action: 'clarify', data: null, options: card.options.map((o: Loose) => (o.key === choice ? opt : o)) }], { [id]: { answer: choice } }, { ...meta, source: 'question' })
    next.answered = [...new Set([...(next.answered ?? []), questionId])]
    return next
  }
  const target = questionTarget(profile, questionId)
  // "It is already counted: remove it." The record the question is about is removed and the removal kept.
  if (target && facts.some((f: Loose) => f.remove)) {
    const next = structuredClone(profile)
    const gone = (next[target.domain] ?? []).find((e: Loose) => e.id === target.id)
    next[target.domain] = next[target.domain].filter((e: Loose) => e.id !== target.id)
    const entry: Loose = { id: target.id, quote: gone?.prov?.quote ?? null, at: meta.at ?? null, removedBy: questionId }
    // D40: removing a card clears what went on it (with a warning) and asks what to do with what it carries.
    if (target.domain === 'cards' && gone) {
      const links = (next.spend ?? []).filter((x: Loose) => x?.paidBy === gone.id).map((x: Loose) => x.id)
      next.spend = (next.spend ?? []).map((x: Loose) => (x?.paidBy === gone.id ? (({ paidBy, ...rest }) => rest)(x) : x))
      if (links.length) entry.clearedLinks = links
      entry.label = gone.label ?? null
      const debt = (next.debts ?? []).find((d: Loose) => d?.cardId === gone.id)
      const plain = gone.balance ? { label: gone.label ?? 'Credit card', creditor: gone.label ?? 'Credit card', kind: 'credit_card', value: gone.balance, ...pick(gone, ['payment', 'cadence', 'apr', 'rateType', 'consequence', 'limit']) } : null
      if (debt || plain) {
        next.pending = [...(next.pending ?? []), { id: `removed.${gone.id}`, domain: 'debts', quote: null, certainty: null, checks: [], sameAs: null, source: 'question', at: meta.at ?? null, ask: `What should happen to what ${gone.label ?? 'this card'} carries?`,
          options: [
            debt ? { key: 'keep', label: 'Keep it as a plain debt', domain: 'debts', targetId: debt.id, data: { cardId: null } } : { key: 'keep', label: 'Keep it as a plain debt', domain: 'debts', data: plain, create: true },
            debt ? { key: 'remove', label: 'Remove its debt too', removes: { domain: 'debts', id: debt.id } } : { key: 'remove', label: 'Remove its debt too', data: null },
          ].map(opt) }]
      }
    }
    // Removing a card's debt while the card stays: nothing is re-created from the card silently; its balance is asked again.
    if (target.domain === 'debts' && gone?.cardId) {
      next.cards = (next.cards ?? []).map((k: Loose) => (k.id === gone.cardId ? (({ balance, ...rest }) => rest)(k) : k))
      next.answered = (next.answered ?? []).filter((x: Loose) => x !== `card.balance:${gone.cardId}`)
    }
    next.rejected = [...(next.rejected ?? []), entry]
    next.answered = [...new Set([...(next.answered ?? []), questionId])]
    return next
  }
  // A fact that names the record it changes (`link`): that record is updated directly (D40: which costs go on a card).
  if (facts.some((f: Loose) => f?.link)) {
    let next = structuredClone(profile)
    for (const f of facts.filter((x: Loose) => x?.link)) next[f.domain] = (next[f.domain] ?? []).map((e: Loose) => (e.id === f.link ? Object.fromEntries(Object.entries<Loose>({ ...e, ...f.data }).filter(([, x]) => x !== null)) : e))
    const rest = facts.filter((x: Loose) => !x?.link)
    if (rest.length) next = answerRaw(next, questionId, rest, meta)
    next.answered = [...new Set([...(next.answered ?? []), questionId])]
    return next
  }
  // A question that names its period ("in a month") gives that schedule to an answer that carries none.
  const implied = (QUESTION_CADENCE as Loose)[questionId]
  const withCadence = (f: Loose) => (implied && (f.domain === 'spend' || f.domain === 'incomes') && f.data && !f.data.cadence && !(target && target.domain === f.domain) ? { ...f, data: { ...f.data, cadence: implied } } : f)
  // A record made by an answer gets an id that never nests the question's own id.
  const stem = String(questionId).includes(':') ? `${String(questionId).split(':')[0]}-${hash(questionId)}` : questionId
  const proposals = facts.map(withCadence).map((f: Loose, i: Loose) => resolve(profile, [{ id: `${stem}.${i}`, quote: null, ...f }], { guided: true, target: target && target.domain === f.domain ? target.id : null })[0])
  const next = apply(profile, proposals, {}, { ...meta, source: 'question' })
  next.answered = [...new Set([...(next.answered ?? []), questionId])]
  return next
}
