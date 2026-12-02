// Display-only additions for the page. Invented, like everything in data/personas.js, and kept out of that file so
// `node check.mjs` cannot move. Dina exists to show three cards no other person produces from real engine output:
// a spoken amount that needs its own tap, a card whose amount is not in the words, and "this looks low for a
// household like yours" (raised only through an invented range, labelled as such on the About tab).
import { PERSONAS as BASE } from './data/personas.js'
import { REFERENCE } from './engine/reference.js'

const AT = '2026-12-01'
const E = (amt) => ({ amt, cur: 'EGP' })
const tapped = { source: 'question', status: 'confirmed', at: AT }
const monthly = (day) => (day ? { type: 'monthly', day } : { type: 'monthly' })
const spend = (cat, value, cadence = monthly(), extra = {}) => ({ domain: 'spend', data: { cat, value, cadence, ...extra } })
const set = (path, data) => ({ domain: 'set', path, data })

/** An invented range, marked verified only so the demo can show the card. Never shipped. */
export const DEMO_REFERENCE = [{ ...REFERENCE[0], verified: true, src: 'Invented for this demonstration: not a verified range' }]

const dina = {
  id: 'dina',
  name: 'Dina',
  blurb: 'Invented for this page only. Says one amount in words, is heard wrong once, repeats her salary, and gives a food figure the demo range calls low.',
  invented: true,
  reference: DEMO_REFERENCE,
  base: {
    id: 'dina', country: 'EG', region: 'greater_cairo', planCur: 'EGP',
    household: { adults: 2, partner: { earns: false } },
    car: { owned: false },
    incomes: [{ id: 'inc.salary', label: 'Salary', value: E(16000), cadence: monthly(26), net: true, stability: 'fixed', accountId: 'acc.bank', prov: tapped }],
    accounts: [{ id: 'acc.bank', label: 'Bank account', type: 'bank', role: 'spending', balance: E(9000), prov: tapped }],
    cards: [{ id: 'card.debit', label: 'Debit card', type: 'debit', accountId: 'acc.bank', prov: tapped }],
    answered: ['gameya.any', 'household.allowance'],
  },
  narrative: {
    mode: 'voice', lang: 'ar-EG',
    text: 'مرتبي ١٦٠٠٠ في الشهر. الإيجار ألفين وخمسمية في الشهر. الأكل حوالي ٢٠٠٠ في الشهر. عندي ولدين. بدفع للنادي ٣٠٠ في الشهر.',
    gloss: 'My salary is 16,000 a month. The rent is two thousand five hundred a month. Food is about 2,000 a month. I have two boys. I pay the club 300 a month.',
  },
  candidates: [
    { id: 'd1', domain: 'incomes', data: { label: 'Monthly salary', value: E(16000) }, certainty: 'explicit', quote: 'مرتبي ١٦٠٠٠ في الشهر' },
    { id: 'd2', ...set('housing', { status: 'rent' }), certainty: 'explicit', quote: 'الإيجار' },
    { id: 'd3', ...spend('housing.rent', E(2500)), certainty: 'explicit', quote: 'الإيجار ألفين وخمسمية في الشهر' },
    { id: 'd4', ...spend('food.groceries', E(2000)), certainty: 'approximate', quote: 'الأكل حوالي ٢٠٠٠ في الشهر' },
    { id: 'd5', ...set('household.children', [{}, {}]), certainty: 'explicit', quote: 'عندي ولدين' },
    // The recorded model output heard 3,000 where she said 300: the guard flags it and it needs her own tap.
    { id: 'd6', ...spend('leisure.entertainment', E(3000), monthly(), { label: 'Club' }), certainty: 'explicit', quote: 'بدفع للنادي ٣٠٠ في الشهر' },
  ],
  decisions: { d1: { answer: 'update' }, d3: 'accept', d6: { edit: { cat: 'leisure.entertainment', value: E(300), cadence: monthly(), label: 'Club' } } },
  answers: [
    { q: 'due:spend.d3', facts: [spend('housing.rent', E(2500), monthly(1))] },
    { q: 'utilities.bills', facts: [spend('utilities.electricity', E(400)), spend('utilities.mobile', E(200)), spend('utilities.water', E(100)), spend('utilities.gas', E(80))] },
    { q: 'transport.any', facts: [spend('transport.public', E(500))] },
    { q: 'children.costs', facts: [spend('education.tutoring', E(800))] },
    { q: 'personal.any', facts: [spend('household.clothing', E(500))] },
    { q: 'debts.any', facts: [] },
    { q: 'savings.any', facts: [] },
    { q: 'subs.any', facts: [] },
    { q: 'irregular.any', facts: [] },
    { q: 'support.family', facts: [] },
    { q: 'health.any', facts: [] },
    { q: 'goals.any', facts: [] },
    { q: 'lifestyle', facts: [] },
    { q: 'bills.other', facts: [] },
  ],
}

// D40, credit cards, so both ways of paying a card can be seen without typing (display-only answers, appended so the
// recorded answers keep their places): Nour pays her card in full with two costs on it; Karim carries a balance.
const CARD_ANSWERS = {
  nour: [
    { q: 'card.inFull:card.cc', facts: [{ domain: 'cards', data: { paysInFull: 'yes', limit: E(60000) } }] },
    { q: 'card.costs:card.cc', facts: [{ domain: 'spend', link: 'spend.food.groceries.0', data: { paidBy: 'card.cc' } }, { domain: 'spend', link: 'spend.car.fuel.0', data: { paidBy: 'card.cc' } }, { domain: 'answered', data: 'card.costs:card.cc' }] },
    { q: 'card.due:card.cc', facts: [{ domain: 'cards', data: { dueDay: 25 } }] },
  ],
  karim: [
    { q: 'card.inFull:card.credit', facts: [{ domain: 'cards', data: { paysInFull: 'no', payment: E(2250), limit: E(60000) } }] },
    { q: 'card.costs:card.credit', facts: [{ domain: 'spend', link: 'spend.lifestyle.0', data: { paidBy: 'card.credit' } }, { domain: 'spend', link: 'spend.subs.any.0', data: { paidBy: 'card.credit' } }, { domain: 'answered', data: 'card.costs:card.credit' }] },
    { q: 'card.due:card.credit', facts: [{ domain: 'cards', data: { dueDay: 5 } }] },
  ],
}
export const PEOPLE = [...BASE.map((p) => (CARD_ANSWERS[p.id] ? { ...p, answers: [...p.answers, ...CARD_ANSWERS[p.id]] } : p)), dina]

// ---- For the app mockup (mockup.html) only: two more invented people and an empty start. The reviewer lab lists PEOPLE. ----
const tap = (amt, cur) => ({ amt, cur })
const R = (amt) => tap(amt, 'SAR')
const EU = (amt) => tap(amt, 'EUR')
const spendIn = (cat, value, cadence = monthly(), extra = {}) => ({ domain: 'spend', data: { cat, value, cadence, ...extra } })

const faisal = {
  id: 'faisal', name: 'Faisal', invented: true,
  blurb: 'Invented. Lives in Riyadh and plans in riyals: one salary, rent paid every month, a car instalment and a small family.',
  base: {
    id: 'faisal', country: 'SA', planCur: 'SAR',
    household: { adults: 2, partner: { earns: false }, children: [{}] }, housing: { status: 'rent' },
    incomes: [{ id: 'inc.salary', label: 'Salary', value: R(14000), cadence: monthly(27), net: true, stability: 'fixed', accountId: 'acc.bank', prov: tapped }],
    accounts: [{ id: 'acc.bank', label: 'Bank account', type: 'bank', role: 'spending', balance: R(6000), prov: tapped }],
    cards: [{ id: 'card.debit', label: 'Debit card', type: 'debit', accountId: 'acc.bank', prov: tapped }],
    car: { owned: true }, answered: ['gameya.any'],
  },
  answers: [
    { q: 'housing.cost', facts: [spendIn('housing.rent', R(3500), monthly(1))] },
    { q: 'food.groceries', facts: [spendIn('food.groceries', R(2200))] },
    { q: 'household.allowance', facts: [] },
    { q: 'children.costs', facts: [spendIn('education.school', R(900))] },
    { q: 'car.instalment', facts: [{ domain: 'debts', data: { label: 'Car instalment', creditor: 'Car finance', kind: 'installment', payment: R(1600), remaining: 22 } }] },
    { q: 'debt.standing:debts.car.instalment.0', facts: [{ domain: 'debts', data: { creditor: 'Car finance', kind: 'installment', consequence: 'priority' } }] },
    { q: 'due:debts.car.instalment.0', facts: [{ domain: 'debts', data: { creditor: 'Car finance', kind: 'installment', cadence: monthly(5) } }] },
    { q: 'car.fuel', facts: [spendIn('transport.fuel', R(500))] },
    { q: 'car.car_insurance', facts: [spendIn('transport.car_insurance', R(2400), { type: 'annual', month: 3, day: 1 })] },
    { q: 'car.car_licence', facts: [] },
    { q: 'car.car_service', facts: [spendIn('transport.car_service', R(1200), { type: 'annual', month: 9, day: 1 })] },
    { q: 'utilities.bills', facts: [spendIn('utilities.electricity', R(350)), spendIn('utilities.mobile', R(150)), spendIn('utilities.internet', R(230))] },
    { q: 'debts.any', facts: [] }, { q: 'owed.to.you', facts: [] }, { q: 'savings.any', facts: [] },
    { q: 'lifestyle', facts: [spendIn('food.eating_out', R(800))] },
    { q: 'transport.any', facts: [] }, { q: 'events.coming', facts: [] }, { q: 'irregular.any', facts: [] },
    { q: 'personal.any', facts: [spendIn('household.clothing', R(400))] },
    { q: 'support.family', facts: [spendIn('family.support', R(1000), monthly(1), { label: 'Support to parents' })] },
    { q: 'health.any', facts: [] }, { q: 'subs.any', facts: [] }, { q: 'goals.any', facts: [] },
    { q: 'debts.more:1', facts: [] }, { q: 'support.covers:spend.support.family.0', facts: [] }, { q: 'bills.other', facts: [] },
  ],
}

const lena = {
  id: 'lena', name: 'Lena', invented: true,
  blurb: 'Invented. Lives in Berlin and plans in euros: a salary, a shared flat, a phone contract and saving for a trip. No local prices are held for Germany.',
  base: {
    id: 'lena', country: 'DE', planCur: 'EUR',
    household: { adults: 1 }, housing: { status: 'rent' },
    incomes: [{ id: 'inc.salary', label: 'Salary', value: EU(2600), cadence: monthly(28), net: true, stability: 'fixed', accountId: 'acc.bank', prov: tapped }],
    accounts: [{ id: 'acc.bank', label: 'Bank account', type: 'bank', role: 'spending', balance: EU(1800), prov: tapped }],
    cards: [{ id: 'card.debit', label: 'Debit card', type: 'debit', accountId: 'acc.bank', prov: tapped }],
    car: { owned: false }, answered: ['gameya.any'],
    // An answer that matched no open question when it was sent (plan.notApplied): kept with its figure, shown, never lost.
    notApplied: [{ q: 'car.fuel', facts: [spendIn('transport.fuel', EU(90))], why: 'not an open question yet: kept, and tried again with the next answers' }],
  },
  answers: [
    { q: 'housing.cost', facts: [spendIn('housing.rent', EU(780), monthly(1))] },
    { q: 'food.groceries', facts: [spendIn('food.groceries', EU(320))] },
    { q: 'utilities.bills', facts: [spendIn('utilities.electricity', EU(60)), spendIn('utilities.mobile', EU(25)), spendIn('utilities.internet', EU(20))] },
    { q: 'transport.any', facts: [spendIn('transport.public', EU(58))] },
    { q: 'debts.any', facts: [] }, { q: 'owed.to.you', facts: [] }, { q: 'savings.any', facts: [] },
    { q: 'lifestyle', facts: [spendIn('food.eating_out', EU(150))] },
    { q: 'events.coming', facts: [] }, { q: 'irregular.any', facts: [] },
    { q: 'personal.any', facts: [spendIn('household.clothing', EU(60))] },
    { q: 'support.family', facts: [] }, { q: 'health.any', facts: [] },
    { q: 'subs.any', facts: [spendIn('subscriptions.item', EU(12), monthly(5), { label: 'Video streaming' })] },
    { q: 'goals.any', facts: [{ domain: 'goals', data: { label: 'Trip to Lisbon', target: EU(1500), deadline: '2027-08-01', priority: 1 } }] },
    { q: 'goal.indexed:goals.goals.any.0', facts: [{ domain: 'goals', data: { label: 'Trip to Lisbon', indexed: false } }] },
    { q: 'bills.other', facts: [] },
  ],
}

/** "Start empty: use my own numbers": nothing filled in; the person types everything, words included. */
export const EMPTY = {
  id: 'empty', name: '', empty: true, blurb: '',
  base: { id: 'empty', country: 'EG', planCur: 'EGP', incomes: [], accounts: [], cards: [] },
  narrative: { mode: 'typed', lang: 'en', text: '' },
  candidates: [], decisions: {}, answers: [],
}

export { spendIn, R, EU }
export const APP_PEOPLE = [...PEOPLE, faisal, lena]
export const ALL_PEOPLE = [...APP_PEOPLE, EMPTY]
