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

export const PEOPLE = [...BASE, dina]
