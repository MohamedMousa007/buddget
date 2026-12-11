// What a person fills in to answer each question, so a page can render any question with no knowledge of its family,
// and how those values become facts. Pure. Field kinds: amount, day, date, rate, count, text, choice, list.
// A field may carry `when: { key, is: [...] }`: show it only once the sibling field `key` holds one of those values.
// Each field: { key, kind, label, optional, help?, cur? (amount), options? and multi? (choice), future? (date),
// rows? and suggest? (list: the sub-fields of one row, and suggested row names) }.
import type { Loose } from '../types'
import { STANDING_OPTIONS as STANDING_OPTIONS_ALL, SECURED_OPTIONS as SECURED, SCHEDULE_OPTIONS, SUPPORT_OPTIONS, EVENTS, EVENT_OPTIONS } from './options'
import { packFor } from '../market/packs'
import { CATS } from '../catalog'
import { readNumber } from '../intake/typed'

const RELATIONAL = new Set(['family', 'friend'])
const norm = (s: Loose) => String(s ?? '').trim().toLowerCase().replace(/\s+/g, ' ')

/** What the person owes, as the ranking question shows it: legal risk first, then by id. */
export function owedRefs(profile: Loose) {
  const out = []
  for (const d of profile.debts ?? []) {
    if (!d?.id) continue
    const relational = d.consequence === 'relational' || RELATIONAL.has(d.kind)
    if (relational && !(d.agreed === true && d.payment)) continue
    if (d.paidFrom) continue
    if (!d.payment && d.cadence?.type !== 'once' && !(d.value && d.remaining)) continue
    out.push({ id: d.id, legal: d.consequence === 'legal', names: [d.label, d.creditor, d.label && `${d.label} payment`] })
  }
  for (const g of profile.gameya ?? []) if (g?.id) out.push({ id: g.id, legal: false, names: [g.label] })
  for (const s of [...(profile.spend ?? []), ...(profile.irregular ?? [])]) if (s?.id && ['family.support', 'giving.zakat'].includes(s.cat)) out.push({ id: s.id, legal: false, names: [s.label, s.cat === 'giving.zakat' ? 'Zakat' : 'Family support'] })
  for (const c of [...(profile.cards ?? [])]) if (c?.id && c.type === 'credit' && c.balance && !(profile.debts ?? []).some((d: Loose) => d?.cardId === c.id)) out.push({ id: c.id, legal: false, names: [c.label, `${c.label} payment`] })
  return out.sort((a, b) => Number(b.legal) - Number(a.legal) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))
}

// ---- field builders ----
const amount = (key: Loose, label: Loose, cur: Loose, extra: Loose = {}) => ({ key, kind: 'amount', label, cur, optional: false, ...extra })
const day = (key: Loose, label: Loose, extra: Loose = {}) => ({ key, kind: 'day', label, optional: false, help: 'A day of the month, 1 to 31', ...extra })
const date = (key: Loose, label: Loose, extra: Loose = {}) => ({ key, kind: 'date', label, optional: false, ...extra })
const rate = (key: Loose, label: Loose, extra: Loose = {}) => ({ key, kind: 'rate', label, optional: false, help: 'Percent a year, for example 18', ...extra })
const count = (key: Loose, label: Loose, extra: Loose = {}) => ({ key, kind: 'count', label, optional: false, ...extra })
const text = (key: Loose, label: Loose, extra: Loose = {}) => ({ key, kind: 'text', label, optional: false, ...extra })
const choice = (key: Loose, label: Loose, options: Loose, extra: Loose = {}) => ({ key, kind: 'choice', label, options, multi: false, optional: false, ...extra })
// A row with an amount may carry its own currency (a three-letter code); by default the question's.
const list = (key: Loose, label: Loose, rows: Loose, suggest: Loose = [], extra: Loose = {}) => ({ key, kind: 'list', label, rows: rows.some((r: Loose) => r.kind === 'amount') ? [...rows, { key: 'cur', kind: 'currency', label: 'Currency, if different', optional: true, help: 'A three-letter code such as USD' }] : rows, suggest, optional: false, ...extra })
const opt = (f: Loose) => ({ ...f, optional: true })

const MONTHLY = (d?: Loose) => (d ? { type: 'monthly', day: d } : { type: 'monthly' })
const ANNUAL = (iso: Loose) => ({ type: 'annual', month: Number(iso.slice(5, 7)), day: Number(iso.slice(8, 10)), next: iso })
const money = (amt: Loose, cur: Loose) => ({ amt, cur })
const keyed = (table: Loose, name: Loose, fallback: Loose) => {
  const n = norm(name)
  for (const [words, cat] of table) if (words.some((w: Loose) => n.includes(w))) return cat
  return fallback
}
// Arabic names too: the bill rows show the Arabic name, and an edit stores what is typed (device round 4, finding 19).
const BILLS = [[['electric', 'كهرباء'], 'utilities.electricity'], [['water', 'مياه', 'مية'], 'utilities.water'], [['gas', 'cylinder', 'غاز', 'أنبوبة', 'انبوبة'], 'utilities.gas'], [['internet', 'wifi', 'إنترنت', 'انترنت', 'النت', 'واي فاي'], 'utilities.internet'], [['mobile', 'phone', 'محمول', 'موبايل', 'هاتف', 'تليفون'], 'utilities.mobile']]
// Council (docs/qa/prelaunch/council-taxi-need.md): every way of getting around is a need, a taxi too; ride-hailing
// stays a want only when it is named as lifestyle.
const TRANSPORT = [[['fuel', 'petrol'], 'transport.fuel']]
const PERSONAL = [[['eating', 'restaurant', 'coffee', 'cafe'], 'food.eating_out'], [['cloth'], 'household.clothing'], [['personal', 'pocket', 'care'], 'household.personal_care'], [['gift', 'occasion'], 'family.gifts']]
const CHILDREN = [[['school', 'fees'], 'education.school'], [['tutor', 'lesson'], 'education.tutoring'], [['nursery', 'childcare', 'nanny'], 'family.childcare']]
const KNOWN = [[['school'], 'education.school'], [['car', 'licence', 'license'], 'transport.car_licence'], [['eid', 'gift', 'ramadan'], 'family.gifts'], [['insurance'], 'health.insurance']]
const DEBT_KINDS = [['A bank', 'bank_loan'], ['A card', 'credit_card'], ['A shop or instalment plan', 'installment'], ['Family or a friend', 'family'], ['Someone else', 'other']]
const OFTEN = ['Each month', 'Each year']

/** The record a question is about, from its id. */
function targetOf(profile: Loose, qid: Loose) {
  const rest = String(qid).split(':').slice(1)
  for (const id of [rest.join(':'), rest[0]]) {
    if (!id) continue
    for (const [domain, xs] of Object.entries<Loose>(profile)) if (Array.isArray(xs)) { const rec = xs.find((e) => e?.id === id); if (rec) return { domain, id, rec } }
  }
  return null
}
const byId = (xs: Loose) => [...(xs ?? [])].filter((x) => x?.id).sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))
const nameOf = (r: Loose) => r?.label ?? r?.creditor ?? r?.id ?? 'it'

// ---- spending rows shared by several questions ----
const spendRows = (cur: Loose) => [text('name', 'What it is'), amount('amount', 'Amount', cur), opt(choice('often', 'How often', OFTEN)), opt(date('due', 'Next due date', { future: true, when: { key: 'often', is: ['Each year'] } }))]
function spendFromRows(rows: Loose, table: Loose, fallback: Loose, errors: Loose, key: Loose) {
  const facts: Loose = []
  rows.forEach((r: Loose, i: Loose) => {
    const cat = keyed(table, r.name, fallback)
    const yearly = r.often?.label === 'Each year'
    if (yearly && !r.due) { errors.push({ key: `${key}.${i}.due`, message: 'A yearly cost needs the date it is next due' }); return }
    facts.push({ domain: 'spend', data: { cat, label: r.name, value: r.amount, cadence: yearly ? ANNUAL(r.due) : MONTHLY() } })
  })
  return facts
}

/**
 * The fields of question `q` (an object from nextQuestions, or just { id }) for this profile, and a builder from
 * validated values to facts. Returns { fields, build(values, errors) => facts }.
 */
export function specOf(q: Loose, profile: Loose) {
  const qid = q.id
  const cur = profile.planCur
  // Example words come from the country of residence; elsewhere they name no country's things.
  const pack = packFor(profile.country)
  const ex = pack.examples
  const SAVINGS_KINDS = ex.savingsKinds
  const t: Loose = targetOf(profile, qid)
  const family = qid.split(':')[0]
  // A question about a card's debt writes a debt record linked to the card; the card itself keeps only its own fields.
  // An answer about a record updates that record (a card included: it holds its own debt fields).
  const cardField: Loose = { value: 'balance' }
  const tgt = (data: Loose) => [{ domain: t.domain, data: t.domain === 'cards' ? Object.fromEntries(Object.entries<Loose>(data).map(([k, x]) => [cardField[k] ?? k, x])) : data }]
  const options = (labels: Loose) => q.options ?? labels
  const KARAT_PURITY: Loose = { 24: 1000, 21: 875, 18: 750 }
const S = (fields: Loose, build: Loose) => ({ fields, build })

  // Choices on cards and other option questions go through the answer boundary as { choice }.
  if (family === 'card') {
    const card = (profile.pending ?? []).find((c: Loose) => c.id === qid.slice(5))
    const AMOUNT: Loose = { debts: 'value', accounts: 'balance', goals: 'target', spend: 'value', irregular: 'value', incomes: 'value', gameya: 'contribution' }
    const needs = (card?.options ?? []).some((o: Loose) => o.data && AMOUNT[o.domain ?? card.domain] && !(o.data[AMOUNT[o.domain ?? card.domain]] || o.data.payment))
    // Whatever an option needs comes in the same answer: an amount, the karat of gold given in grams, a due date.
    const goldNoKarat = (card?.options ?? []).some((o: Loose) => o.data && Object.values<Loose>(o.data).some((x: Loose) => x && typeof x === 'object' && typeof x.mg === 'number' && !x.purity))
    const needsDue = (card?.options ?? []).some((o: Loose) => o.data && (o.domain ?? card.domain) === 'irregular' && !o.data.due)
    return S([choice('choice', 'Which is right?', card ? card.options.map((o: Loose) => o.label) : options([])), ...(needs ? [opt(amount('amount', 'Amount, if your answer needs one', cur))] : []), ...(goldNoKarat ? [opt(choice('karat', 'Karat of the gold', ['24 karat', '21 karat', '18 karat']))] : []), ...(needsDue ? [opt(date('due', 'When it is due'))] : [])],
      (v: Loose) => [{ choice: v.choice.label, ...(v.amount ? { amount: v.amount } : {}), ...(v.karat ? { karat: v.karat.label } : {}), ...(v.due ? { due: v.due } : {}) }])
  }
  if (family === 'schedule' || family === 'schedule.check') {
    return S([choice('choice', 'How often is it paid?', SCHEDULE_OPTIONS), opt(day('day', 'Day it is paid', { when: { key: 'choice', is: ['Every month', 'Once a year'] } })), opt(count('month', 'Month it is paid', { help: '1 for January to 12 for December', when: { key: 'choice', is: ['Once a year'] } })), opt(date('date', 'Date it is paid', { when: { key: 'choice', is: ['Just once'] } })), opt(date('anchor', 'Date of one payment', { when: { key: 'choice', is: ['Every week'] } }))],
      (v: Loose, errors: Loose) => {
        const c = v.choice.label
        if (c === 'Every week' && !v.anchor) errors.push({ key: 'anchor', message: 'Give the date of one payment' })
        if (c === 'Once a year' && !(v.month >= 1 && v.month <= 12)) errors.push({ key: 'month', message: 'Give the month, 1 to 12' })
        if (c === 'Just once' && !v.date) errors.push({ key: 'date', message: 'Give the date' })
        return [{ choice: c, ...(v.day ? { day: v.day } : {}), ...(v.month ? { month: v.month } : {}), ...(v.date ? { date: v.date } : {}), ...(v.anchor ? { anchor: v.anchor } : {}) }]
      })
  }
  if (qid === 'debts.rank') {
    const owed = owedRefs(profile)
    const labels = q.options ?? owed.map((o) => o.names.find(Boolean) ?? o.id)
    return S([choice('order', 'Put them in the order you want them paid, first to last', labels, { multi: true, ordered: true })], (v: Loose) => [{ choice: v.order.map((o: Loose) => (owed[o.index] ? owed[o.index].id : o.label)) }])
  }
  if (family === 'debt.standing') {
    const STANDING_OPTIONS = q.options ?? (packFor(profile.country).legalRisk ? STANDING_OPTIONS_ALL : SECURED)
    return S([choice('choice', 'What could happen if it is not paid?', STANDING_OPTIONS, { multi: true, help: 'Choose every one that is true' })], (v: Loose) => {
      const keys = v.choice.map((o: Loose) => o.label)
      const pick = keys.includes(STANDING_OPTIONS_ALL[0]) ? STANDING_OPTIONS_ALL[0] : keys.includes(STANDING_OPTIONS_ALL[1]) ? STANDING_OPTIONS_ALL[1] : STANDING_OPTIONS_ALL[2]
      return [{ choice: pick }]
    })
  }
  if (family === 'debt.security') return S([choice('choice', 'Cheques or a trust receipt?', ['Yes, cheques or a trust receipt', 'No'])], (v: Loose) => [{ choice: v.choice.label }])
  if (family === 'saved.where') return S([choice('choice', 'Which account is it in?', byId(profile.accounts).map((a) => a.label))], (v: Loose) => [{ choice: v.choice.label }])
  if (qid === 'events.coming') return S([choice('choice', 'What is coming up?', EVENT_OPTIONS.filter((e) => e.key !== 'none').map((e) => e.label), { multi: true })], (v: Loose) => [{ choice: v.choice.map((o: Loose) => o.label) }])
  if (family === 'support.covers') return S([choice('choice', 'What it pays for', SUPPORT_OPTIONS.filter((o) => o.key !== 'none').map((o) => o.label), { multi: true })], (v: Loose) => [{ choice: v.choice.map((o: Loose) => o.label) }])
  if (family === 'support.overlap') return S([choice('choice', 'Is it the same money?', ['Extra, on top of what I send', 'Already paid out of what I send'])], (v: Loose) => [{ choice: v.choice.label }])
  if (family === 'allowance.overlap') {
    return S([choice('choice', 'Is it extra?', ['Extra, on top of the allowance', 'Part of the allowance: remove the line'])], (v: Loose) => (v.choice.index === 1 ? [{ domain: 'spend', remove: true }] : [{ domain: 'spend', data: { cat: t?.rec?.cat, value: t?.rec?.value } }]))
  }
  if (qid === 'allowance.covers') {
    const labels = ['Groceries', 'Household supplies', 'Children', 'Personal spending']
    const keys = ['groceries', 'supplies', 'children', 'personal']
    return S([choice('choice', 'What it pays for', labels, { multi: true })], (v: Loose) => [{ domain: 'set', path: 'household.allowanceCovers', data: v.choice.map((o: Loose) => keys[o.index]) }])
  }
  if (qid === 'housing.status') {
    const labels = ['Rented', 'My own home, fully paid', 'My own home, still paying', 'With family', 'Provided by work']
    const keys = ['rent', 'own_paid', 'own_paying', 'family', 'work']
    return S([choice('choice', 'Where you live', labels)], (v: Loose) => [{ domain: 'set', path: 'housing', data: { status: keys[v.choice.index] } }])
  }
  if (family === 'date.when' || family === 'goal.when') {
    const key = family === 'goal.when' ? 'deadline' : 'due'
    return S([date('date', family === 'goal.when' ? 'By when' : 'When it is due', { future: true })], (v: Loose) => [...tgt({ [key]: v.date }), { domain: 'answered', data: qid }])
  }
  if (family === 'goal.price') {
    return S([choice('choice', 'What is the amount?', ['What I need to save', 'The full price']), opt(amount('amount', 'What you need to save toward it', cur, { when: { key: 'choice', is: ['The full price'] } }))],
      (v: Loose) => (v.choice.index === 1 && v.amount ? [...tgt({ target: v.amount, price: t.rec?.target }), { domain: 'answered', data: qid }] : [{ domain: 'answered', data: qid }]))
  }
  if (family === 'payments') {
    const rec = t.rec
    return S([choice('choice', 'Is it the whole year?', ['The whole year', 'One payment of several']), count('count', 'How many payments in a year'), opt(text('months', 'Months they are paid, as numbers (for example 2, 9)'))], (v: Loose, errors: Loose) => {
      const [y, m0, d] = String(rec?.due ?? '').split('-').map(Number)
      const said = [...new Set(String(v.months ?? '').split(/[^0-9]+/).filter(Boolean).map(Number))].filter((m) => m >= 1 && m <= 12).sort((a, b) => a - b)
      // Months not given: spaced evenly from the month already held, and the record is marked so the dates are asked.
      const months = said.length ? said : Array.from({ length: Math.max(1, Math.min(12, v.count)) }, (_, k) => ((m0 - 1 + Math.round((k * 12) / v.count)) % 12) + 1).sort((a, b) => a - b)
      // The months named are the payments, when they disagree with the count given.
      if (!rec?.value || !rec.due || months.length === 0) { errors?.push({ key: 'months', message: 'Give one month (1 to 12) for each payment' }); return [] }
      const dueOf = (m: Loose) => `${m >= m0 ? y : y + 1}-${String(m).padStart(2, '0')}-${String(Math.min(d, 28 + (m === 2 ? 0 : 2))).padStart(2, '0')}`
      // Whole year: the total split evenly (in hundredths, the rest on the first); one of several: each pays the amount.
      const cents = Math.round(rec.value.amt * 100)
      const each = (k: Loose) => (v.choice.index === 1 ? rec.value.amt : (Math.floor(cents / months.length) + (k === 0 ? cents % months.length : 0)) / 100)
      const payments = months.map((m, k) => ({ due: dueOf(m), value: { amt: each(k), cur: rec.value.cur } })).sort((a, b) => (a.due < b.due ? -1 : a.due > b.due ? 1 : 0))
      return tgt({ payments, ...(said.length ? {} : { monthsAssumed: true }) })
    })
  }
  if (family === 'card.inFull') return S([choice('choice', 'Paid in full each month?', ['Yes', 'No', 'Not sure']), opt(amount('payment', 'What you pay on it each month', cur, { when: { key: 'choice', is: ['No'] } }))], (v: Loose) => tgt({ paysInFull: ['yes', 'no', 'not_sure'][v.choice.index], ...(v.payment && v.choice.index === 1 ? { payment: v.payment } : {}) }))
  if (family === 'card.costs') {
    const rows = (profile.spend ?? []).filter((x: Loose) => x?.id).sort((a: Loose, b: Loose) => (a.id < b.id ? -1 : 1))
    const labels = [...rows.map((x: Loose) => x.label ?? CATS[x.cat]?.label ?? x.cat), 'None of them']
    return S([choice('choice', 'Costs that go on this card', labels, { multi: true })], (v: Loose) => {
      const picked = v.choice.filter((o: Loose) => o.index < rows.length).map((o: Loose) => rows[o.index].id)
      return [...rows.filter((x: Loose) => picked.includes(x.id) || x.paidBy === t.id).map((x: Loose) => ({ domain: 'spend', link: x.id, data: { paidBy: picked.includes(x.id) ? t.id : null } })), { domain: 'answered', data: qid }]
    })
  }
  if (family === 'card.due') return S([day('day', 'Day the payment is due')], (v: Loose) => tgt({ dueDay: v.day }))
  if (family === 'mentioned') {
    const r = (profile.rejected ?? []).find((x: Loose) => x.id === qid.slice(10))
    const gold = r?.data && Object.values<Loose>(r.data).some((x: Loose) => x && typeof x === 'object' && typeof x.mg === 'number')
    const AMT = (<Record<string, string>>{ incomes: 'value', spend: 'value', irregular: 'value', debts: 'value', goals: 'target', accounts: 'balance', gameya: 'contribution' })[r?.domain] ?? 'value'
    const timed = ['incomes', 'spend'].includes(r?.domain)
    return S([choice('choice', 'Is it part of your money?', ['Yes, add it', 'No, leave it out']), opt(amount('amount', gold ? 'Grams' : 'Amount', cur, { when: { key: 'choice', is: ['Yes, add it'] } })), ...(timed ? [opt(choice('often', 'How often', ['Every month', 'Once a year'], { when: { key: 'choice', is: ['Yes, add it'] } })), opt(count('month', 'Month, if once a year', { help: '1 for January to 12 for December', when: { key: 'often', is: ['Once a year'] } }))] : [])], (v: Loose) => {
      if (v.choice.index === 1 || !r) return [{ domain: 'answered', data: qid }]
      const value = v.amount ? (gold ? { ...r.data[AMT], mg: Math.round(v.amount.amt * 1000) } : v.amount) : r.data[AMT]
      const cadence = !timed ? undefined : v.often?.index === 1 ? { type: 'annual', ...(v.month ? { month: v.month } : {}) } : v.often ? { type: 'monthly' } : r.data.cadence
      return [{ domain: r.domain, data: { ...r.data, [AMT]: value, ...(cadence ? { cadence } : {}) } }, { domain: 'answered', data: qid }]
    })
  }
  if (qid === 'income.slowTogether') return S([choice('choice', 'Do your slow months come at the same time?', ['Yes', 'No', 'Not sure'])], (v: Loose) => [{ domain: 'set', path: 'household.slowTogether', data: ['yes', 'no', 'not_sure'][v.choice.index] }])
  if (qid === 'housing.paid') return S([choice('choice', 'Is it paid?', ['Fully paid', 'Instalments left'])], (v: Loose) => [{ domain: 'set', path: 'housing', data: { status: v.choice.index === 0 ? 'own_paid' : 'own_paying' } }])
  if (qid === 'housing.cost') {
    const rent = profile.housing?.status === 'rent'
    return S([amount('amount', rent ? 'Rent each month' : 'Home instalment each month', cur), day('day', 'Day it is due')], (v: Loose) => [{ domain: 'spend', data: { cat: rent ? 'housing.rent' : 'housing.mortgage', value: v.amount, cadence: MONTHLY(v.day) } }])
  }
  if (qid === 'household.size') {
    const kids = profile.household?.children === undefined
    return S([choice('adults', 'Adults, including you', ['Just me', 'Two', 'Three', 'Four', 'Five or more']), ...(kids ? [choice('children', 'Children', ['None', 'One', 'Two', 'Three', 'Four', 'Five or more'])] : [])], (v: Loose) => [
      { domain: 'set', path: 'household.adults', data: v.adults.index + 1 },
      ...(kids ? [{ domain: 'set', path: 'household.children', data: Array.from({ length: v.children.index }, () => ({})) }] : []),
    ])
  }
  if (qid === 'household.partner') {
    const labels = ['Yes, and we share costs', 'Yes, kept separate', 'No, not working at the moment']
    return S([choice('choice', 'Does your partner earn?', labels)], (v: Loose) => [{ domain: 'set', path: 'household.partner', data: { earns: v.choice.index < 2, shares: v.choice.index === 0 } }])
  }
  if (qid === 'car.owned') return S([choice('choice', 'Do you have a car?', ['Yes', 'No'])], (v: Loose) => [{ domain: 'set', path: 'car', data: { owned: v.choice.index === 0 } }])
  if (qid === 'car.instalment') return S([choice('choice', 'Is the car paid off?', ['Paid off', 'Instalments left'])], (v: Loose) => [{ domain: 'set', path: 'car', data: { owned: true, financed: v.choice.index === 1 } }])
  if (qid === 'car.fuel') return S([amount('amount', 'Fuel each month', cur)], (v: Loose) => [{ domain: 'spend', data: { cat: 'transport.fuel', value: v.amount, cadence: MONTHLY() } }])
  // Council rule 13: servicing is paid each month by some and once a year by others; the person says which.
  if (qid === 'car.car_service') {
    return S([amount('amount', 'Amount', cur), choice('often', 'How often', OFTEN), opt(date('due', 'When it is next due', { future: true, when: { key: 'often', is: ['Each year'] } }))], (v: Loose, errors: Loose) => {
      if (v.often.index === 0) return [{ domain: 'spend', data: { cat: 'transport.car_service', value: v.amount, cadence: MONTHLY() } }]
      if (!v.due) { errors.push({ key: 'due', message: 'A yearly cost needs the date it is next due' }); return [] }
      return [{ domain: 'spend', data: { cat: 'transport.car_service', value: v.amount, cadence: ANNUAL(v.due) } }]
    })
  }
  if (['car.car_service', 'car.car_licence', 'car.car_insurance'].includes(qid)) {
    const cat = `transport.${qid.slice(4)}`
    return S([amount('amount', 'Cost each year', cur), date('due', 'When it is next due', { future: true })], (v: Loose) => [{ domain: 'spend', data: { cat, value: v.amount, cadence: ANNUAL(v.due) } }])
  }
  if (qid === 'food.groceries') return S([amount('amount', 'Food and groceries each month', cur)], (v: Loose) => [{ domain: 'spend', data: { cat: 'food.groceries', value: v.amount, cadence: MONTHLY() } }])
  if (qid === 'household.allowance') return S([amount('amount', 'Amount you give each month', cur)], (v: Loose) => [{ domain: 'spend', data: { cat: 'family.allowance', value: v.amount, cadence: MONTHLY() } }])
  if (qid === 'health.any') return S([amount('amount', 'Medicine and doctors each month', cur), opt(text('name', 'What it is for'))], (v: Loose) => [{ domain: 'spend', data: { cat: 'health.medication', ...(v.name ? { label: v.name } : {}), value: v.amount, cadence: MONTHLY() } }])
  if (qid === 'utilities.bills' || qid === 'bills.other') {
    // "Any other small bills?" leaves out the bills already answered (iOS round 13b, finding 7).
    const had = new Set((profile.spend ?? []).map((x: Loose) => x?.cat))
    const bills = ['Electricity', 'Water', 'Gas', 'Internet', 'Mobile'].filter((b) => qid === 'utilities.bills' || !had.has(keyed(BILLS, b, null)))
    return S([list('bills', 'Your bills', [text('name', 'Bill'), amount('amount', 'Amount each month', cur)], bills)], (v: Loose) => v.bills.map((r: Loose) => ({ domain: 'spend', data: { cat: keyed(BILLS, r.name, 'household.supplies'), label: r.name, value: r.amount, cadence: MONTHLY() } })))
  }
  if (qid === 'subs.any') return S([list('subs', 'Your subscriptions', [text('name', 'Subscription'), amount('amount', 'Amount each month', cur)], ['Video streaming', 'Music', 'Gym', 'Cloud storage'])], (v: Loose) => v.subs.map((r: Loose) => ({ domain: 'spend', data: { cat: 'subscriptions.item', label: r.name, value: r.amount, cadence: MONTHLY() } })))
  if (qid === 'transport.any') return S([list('rides', 'How you get around', [text('name', 'Way of getting around'), amount('amount', 'Amount each month', cur)], ex.transport)], (v: Loose) => v.rides.map((r: Loose) => ({ domain: 'spend', data: { cat: keyed(TRANSPORT, r.name, 'transport.public'), label: r.name, value: r.amount, cadence: MONTHLY() } })))
  if (qid === 'personal.any' || qid === 'lifestyle') return S([list('items', 'What you spend on', spendRows(cur), ['Eating out', 'Clothes', 'Going out', 'Personal care', 'Pocket money'])], (v: Loose, errors: Loose) => spendFromRows(v.items, PERSONAL, 'leisure.entertainment', errors, 'items'))
  if (qid === 'children.costs') return S([list('items', 'Costs for the children', spendRows(cur), ['School fees', 'Tutoring', 'Childcare', 'Clothes and things'])], (v: Loose, errors: Loose) => spendFromRows(v.items, CHILDREN, 'family.children', errors, 'items'))
  if (qid === 'support.family') return S([list('people', 'Who you support', [text('name', 'Who'), amount('amount', 'Amount each month', cur), opt(day('day', 'Day you send it'))], ['Parents'])], (v: Loose) => v.people.map((r: Loose) => ({ domain: 'spend', data: { cat: 'family.support', label: `Support to ${r.name}`, value: r.amount, cadence: MONTHLY(r.day) } })))
  if (qid === 'debts.any' || family === 'debts.more' || qid === 'debt.more') {
    return S([list('debts', 'Who you owe', [choice('who', 'Who it is', DEBT_KINDS.map(([l]) => l)), text('name', 'Name'), amount('owed', 'How much is left to pay', cur), opt(amount('payment', 'Payment each month', cur)), opt(day('day', 'Day it is due'))], [])],
      (v: Loose) => v.debts.map((r: Loose) => ({ domain: 'debts', data: { label: r.name, creditor: r.name, kind: DEBT_KINDS[r.who.index][1], value: r.owed, ...(r.payment ? { payment: r.payment, cadence: MONTHLY(r.day) } : {}) } })))
  }
  if (qid === 'owed.to.you') return S([list('people', 'Who owes you', [text('name', 'Who'), amount('amount', 'How much', cur), opt(date('when', 'When you expect it', { future: true }))], [])], (v: Loose) => v.people.map((r: Loose) => ({ domain: 'accounts', data: { label: `Owed by ${r.name}`, type: 'receivable', role: 'store', balance: r.amount, owedBy: r.name, ...(r.when ? { expectedBy: r.when } : {}) } })))
  if (qid === 'cash.now') return S([amount('amount', 'In your current account and cash now', cur, { help: '0 if there is nothing' })], (v: Loose) => [{ domain: 'accounts', data: { label: 'Current account and cash', type: 'bank', role: 'spending', balance: v.amount } }])
  if (qid === 'stock.any') return S([amount('amount', 'What the goods would sell for', cur)], (v: Loose) => [{ domain: 'accounts', data: { label: 'Goods for sale', type: 'stock', role: 'store', balance: v.amount } }])
  if (qid === 'savings.any') {
    return S([list('savings', 'Money put aside', [choice('kind', 'Kind', SAVINGS_KINDS), opt(text('name', 'Name')), amount('amount', 'Amount', cur, { help: 'For gold, the number of grams' }), ...(pack.noLocalGold ? [] : [opt(choice('karat', 'Karat, for gold', ['24 karat', '21 karat', '18 karat'], { when: { key: 'kind', is: [SAVINGS_KINDS[3]] } }))])], [])],
      (v: Loose) => v.savings.map((r: Loose, i: Loose) => {
        const k = r.kind.index
        const label = r.name || SAVINGS_KINDS[k]
        if (k === 3) return { domain: 'accounts', data: { label, type: 'gold', role: 'store', balance: { mg: Math.round(r.amount.amt * 1000), purity: r.karat ? KARAT_PURITY[parseInt(r.karat.label, 10)] : ex.goldPurity } } }
        return { domain: 'accounts', data: { label, type: ['savings', 'certificate', 'cash'][k], role: k === 2 ? 'spending' : 'savings', balance: r.amount } }
      }))
  }
  if (qid === 'gameya.any') return S([amount('contribution', 'What you pay in each month', cur), day('day', 'Day you pay'), opt(amount('payout', 'What you will collect', cur)), opt(date('payoutDate', 'When you collect'))], (v: Loose) => [{ domain: 'gameya', data: { label: "Gam'eya", contribution: v.contribution, cadence: MONTHLY(v.day), ...(v.payout ? { payout: v.payout } : {}), ...(v.payoutDate ? { payoutDate: v.payoutDate } : {}) } }])
  if (qid === 'income.any') {
    const often = ['Every month', 'Every week', 'Twice a month', 'It varies']
    return S([list('incomes', 'Money coming in', [text('name', 'What it is'), amount('amount', 'Amount each time', cur), choice('often', 'How often', often), opt(day('day', 'Day it arrives')), opt(day('day2', 'Second day, if twice a month')), opt(date('next', 'Next pay date, if every week'))], ['Salary'])],
      (v: Loose, errors: Loose) => v.incomes.flatMap((r: Loose, i: Loose) => {
        const o = r.often.index
        if (o === 1 && !r.next) { errors.push({ key: `incomes.${i}.next`, message: 'Give the next pay date' }); return [] }
        if (o === 2 && !(r.day && r.day2)) { errors.push({ key: `incomes.${i}.day2`, message: 'Give both days of the month' }); return [] }
        const cadence = o === 0 ? MONTHLY(r.day) : o === 1 ? { type: 'weekly', anchor: r.next } : o === 2 ? { type: 'semimonthly', days: [r.day, r.day2] } : { type: 'irregular' }
        return [{ domain: 'incomes', data: { label: r.name, value: r.amount, cadence, net: true, stability: o === 3 ? 'variable' : 'fixed' } }]
      }))
  }
  if (qid === 'irregular.any') {
    const kinds = ['School', 'Car', 'Eid and gifts', 'Insurance', 'Other']
    // A car cost is suggested only to a car owner whose car costs are not yet entered (iOS rounds 13 and 13b).
    const carCosts = [...(profile.spend ?? []), ...(profile.irregular ?? [])].some((x: Loose) => /^transport\.car_(licence|insurance)$/.test(x?.cat ?? ''))
    const suggest = ex.irregular.filter((x: string) => !/\bcar\b/i.test(x) || (profile.car?.owned && !carCosts))
    return S([list('costs', 'Big costs once or twice a year', [text('name', 'What it is'), amount('amount', 'Amount', cur), date('due', 'When it is next due', { future: true })], suggest)],
      (v: Loose) => v.costs.map((r: Loose) => ({ domain: 'irregular', data: { cat: keyed(KNOWN, r.name, 'household.supplies'), label: r.name, value: r.amount, due: r.due } })))
  }
  if (qid === 'goals.any') return S([list('goals', 'What you are saving toward', [text('name', 'Goal'), amount('amount', 'Roughly how much it needs', cur), opt(date('by', 'By when', { future: true }))], [])], (v: Loose) => v.goals.map((r: Loose, i: Loose) => ({ domain: 'goals', data: { label: r.name, target: r.amount, ...(r.by ? { deadline: r.by } : {}), priority: i + 1 } })))
  if (qid === 'goals.order') {
    const goals = byId(profile.goals).filter((g) => g?.label)
    return S([choice('order', 'Most important first', goals.map((g) => g.label), { multi: true, ordered: true })], (v: Loose) => v.order.map((o: Loose, i: Loose) => ({ domain: 'goals', data: { label: o.label, priority: i + 1 } })))
  }
  if (qid === 'savings.rate') return S([rate('rate', 'What your savings earn')], (v: Loose) => [{ domain: 'set', path: 'prefs.savingsRate', data: v.rate }])
  if (family === 'event.details') {
    const e = EVENTS[qid.slice(14)]
    if (e?.domain === 'incomes') return S([amount('amount', 'Pay each month', cur), date('from', 'When it starts', { future: true })], (v: Loose) => [{ domain: 'incomes', data: { label: 'New job', value: v.amount, cadence: MONTHLY(Number(v.from.slice(8, 10))), net: true, stability: 'fixed' } }])
    if (e?.domain === 'goals') return S([amount('amount', 'Roughly what it will cost', cur), date('when', 'When it is', { future: true })], (v: Loose) => [{ domain: 'goals', data: { label: e.label.replace(/^A (.)/, (_: Loose, c: Loose) => c.toUpperCase()), target: v.amount, deadline: v.when } }])
    return S([amount('amount', 'Roughly what it will cost', cur), date('when', 'When it is due', { future: true })], (v: Loose) => [{ domain: 'irregular', data: { cat: e?.cat ?? 'household.supplies', label: e ? e.label.replace(/^A (.)/, (_: Loose, c: Loose) => c.toUpperCase()) : 'Upcoming event', value: v.amount, due: v.when } }])
  }

  // Questions about one record.
  if (!t) return S([], () => [])
  const rec = t.rec
  const rcur = (rec.value ?? rec.payment ?? rec.target ?? rec.balance ?? rec.contribution)?.cur ?? cur
  if (family === 'due') return S([day('day', `Day ${nameOf(rec)} is due`)], (v: Loose) => tgt(t.domain === 'spend' ? { cat: rec.cat, cadence: MONTHLY(v.day) } : { cadence: MONTHLY(v.day) }))
  if (family === 'debt.balance') return S([amount('amount', 'Still owed', rcur)], (v: Loose) => tgt({ value: v.amount }))
  if (family === 'debt.payment') return S([amount('amount', 'Payment each month', rcur), day('day', 'Day it is due')], (v: Loose) => tgt({ payment: v.amount, cadence: MONTHLY(v.day) }))
  if (family === 'debt.apr' || family === 'debt.rate') return S([rate('rate', 'Interest rate'), opt(choice('type', 'How it is quoted', ['On the balance left', 'Flat'], { help: 'A flat rate is charged on the whole amount borrowed for its whole life' })), ...(family === 'debt.rate' ? [opt(amount('payment', 'Payment each month', rcur))] : [])], (v: Loose) => tgt({ apr: v.rate, ...(v.type ? { rateType: v.type.index === 1 ? 'flat' : 'reducing' } : {}), ...(v.payment ? { payment: v.payment } : {}) }))
  if (family === 'debt.flat') return S([opt(amount('borrowed', 'What you borrowed', rcur)), opt(count('left', 'Payments left'))], (v: Loose) => tgt({ ...(v.borrowed ? { value: v.borrowed } : {}), ...(v.left !== undefined ? { remaining: v.left } : {}) }))
  // Only the date: whether a schedule was agreed stays the record's own answer, so turning it on later is not undone here.
  if (family === 'debt.expectation') return S([date('when', 'When they expect it back', { future: true })], (v: Loose) => tgt({ expectedBy: v.when }))
  if (family === 'gameya.payout') return S([amount('payout', 'What you will collect', rcur), date('when', 'When you collect')], (v: Loose) => tgt({ payout: v.payout, payoutDate: v.when }))
  if (family === 'income.low') return S([amount('amount', 'In a slow month', rcur)], (v: Loose) => tgt({ low: v.amount }))
  if (family === 'income.window') {
    const yes = { when: { key: 'choice', is: ['Yes'] } }
    return S([choice('choice', 'Is there a range of days?', ['Yes', 'No']), opt(day('from', 'First day', yes)), opt(day('to', 'Last day', yes))], (v: Loose, errors: Loose) => {
      if (v.choice.index === 1) return [{ domain: 'answered', data: qid }]
      if (!v.from || !v.to) { errors.push({ key: v.from ? 'to' : 'from', message: 'Give the first and the last day' }); return [] }
      if (v.from > v.to) { errors.push({ key: 'to', message: 'The last day cannot come before the first' }); return [] }
      return tgt({ cadence: { type: 'monthly', window: [v.from, v.to] } })
    })
  }
  if (family === 'support.relies') return S([choice('choice', 'Would they rely on it?', ['Yes', 'No'])], (v: Loose) => tgt({ relies: v.choice.index === 0 }))
  if (family === 'income.net') return S([choice('choice', 'Is it what reaches you?', ['Yes, after tax and insurance', 'No, it is before deductions'])], (v: Loose) => tgt({ net: v.choice.index === 0 }))
  if (family === 'goal.details') return S([opt(amount('amount', 'Roughly how much it needs', rcur)), opt(date('by', 'By when', { future: true }))], (v: Loose) => tgt({ ...(v.amount ? { target: v.amount } : {}), ...(v.by ? { deadline: v.by } : {}) }))
  if (family === 'goal.past') return S([date('by', 'New date', { future: true })], (v: Loose) => tgt({ deadline: v.by }))
  if (family === 'goal.indexed') return S([choice('choice', 'Will the price rise?', ['It rises with prices', 'The price is fixed'])], (v: Loose) => tgt({ indexed: v.choice.index === 0 }))
  if (family === 'goal.earmark') {
    const accs = byId(profile.accounts).filter((a) => a.role === 'savings')
    return S([amount('amount', 'Already put aside', rcur), choice('account', 'In which account', accs.map((a) => a.label))], (v: Loose) => tgt({ saved: v.amount, heldIn: accs[v.account.index]?.id }))
  }
  if (family === 'account.overdraft') return S([amount('limit', 'Overdraft limit', rcur), opt(rate('rate', 'Interest on the overdraft'))], (v: Loose) => tgt({ overdraftLimit: v.limit, ...(v.rate !== undefined ? { overdraftApr: v.rate } : {}) }))
  if (family === 'card.balance') return S([amount('balance', 'Owed on it now', rcur, { help: '0 if it is paid in full each month' }), opt(amount('limit', 'Its limit', rcur)), opt(rate('rate', 'Its interest rate'))], (v: Loose) => tgt({ balance: v.balance, ...(v.limit ? { limit: v.limit } : {}), ...(v.rate !== undefined ? { apr: v.rate } : {}) }))
  if (family === 'account.matures') return S([date('when', 'When it matures', { future: true }), opt(amount('amount', 'What it pays then', rcur))], (v: Loose) => tgt({ maturesOn: v.when, ...(v.amount ? { maturityValue: v.amount } : {}) }))
  if (family === 'known.past') return S([choice('choice', 'Where it stands', ['It has been paid', 'It has a new date']), opt(date('due', 'New date', { future: true, when: { key: 'choice', is: ['It has a new date'] } }))], (v: Loose, errors: Loose) => {
    if (v.choice.index === 0) return [{ domain: t.domain, remove: true }]
    if (!v.due) { errors.push({ key: 'due', message: 'Give the new date' }); return [] }
    return tgt({ due: v.due })
  })
  if (family === 'estimate.confirm' || family === 'plausible' || family === 'line.twice') return S([amount('amount', family === 'line.twice' ? 'The right amount' : 'What you actually pay', rcur)], (v: Loose) => tgt({ ...(rec.cat ? { cat: rec.cat } : {}), value: v.amount }))
  if (family === 'fix') {
    const field = t.domain === 'accounts' ? 'balance' : t.domain === 'goals' ? 'target' : t.domain === 'gameya' ? 'contribution' : 'value'
    return S([opt(amount('amount', 'The right amount', rcur)), opt(choice('remove', 'Or', ['It is already counted: remove it']))], (v: Loose) => (v.remove ? [{ domain: t.domain, remove: true }] : tgt({ ...(rec.cat ? { cat: rec.cat } : {}), ...(rec.label ? { label: rec.label } : {}), [field]: v.amount })))
  }
  return S([], () => [])
}

export const fieldsFor = (q: Loose, profile: Loose) => specOf(q, profile).fields

// ---- reading what was typed ----
const empty = (x: Loose) => x === undefined || x === null || (typeof x === 'string' && x.trim() === '') || (Array.isArray(x) && x.length === 0)
const isDate = (s: Loose) => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && new Date(`${s}T00:00:00Z`).toISOString().slice(0, 10) === s

/** One field's value, read and checked. Returns { value } or { message }. */
function read(f: Loose, raw: Loose, asOf: Loose) {
  if (f.kind === 'amount') {
    const n = readNumber(raw)
    if (n === null || n < 0) return { message: 'Type the amount as a number' }
    return { value: money(n, f.cur) }
  }
  if (f.kind === 'day') { const n: Loose = readNumber(typeof raw === 'number' ? raw : String(raw)); return Number.isInteger(n) && n >= 1 && n <= 31 ? { value: n } : { message: 'Type a day of the month from 1 to 31' } }
  if (f.kind === 'count') { const n: Loose = readNumber(typeof raw === 'number' ? raw : String(raw)); return Number.isInteger(n) && n >= 0 ? { value: n } : { message: 'Type a whole number' } }
  if (f.kind === 'rate') { const n = readNumber(String(raw).replace(/[%٪]/g, '')); return n !== null && n >= 0 && n <= 200 ? { value: n } : { message: 'Type the rate as a percent a year, for example 18' } }
  if (f.kind === 'date') {
    if (!isDate(raw)) return { message: 'Choose a date' }
    if (f.future && raw <= asOf) return { message: 'Choose a date after today' }
    return { value: raw }
  }
  if (f.kind === 'text') return typeof raw === 'string' && raw.trim() ? { value: raw.trim() } : { message: 'Type a name' }
  if (f.kind === 'currency') { const c = String(raw).trim().toUpperCase(); return /^[A-Z]{3}$/.test(c) ? { value: c } : { message: 'Type the currency as a three-letter code, for example USD' } }
  if (f.kind === 'choice') {
    const one = (x: Loose) => {
      const i = typeof x === 'number' ? x - 1 : /^\d+$/.test(String(x).trim()) ? Number(x) - 1 : f.options.findIndex((o: Loose) => norm(o) === norm(x))
      return i >= 0 && i < f.options.length ? { index: i, label: f.options[i] } : null
    }
    const xs = f.multi ? [].concat(raw) : [raw]
    if (!f.multi && Array.isArray(raw)) return { message: 'Choose one' }
    const got = xs.map(one)
    if (got.some((g) => !g)) return { message: `Choose from: ${f.options.join(', ')}` }
    return { value: f.multi ? got : got[0] }
  }
  return { message: 'This answer cannot be read' }
}

/**
 * Values typed for a question -> facts. Returns { facts } or { errors: [{ key, message }] }. Empty optional fields are
 * left out; every field empty is an error, so a blank form is never a silent "no effect".
 */
export function factsFromFields(q: Loose, profile: Loose, values: Loose, asOf: Loose) {
  const spec = specOf(q, profile)
  const errors = []
  if (!spec.fields.length) return { errors: [{ key: null, message: 'This question has nothing to fill in; choose None, Not sure or Later' }] }
  const v = values && typeof values === 'object' && !Array.isArray(values) ? values : {}
  if (spec.fields.every((f: Loose) => empty(v[f.key]))) return { errors: [{ key: null, message: 'Fill in at least one, or choose None' }] }
  const out: Loose = {}
  // A field whose `when` is not met is not on screen: whatever was typed in it earlier is dropped, never judged.
  const off = (fl: Loose, vals: Loose) => fl.when && !fl.when.is.includes(vals?.[fl.when.key])
  for (const f of spec.fields) {
    if (off(f, v)) continue
    const raw = v[f.key]
    if (empty(raw)) { if (!f.optional) errors.push({ key: f.key, message: f.kind === 'list' ? 'Add at least one row' : `Fill in "${f.label}"` }); continue }
    if (f.kind === 'list') {
      if (!Array.isArray(raw)) { errors.push({ key: f.key, message: 'Add the rows as a list' }); continue }
      out[f.key] = raw.map((row, i) => {
        const r: Loose = {}
        for (const sf of f.rows) {
          if (off(sf, row)) continue
          const x = row?.[sf.key]
          if (empty(x)) { if (!sf.optional) errors.push({ key: `${f.key}.${i}.${sf.key}`, message: `Fill in "${sf.label}"` }); continue }
          const got = read(sf, x, asOf)
          if (got.message) errors.push({ key: `${f.key}.${i}.${sf.key}`, message: got.message })
          else r[sf.key] = got.value
        }
        if (r.cur) for (const sf of f.rows) if (sf.kind === 'amount' && r[sf.key]) r[sf.key] = { ...r[sf.key], cur: r.cur }
        return r
      })
      continue
    }
    const got = read(f, raw, asOf)
    if (got.message) errors.push({ key: f.key, message: got.message })
    else out[f.key] = got.value
  }
  if (errors.length) return { errors }
  const facts = spec.build(out, errors)
  return errors.length ? { errors } : { facts }
}
