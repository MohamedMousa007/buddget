// Eight invented people. No name, amount or sentence here comes from a real user.
// Each persona has three stages, to show one profile filling up rather than three separate forms:
//   base       what a short onboarding collects (tapped answers)
//   candidates what the model heard in the free text or voice note, recorded here as a fixed output so the run is
//              reproducible; in production this is the only step a language model performs
//   answers    the follow-up questions the engine asked, with the person's answers
import { resolve, apply, answer } from '../intake/resolve'
import type { Loose } from '../types'

export const AT = '2026-12-01'
const E = (amt: Loose) => ({ amt, cur: 'EGP' })
const U = (amt: Loose) => ({ amt, cur: 'USD' })
const tapped: Loose = { source: 'question', status: 'confirmed', at: AT }
const monthly = (day?: Loose) => (day ? { type: 'monthly', day } : { type: 'monthly' })
const yearly = (month: Loose, day = 1) => ({ type: 'annual', month, day })
const spend = (cat: Loose, value: Loose, cadence: Loose = monthly(), extra: Loose = {}) => ({ domain: 'spend', data: { cat, value, cadence, ...extra } })
const sub = (label: Loose, value: Loose, day?: Loose) => spend('subscriptions.item', value, monthly(day), { label })
const done = (id: Loose) => ({ domain: 'answered', data: id })
const set = (path: Loose, data: Loose) => ({ domain: 'set', path, data })

const karim: Loose = {
  id: 'karim',
  name: 'Karim',
  blurb: 'One salary, partner not working, two children, rent, car on instalments, a card, money owed to his brother and a savings circle. Speaks to Buddgy in Arabic.',
  base: {
    id: 'karim', country: 'EG', region: 'greater_cairo', planCur: 'EGP',
    household: { adults: 2 },
    incomes: [{ id: 'inc.salary', label: 'Salary', value: E(38000), cadence: monthly(27), net: true, stability: 'fixed', accountId: 'acc.bank', prov: tapped }],
    accounts: [
      { id: 'acc.bank', label: 'Bank current account', type: 'bank', role: 'spending', balance: E(31500), prov: tapped },
      { id: 'acc.cash', label: 'Cash', type: 'cash', role: 'spending', balance: E(1200), prov: tapped },
    ],
    cards: [
      { id: 'card.debit', label: 'Debit card', type: 'debit', accountId: 'acc.bank', prov: tapped },
      { id: 'card.credit', label: 'Credit card', type: 'credit', accountId: null, prov: tapped },
    ],
    answered: ['support.family'],
  },
  narrative: {
    mode: 'voice', lang: 'ar-EG',
    text: 'أنا متجوز وعندي ولدين، مراتي مش بتشتغل وبديها ١٠٠٠٠ مصروف البيت كل شهر. ساكن بالإيجار ٧٥٠٠. عندي عربية بقسط ٤٢٠٠ لسه عليها ١٨ شهر. عليا ٤٥٠٠٠ على الفيزا، ومستلف ٦٠٠٠٠ من أخويا. داخل جمعية ٣٠٠٠ في الشهر وهقبضها في مارس. مفيش تحويشة خالص. نفسي أعمل قرشين للطوارئ، ومصاريف المدارس بتيجي في سبتمبر حوالي ٤٠٠٠٠.',
    gloss: "I'm married with two boys. My wife doesn't work and I give her 10,000 for the house every month. I rent for 7,500. I have a car on instalments of 4,200 with 18 months left. I owe 45,000 on the Visa and I borrowed 60,000 from my brother. I'm in a gam'eya, 3,000 a month, and I collect in March. No savings at all. I'd like to put something aside for emergencies, and school fees come in September, about 40,000.",
  },
  candidates: [
    { id: 'k1', ...set('household.children', [{}, {}]), certainty: 'explicit', quote: 'عندي ولدين' },
    { id: 'k2', ...set('household.partner', { earns: false }), certainty: 'explicit', quote: 'مراتي مش بتشتغل' },
    { id: 'k3', ...spend('family.allowance', E(10000)), certainty: 'explicit', quote: 'بديها ١٠٠٠٠ مصروف البيت كل شهر' },
    { id: 'k4', ...set('housing', { status: 'rent' }), certainty: 'explicit', quote: 'ساكن بالإيجار' },
    { id: 'k5', ...spend('housing.rent', E(7500)), certainty: 'explicit', quote: 'ساكن بالإيجار ٧٥٠٠' },
    { id: 'k6', ...set('car', { owned: true, financed: true }), certainty: 'explicit', quote: 'عندي عربية بقسط' },
    { id: 'k7', domain: 'debts', data: { label: 'Car instalment', creditor: 'Car finance', kind: 'installment', payment: E(4200), remaining: 18 }, certainty: 'explicit', quote: 'عربية بقسط ٤٢٠٠ لسه عليها ١٨ شهر' },
    { id: 'k8', domain: 'debts', data: { label: 'Credit card', creditor: 'Visa', kind: 'credit_card', value: E(45000) }, certainty: 'explicit', quote: 'عليا ٤٥٠٠٠ على الفيزا' },
    { id: 'k9', domain: 'debts', data: { label: 'Money from my brother', creditor: 'Brother', kind: 'family', value: E(60000) }, certainty: 'explicit', quote: 'مستلف ٦٠٠٠٠ من أخويا' },
    { id: 'k10', domain: 'gameya', data: { label: "Gam'eya", contribution: E(3000), cadence: monthly() }, certainty: 'explicit', quote: 'داخل جمعية ٣٠٠٠ في الشهر وهقبضها في مارس' },
    { id: 'k11', ...done('savings.any'), certainty: 'explicit', quote: 'مفيش تحويشة خالص' },
    { id: 'k12', ...set('prefs.priorities', ['safety']), certainty: 'implied', quote: 'نفسي أعمل قرشين للطوارئ' },
    { id: 'k13', domain: 'irregular', data: { cat: 'education.school', label: 'School fees', value: E(40000), due: '2027-09-01' }, certainty: 'approximate', assumed: ['date'], quote: 'مصاريف المدارس بتيجي في سبتمبر حوالي ٤٠٠٠٠' },
  ],
  // "45,000 on the Visa" is the credit card he tapped at setup.
  decisions: { k8: { answer: 'update' } },
  answers: [
    { q: 'due:spend.k5', facts: [spend('housing.rent', E(7500), monthly(1))] },
    { q: 'debt.standing:debts.k7', facts: [{ domain: 'debts', data: { creditor: 'Car finance', kind: 'installment', consequence: 'priority' } }] },
    { q: 'due:debts.k7', facts: [{ domain: 'debts', data: { creditor: 'Car finance', kind: 'installment', cadence: monthly(5) } }] },
    // The Visa he spoke of is the credit card he tapped at setup (decision k8): its answers update that card.
    { q: 'debt.payment:card.credit', facts: [{ domain: 'cards', data: { payment: E(2250), cadence: monthly(5), apr: 36 } }, done('debt.apr:card.credit')] },
    { q: 'debt.standing:card.credit', facts: [{ domain: 'cards', data: { consequence: 'standard' } }] },
    { q: 'debt.expectation:debts.k9', facts: [{ domain: 'debts', data: { creditor: 'Brother', kind: 'family', agreed: false, horizonMonths: 20 } }] },
    { q: "gameya.payout:gameya.k10", facts: [{ domain: 'gameya', data: { label: "Gam'eya", payout: E(36000), payoutDate: '2027-03-01', payoutTo: 'irregular.k13', endsOn: '2027-11-01' } }] },
    { q: 'due:gameya.k10', facts: [{ domain: 'gameya', data: { label: "Gam'eya", cadence: monthly(1) } }] },
    { q: 'allowance.covers', facts: [set('household.allowanceCovers', ['groceries', 'supplies', 'children'])] },
    { q: 'utilities.bills', facts: [spend('utilities.electricity', E(650)), spend('utilities.water', E(150)), spend('utilities.gas', E(120)), spend('utilities.internet', E(400), monthly(10)), spend('utilities.mobile', E(300))] },
    { q: 'car.fuel', facts: [spend('transport.fuel', E(2200))] },
    { q: 'car.car_service', facts: [spend('transport.car_service', E(9000), yearly(6))] },
    { q: 'car.car_licence', facts: [spend('transport.car_licence', E(2400), yearly(8))] },
    { q: 'car.car_insurance', facts: [] },
    { q: 'children.costs', facts: [spend('education.tutoring', E(1800))] },
    { q: 'subs.any', facts: [sub('Video streaming', E(200), 12), sub('Music', E(70), 20)] },
    { q: 'lifestyle', facts: [spend('food.eating_out', E(1500)), spend('household.clothing', E(800)), spend('leisure.entertainment', E(600))] },
    { q: 'irregular.any', facts: [] },
    { q: 'goals.any', facts: [] },
    { q: 'health.any', facts: [] },
    // His bank's savings account pays 12%: the yardstick for "is this debt costly" (A6).
    { q: 'savings.rate', facts: [set('prefs.savingsRate', 12)] },
  ],
}

const salma: Loose = {
  id: 'salma',
  name: 'Salma',
  blurb: 'Freelance designer paid in dollars into a dollar account, with a steady side income in pounds. Lives with family, supports parents, saves in gold. Types in English.',
  base: {
    id: 'salma', country: 'EG', region: 'alexandria', planCur: 'EGP',
    household: { adults: 1 },
    housing: { status: 'family' },
    incomes: [
      { id: 'inc.freelance', label: 'Freelance design', value: U(1000), cadence: { type: 'irregular' }, net: true, stability: 'variable', accountId: 'acc.usd', prov: tapped },
      { id: 'inc.teaching', label: 'Teaching', value: E(6000), cadence: monthly(1), net: true, stability: 'fixed', accountId: 'acc.egp', prov: tapped },
    ],
    accounts: [
      { id: 'acc.usd', label: 'Dollar account', type: 'bank', role: 'spending', balance: U(420), prov: tapped },
      { id: 'acc.egp', label: 'Pound account', type: 'bank', role: 'spending', balance: E(9000), prov: tapped },
    ],
    cards: [{ id: 'card.usd', label: 'Dollar debit card', type: 'debit', accountId: 'acc.usd', prov: tapped }],
    car: { owned: false },
    answered: ['debts.any', 'gameya.any'],
  },
  narrative: {
    mode: 'typed', lang: 'en',
    text: 'I freelance, in a normal month I make around 1200 dollars but a slow one is more like 700. I also teach for 6000 pounds a month. I live with my parents and give them 3000 a month. I pay 55 dollars for my design software and 3 dollars for cloud storage. I have about 1500 dollars saved and 30 grams of 21 karat gold. I want a new laptop, around 1800 dollars, by June, and a trip in September that will cost about 60000.',
  },
  candidates: [
    { id: 's1', domain: 'incomes', data: { label: 'Freelance design', value: U(1200), low: U(700) }, certainty: 'explicit', quote: 'in a normal month I make around 1200 dollars but a slow one is more like 700' },
    { id: 's2', domain: 'incomes', data: { label: 'Teaching', value: E(6000) }, certainty: 'explicit', quote: 'I also teach for 6000 pounds a month' },
    { id: 's3', ...spend('family.support', E(3000)), certainty: 'explicit', quote: 'give them 3000 a month', assumed: ['currency'] },
    { id: 's4', ...sub('Design software', U(55)), certainty: 'explicit', quote: 'I pay 55 dollars for my design software' },
    { id: 's5', ...sub('Cloud storage', U(3)), certainty: 'explicit', quote: '3 dollars for cloud storage' },
    { id: 's6', domain: 'accounts', data: { label: 'Dollar savings', type: 'savings', role: 'savings', balance: U(1500) }, certainty: 'approximate', quote: 'I have about 1500 dollars saved',
      options: [
        { key: 'separate', label: 'A separate savings balance', data: { label: 'Dollar savings', type: 'savings', role: 'savings', balance: U(1500) } },
        { key: 'same', label: 'It is the dollar account I already added', data: { label: 'Dollar account', balance: U(1500) } },
      ] },
    { id: 's7', domain: 'accounts', data: { label: 'Gold', type: 'gold', role: 'store', balance: { mg: 30000, purity: 875 } }, certainty: 'explicit', quote: '30 grams of 21 karat gold' },
    { id: 's8', domain: 'goals', data: { label: 'New laptop', target: U(1800), deadline: '2027-06-01' }, certainty: 'explicit', assumed: ['date'], quote: 'a new laptop, around 1800 dollars, by June' },
    { id: 's9', domain: 'goals', data: { label: 'September trip', target: E(60000), deadline: '2027-09-01' }, certainty: 'approximate', quote: 'a trip in September that will cost about 60000', assumed: ['date'] },
  ],
  decisions: { s6: { answer: 'separate' } },
  answers: [
    { q: 'goals.order', facts: [{ domain: 'goals', data: { label: 'New laptop', priority: 1 } }, { domain: 'goals', data: { label: 'September trip', priority: 2 } }] },
    { q: 'goal.indexed:goals.s9', facts: [{ domain: 'goals', data: { label: 'September trip', indexed: true } }] },
    { q: 'lifestyle', facts: [spend('transport.ride_hailing', E(2500)), spend('food.eating_out', E(3000)), spend('household.clothing', E(1500)), spend('utilities.mobile', E(400))] },
    { q: 'subs.any', facts: [] },
    { q: 'irregular.any', facts: [] },
    { q: 'food.groceries', facts: [] },
    // She never said how often the software and storage are paid; asked, not assumed (B5).
    { q: 'schedule:spend.s4', facts: [sub('Design software', U(55), 3)] },
    { q: 'schedule:spend.s5', facts: [sub('Cloud storage', U(3), 3)] },
    { q: 'bills.other', facts: [] },
    { q: 'health.any', facts: [] },
  ],
}

const hassan: Loose = {
  id: 'hassan',
  name: 'Hassan',
  blurb: 'Driver paid in cash every Thursday. Rent falls due on the first. Owes a friend. Prefers tapping answers to typing.',
  base: {
    id: 'hassan', country: 'EG', region: 'greater_cairo', planCur: 'EGP',
    household: { adults: 1 },
    housing: { status: 'rent' },
    incomes: [{ id: 'inc.wage', label: 'Weekly wage', value: E(3200), cadence: { type: 'weekly', anchor: '2026-12-03' }, net: true, stability: 'fixed', accountId: 'acc.cash', prov: tapped }],
    accounts: [
      { id: 'acc.cash', label: 'Cash', type: 'cash', role: 'spending', balance: E(4600), prov: tapped },
      { id: 'acc.wallet', label: 'Mobile wallet', type: 'wallet', role: 'spending', balance: E(250), prov: tapped },
    ],
    car: { owned: false },
    spend: [{ id: 'sp.rent', cat: 'housing.rent', value: E(4000), cadence: monthly(1), prov: tapped }],
    answered: ['gameya.any'],
  },
  answers: [
    { q: 'debts.any', facts: [{ domain: 'debts', data: { label: 'Money from Mahmoud', creditor: 'Mahmoud', kind: 'friend', value: E(8000), consequence: 'relational', agreed: true, payment: E(1000), cadence: monthly(5) } }] },
    { q: 'food.groceries', facts: [spend('food.groceries', E(5500))] },
    { q: 'utilities.bills', facts: [spend('utilities.mobile', E(150)), spend('utilities.electricity', E(180))] },
    { q: 'support.family', facts: [spend('family.support', E(1000), monthly(3), { label: 'Support to mother' })] },
    { q: 'lifestyle', facts: [spend('transport.public', E(600)), spend('household.personal_care', E(900))] },
    { q: 'subs.any', facts: [] },
    { q: 'savings.any', facts: [] },
    { q: 'irregular.any', facts: [] },
    { q: 'goals.any', facts: [] },
    { q: 'health.any', facts: [] },
  ],
}

const nour: Loose = {
  id: 'nour',
  name: 'Nour',
  blurb: 'Two incomes on different schedules, a home on instalments, private school fees, a paid-off car, and three goals that compete for the same money.',
  base: {
    id: 'nour', country: 'EG', region: 'greater_cairo', planCur: 'EGP',
    household: { adults: 2, partner: { earns: true } },
    housing: { status: 'own_paying' },
    incomes: [
      { id: 'inc.nour', label: 'Salary', value: E(45000), cadence: monthly(25), net: true, stability: 'fixed', accountId: 'acc.main', prov: tapped },
      { id: 'inc.partner', label: "Partner's salary", value: E(15000), cadence: { type: 'semimonthly', days: [1, 15] }, net: true, stability: 'fixed', accountId: 'acc.joint', prov: tapped },
    ],
    accounts: [
      { id: 'acc.main', label: 'Main account', type: 'bank', role: 'spending', balance: E(22000), prov: tapped },
      { id: 'acc.joint', label: 'Joint account', type: 'bank', role: 'spending', balance: E(8000), prov: tapped },
      { id: 'acc.save', label: 'Savings account', type: 'savings', role: 'savings', balance: E(120000), prov: tapped },
    ],
    cards: [
      { id: 'card.main', label: 'Debit card', type: 'debit', accountId: 'acc.main', prov: tapped },
      { id: 'card.joint', label: 'Joint debit card', type: 'debit', accountId: 'acc.joint', prov: tapped },
      { id: 'card.cc', label: 'Credit card, paid in full', type: 'credit', accountId: 'acc.main', prov: tapped },
    ],
    car: { owned: true, financed: false },
    spend: [{ id: 'sp.home', cat: 'housing.mortgage', value: E(18000), cadence: monthly(5), prov: tapped }],
    answered: ['debts.any', 'support.family', 'gameya.any', 'savings.any'],
  },
  narrative: {
    mode: 'typed', lang: 'en',
    text: 'We have two kids in private school, the fees are 180000 a year due mid August and we already put 20000 aside for them. Building fees are 1200 a month. I invest 5000 a month. We want to do Umrah in March which will cost 150000, a summer holiday in July for 90000, and replace the car by mid 2028, about 600000, we have 50000 saved for that.',
  },
  candidates: [
    { id: 'n1', ...set('household.children', [{}, {}]), certainty: 'explicit', quote: 'two kids in private school' },
    { id: 'n2', domain: 'irregular', data: { cat: 'education.school', label: 'School fees', value: E(180000), due: '2027-08-15', saved: E(20000) }, certainty: 'explicit', assumed: ['date'], quote: 'the fees are 180000 a year due mid August and we already put 20000 aside' },
    { id: 'n3', ...spend('housing.maintenance', E(1200)), certainty: 'explicit', quote: 'Building fees are 1200 a month' },
    { id: 'n4', domain: 'longterm', data: { label: 'Monthly investing', value: E(5000) }, certainty: 'explicit', quote: 'I invest 5000 a month' },
    { id: 'n5', domain: 'goals', data: { label: 'Umrah', target: E(150000), deadline: '2027-03-01' }, certainty: 'explicit', assumed: ['date'], quote: 'Umrah in March which will cost 150000' },
    { id: 'n6', domain: 'goals', data: { label: 'Summer holiday', target: E(90000), deadline: '2027-07-01' }, certainty: 'explicit', assumed: ['date'], quote: 'a summer holiday in July for 90000' },
    { id: 'n7', domain: 'goals', data: { label: 'Replace the car', target: E(600000), saved: E(50000), deadline: '2028-06-01' }, certainty: 'approximate', assumed: ['date'], quote: 'replace the car by mid 2028, about 600000, we have 50000 saved' },
  ],
  answers: [
    { q: 'saved.where:irregular.n2', facts: [{ domain: 'irregular', data: { cat: 'education.school', label: 'School fees', heldIn: 'acc.save' } }] },
    { q: 'saved.where:goals.n7', facts: [{ domain: 'goals', data: { label: 'Replace the car', heldIn: 'acc.save' } }] },
    { q: 'goals.order', facts: [{ domain: 'goals', data: { label: 'Umrah', priority: 1 } }, { domain: 'goals', data: { label: 'Summer holiday', priority: 2 } }, { domain: 'goals', data: { label: 'Replace the car', priority: 3 } }] },
    { q: 'goal.indexed:goals.n5', facts: [{ domain: 'goals', data: { label: 'Umrah', indexed: false } }] },
    { q: 'goal.indexed:goals.n6', facts: [{ domain: 'goals', data: { label: 'Summer holiday', indexed: false } }] },
    { q: 'goal.indexed:goals.n7', facts: [{ domain: 'goals', data: { label: 'Replace the car', indexed: false } }] },
    { q: 'utilities.bills', facts: [spend('utilities.electricity', E(1400)), spend('utilities.water', E(250)), spend('utilities.gas', E(200)), spend('utilities.internet', E(550), monthly(8))] },
    { q: 'food.groceries', facts: [spend('food.groceries', E(12000))] },
    { q: 'car.fuel', facts: [spend('transport.fuel', E(3500))] },
    { q: 'car.car_service', facts: [spend('transport.car_service', E(15000), yearly(5))] },
    { q: 'car.car_licence', facts: [spend('transport.car_licence', E(3000), yearly(10))] },
    { q: 'car.car_insurance', facts: [spend('transport.car_insurance', E(12000), yearly(2))] },
    { q: 'lifestyle', facts: [spend('household.help', E(4000)), spend('food.eating_out', E(5000)), spend('leisure.entertainment', E(3000))] },
    { q: 'subs.any', facts: [] },
    { q: 'irregular.any', facts: [] },
    { q: 'health.any', facts: [] },
    // Her credit card is paid in full every month: nothing is owed on it.
    { q: 'card.balance:card.cc', facts: [{ domain: 'cards', data: { balance: E(0) } }] },
  ],
}

const youssef: Loose = {
  id: 'youssef',
  name: 'Youssef',
  blurb: 'One salary for a family of four, a bank debt, a card, a shop instalment and a debt owed in gold. The money does not cover everything.',
  base: {
    id: 'youssef', country: 'EG', region: 'other_urban', planCur: 'EGP',
    household: { adults: 2, partner: { earns: false }, children: [{}, {}] },
    incomes: [{ id: 'inc.salary', label: 'Salary', value: E(14000), cadence: monthly(28), net: true, stability: 'fixed', accountId: 'acc.bank', prov: tapped }],
    accounts: [{ id: 'acc.bank', label: 'Salary account', type: 'bank', role: 'spending', balance: E(12600), prov: tapped }],
    cards: [{ id: 'card.cc', label: 'Credit card', type: 'credit', accountId: null, prov: tapped }],
    car: { owned: false },
    answered: ['support.family', 'gameya.any', 'household.allowance'],
  },
  narrative: {
    mode: 'typed', lang: 'ar-EG',
    text: 'مرتبي ١٤٠٠٠ وبدفع إيجار ٤٥٠٠ أول كل شهر. عليا قرض من البنك ٨٠٠٠٠ بدفع ٣٤٠٠ في الشهر، وفيزا عليها ٢٢٠٠٠، وقسط موبايل ٦٠٠ فاضله ٧ شهور. وكمان مديون لجوز أختي بـ ٥٠ جرام دهب عيار ٢١ من أيام الجواز.',
    gloss: "My salary is 14,000 and I pay 4,500 rent on the first of each month. I owe the bank 80,000 and pay 3,400 a month, a Visa with 22,000 on it, and a phone instalment of 600 with 7 months left. I also owe my sister's husband 50 grams of 21 karat gold from the time of the wedding.",
  },
  candidates: [
    { id: 'y1', ...set('housing', { status: 'rent' }), certainty: 'explicit', quote: 'بدفع إيجار ٤٥٠٠' },
    { id: 'y2', ...spend('housing.rent', E(4500), monthly(1)), certainty: 'explicit', quote: 'بدفع إيجار ٤٥٠٠ أول كل شهر' },
    { id: 'y3', domain: 'debts', data: { label: 'Bank debt', creditor: 'Bank', kind: 'bank_loan', value: E(80000), payment: E(3400) }, certainty: 'explicit', quote: 'قرض من البنك ٨٠٠٠٠ بدفع ٣٤٠٠ في الشهر' },
    { id: 'y4', domain: 'debts', data: { label: 'Credit card', creditor: 'Visa', kind: 'credit_card', value: E(22000) }, certainty: 'explicit', quote: 'فيزا عليها ٢٢٠٠٠' },
    { id: 'y5', domain: 'debts', data: { label: 'Phone instalment', creditor: 'Phone shop', kind: 'installment', payment: E(600), remaining: 7 }, certainty: 'explicit', quote: 'قسط موبايل ٦٠٠ فاضله ٧ شهور' },
    { id: 'y6', domain: 'debts', data: { label: "Gold owed to sister's husband", creditor: "Sister's husband", kind: 'family', value: { mg: 50000, purity: 875 } }, certainty: 'explicit', quote: 'مديون لجوز أختي بـ ٥٠ جرام دهب عيار ٢١' },
  ],
  // "A Visa with 22,000 on it" is the credit card he tapped at setup.
  decisions: { y4: { answer: 'update' } },
  answers: [
    // The Visa is the credit card tapped at setup (decision y4).
    { q: 'debt.payment:card.cc', facts: [{ domain: 'cards', data: { payment: E(1100), cadence: monthly(15), apr: 40 } }, done('debt.apr:card.cc')] },
    { q: 'debt.standing:debts.y3', facts: [{ domain: 'debts', data: { creditor: 'Bank', kind: 'bank_loan', consequence: 'standard' } }] },
    { q: 'debt.standing:card.cc', facts: [{ domain: 'cards', data: { consequence: 'standard' } }] },
    { q: 'debt.standing:debts.y5', facts: [{ domain: 'debts', data: { creditor: 'Phone shop', kind: 'installment', consequence: 'legal' } }] },
    { q: 'due:debts.y3', facts: [{ domain: 'debts', data: { creditor: 'Bank', kind: 'bank_loan', cadence: monthly(2) } }] },
    { q: 'due:debts.y5', facts: [{ domain: 'debts', data: { creditor: 'Phone shop', kind: 'installment', cadence: monthly(10) } }] },
    { q: 'debt.apr:debts.y3', facts: [{ domain: 'debts', data: { creditor: 'Bank', kind: 'bank_loan', apr: 28 } }] },
    { q: 'debt.expectation:debts.y6', facts: [{ domain: 'debts', data: { creditor: "Sister's husband", kind: 'family', agreed: false, horizonMonths: 36 } }] },
    { q: 'food.groceries', facts: [spend('food.groceries', E(6000))] },
    { q: 'utilities.bills', facts: [spend('utilities.electricity', E(450)), spend('utilities.water', E(120)), spend('utilities.gas', E(130)), spend('utilities.mobile', E(200))] },
    { q: 'children.costs', facts: [spend('family.children', E(700))] },
    { q: 'lifestyle', facts: [spend('transport.public', E(800))] },
    { q: 'subs.any', facts: [] },
    { q: 'savings.any', facts: [] },
    { q: 'irregular.any', facts: [] },
    { q: 'goals.any', facts: [] },
    // Money is short: he ranks what he owes himself (A5, K3). The phone instalment, backed by a trust receipt, was
    // shown first as a suggestion and he kept it first.
    { q: 'debts.rank', facts: [set('prefs.debtOrder', ['debts.y5', 'debts.y3', 'card.cc'])] },
    { q: 'personal.any', facts: [] },
    { q: 'health.any', facts: [] },
    { q: 'savings.rate', facts: [set('prefs.savingsRate', 12)] },
  ],
}

const layla: Loose = {
  id: 'layla',
  name: 'Layla',
  blurb: 'First budget. New graduate with part-time pay every two weeks and help from family. Skips the free text and starts with almost nothing entered.',
  base: {
    id: 'layla', country: 'EG', region: 'greater_cairo', planCur: 'EGP',
    household: { adults: 1 },
    housing: { status: 'family' },
    incomes: [
      { id: 'inc.job', label: 'Part-time job', value: E(4000), cadence: { type: 'biweekly', anchor: '2026-12-04' }, net: true, stability: 'fixed', accountId: 'acc.wallet', prov: tapped },
      { id: 'inc.family', label: 'Allowance from family', value: E(2000), cadence: monthly(1), net: true, stability: 'fixed', accountId: 'acc.wallet', prov: tapped },
    ],
    accounts: [{ id: 'acc.wallet', label: 'Mobile wallet', type: 'wallet', role: 'spending', balance: E(1500), prov: tapped }],
    car: { owned: false },
    answered: ['gameya.any', 'support.family'],
  },
  answers: [
    // Her own fare figure, asked as an ordinary cost (B10); no tariff-based estimate is planned (A8).
    { q: 'transport.any', facts: [spend('transport.public', E(700))] },
    { q: 'debts.any', facts: [] },
    { q: 'savings.any', facts: [] },
    { q: 'subs.any', facts: [sub('Music', E(70), 3), sub('Video streaming', E(120), 18)] },
    { q: 'lifestyle', facts: [spend('utilities.mobile', E(250)), spend('food.eating_out', E(1800)), spend('household.clothing', E(1000)), spend('food.work_meals', E(900))] },
    { q: 'goals.any', facts: [{ domain: 'goals', data: { label: 'Data analysis course', target: E(12000), deadline: '2027-05-01', priority: 1 } }] },
    { q: 'goal.indexed:goals.goals.any.0', facts: [{ domain: 'goals', data: { label: 'Data analysis course', indexed: false } }] },
    { q: 'irregular.any', facts: [] },
    { q: 'food.groceries', facts: [] },
    { q: 'bills.other', facts: [] },
    { q: 'health.any', facts: [] },
  ],
}

// Seasonal income and a certificate that matures later (B8, B11).
const mona: Loose = {
  id: 'mona',
  name: 'Mona',
  blurb: 'Works at a hotel in Hurghada: full pay in the winter season, much less in summer. Rents, supports her mother, and has a certificate that matures in June.',
  base: {
    id: 'mona', country: 'EG', region: 'red_sea', planCur: 'EGP',
    household: { adults: 1 },
    housing: { status: 'rent' },
    car: { owned: false },
    // Told at setup as "my pay differs by month": the season runs October to April.
    incomes: [{ id: 'inc.hotel', label: 'Hotel job', value: E(14000), cadence: monthly(28), byMonth: [14000, 14000, 14000, 14000, 6000, 6000, 6000, 6000, 6000, 14000, 14000, 14000], net: true, stability: 'seasonal', accountId: 'acc.wallet', prov: tapped }],
    accounts: [
      { id: 'acc.wallet', label: 'Mobile wallet', type: 'wallet', role: 'spending', balance: E(12000), prov: tapped },
      { id: 'acc.cert', label: 'Bank certificate', type: 'certificate', role: 'savings', balance: E(80000), maturesOn: '2027-06-15', maturityValue: E(92000), prov: tapped },
    ],
    answered: ['gameya.any', 'debts.any'],
  },
  narrative: {
    mode: 'typed', lang: 'en',
    text: 'I pay 4000 rent a month. Food is about 3500 a month. I send my mother 1000 every month. The microbus to the hotel is 600 a month.',
  },
  candidates: [
    { id: 'm1', ...spend('housing.rent', E(4000)), certainty: 'explicit', quote: 'I pay 4000 rent a month', assumed: ['currency'] },
    { id: 'm2', ...spend('food.groceries', E(3500)), certainty: 'approximate', quote: 'Food is about 3500 a month', assumed: ['currency'] },
    { id: 'm3', ...spend('family.support', E(1000), monthly(), { label: 'Support to mother' }), certainty: 'explicit', quote: 'I send my mother 1000 every month', assumed: ['currency'] },
    { id: 'm4', ...spend('transport.public', E(600)), certainty: 'explicit', quote: 'The microbus to the hotel is 600 a month', assumed: ['currency'] },
  ],
  answers: [
    { q: 'due:spend.m1', facts: [spend('housing.rent', E(4000), monthly(5))] },
    { q: 'utilities.bills', facts: [spend('utilities.electricity', E(450)), spend('utilities.mobile', E(150)), spend('utilities.water', E(80))] },
    { q: 'personal.any', facts: [spend('household.clothing', E(700)), spend('food.eating_out', E(500))] },
    { q: 'bills.other', facts: [] },
    { q: 'subs.any', facts: [] },
    { q: 'irregular.any', facts: [] },
    { q: 'health.any', facts: [] },
    { q: 'goals.any', facts: [{ domain: 'goals', data: { label: 'Furniture for a new flat', target: E(60000), deadline: '2027-10-01', priority: 1, indexed: true } }] },
  ],
}

// Says the same income twice (A2) and has a yearly cost said in words (B5).
const tamer: Loose = {
  id: 'tamer',
  name: 'Tamer',
  blurb: 'Salaried, entered his pay at setup and said it again in his message. Rents, and pays a club membership once a year.',
  base: {
    id: 'tamer', country: 'EG', region: 'greater_cairo', planCur: 'EGP',
    household: { adults: 1 },
    car: { owned: false },
    incomes: [{ id: 'inc.salary', label: 'Salary', value: E(22000), cadence: monthly(25), net: true, stability: 'fixed', accountId: 'acc.bank', prov: tapped }],
    accounts: [{ id: 'acc.bank', label: 'Bank account', type: 'bank', role: 'spending', balance: E(18000), prov: tapped }],
    answered: ['gameya.any'],
  },
  narrative: {
    mode: 'typed', lang: 'en',
    text: 'My salary is 22000 pounds. I rent a flat for 6500 a month. The club membership is 4500 a year, due in March.',
  },
  candidates: [
    { id: 't1', domain: 'incomes', data: { label: 'Monthly salary', value: E(22000) }, certainty: 'explicit', quote: 'My salary is 22000 pounds' },
    { id: 't2', ...set('housing', { status: 'rent' }), certainty: 'explicit', quote: 'I rent a flat' },
    { id: 't3', ...spend('housing.rent', E(6500)), certainty: 'explicit', quote: 'I rent a flat for 6500 a month', assumed: ['currency'] },
    { id: 't4', ...spend('leisure.entertainment', E(4500), yearly(3), { label: 'Club membership' }), certainty: 'explicit', quote: 'The club membership is 4500 a year, due in March', assumed: ['currency', 'date'] },
  ],
  // The "same as this one?" card: he taps "Same as Salary", so his pay is counted once.
  decisions: { t1: { answer: 'update' } },
  answers: [
    { q: 'due:spend.t3', facts: [spend('housing.rent', E(6500), monthly(1))] },
    { q: 'food.groceries', facts: [spend('food.groceries', E(4000))] },
    { q: 'utilities.bills', facts: [spend('utilities.electricity', E(500)), spend('utilities.internet', E(350), monthly(12)), spend('utilities.mobile', E(250)), spend('utilities.gas', E(100))] },
    { q: 'transport.any', facts: [spend('transport.ride_hailing', E(1500))] },
    { q: 'personal.any', facts: [spend('food.eating_out', E(2000)), spend('household.clothing', E(800))] },
    { q: 'debts.any', facts: [] },
    { q: 'savings.any', facts: [{ domain: 'accounts', data: { label: 'Savings account', type: 'savings', role: 'savings', balance: E(30000) } }] },
    { q: 'subs.any', facts: [sub('Video streaming', E(150), 10)] },
    { q: 'irregular.any', facts: [] },
    { q: 'support.family', facts: [] },
    { q: 'health.any', facts: [] },
    { q: 'goals.any', facts: [] },
  ],
}

export const PERSONAS: Loose = [karim, salma, hassan, nour, youssef, layla, mona, tamer]

/** The profile at each stage. Each stage only adds confirmed records to the one before it. */
export function stages(persona: Loose) {
  const s0 = persona.base
  const proposals = persona.candidates ? resolve(s0, persona.candidates, { utterance: persona.narrative.text, planCur: s0.planCur }) : []
  const s1 = persona.candidates ? apply(s0, proposals, persona.decisions ?? {}, { source: persona.narrative.mode, at: AT, utterance: `${persona.id}.u1` }) : s0
  const s2 = (persona.answers ?? []).reduce((p: Loose, a: Loose) => answer(p, a.q, a.facts, { at: AT }), s1)
  return { s0, proposals, s1, s2 }
}
