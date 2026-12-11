// The five profiles of the independent builder oracle (docs/qa/prelaunch/builder-oracle.md on
// claude/buddget-financial-planning-arch-d0a0d2), built the way the app builds them: a store shaped like the finance
// store, read through `buildPlannerPlan` (the PlannerPage entry: selectPlannerRecords, the balance, debt and payday
// engines, the market cut, fromStore, buildPlan), with every answer written through the flow's own write path
// (`setPrefs`, `saveFields`, `saveNone`, `saveDebtOrder`, `saveSpare`) against the question the plan has open. The full
// output of each build is recorded in the snapshot; the oracle's figures are asserted beside it. Every difference from
// the oracle is classified in docs/qa/prelaunch/builder-ambiguities.md and in the PR (ENGINE BUG, ORACLE ERROR or an
// AMBIGUOUS-n id). Ambiguous cases assert what the engine does today, named by their id.
import { describe, expect, test } from 'vitest'
import { makePlannerWords } from '@/lib/i18n/planner/plannerWords'
import type { Debt, Goal, IncomeSource, PaymentMethod, PlannerAnswer, SavingsAccount, Subscription } from '@/lib/store/types'
import { saveFields, saveNone, saveSkip, setPrefs } from '../flow/answers'
import type { AnswerStore } from '../profile/confirmAnswer'
import { buildPlannerPlan, readPlanner, type PlannerState } from '../profile/fromState'
import { movesOf, rankOrder } from '../review/choices'
import { debtOrderOf } from '../review/help'
import { saveDebtOrder, saveSpare } from '../review/prefs'
import { goalRow, headlineOf, leanFreeText, spareRowText, spareText, spareWhyNot } from '../review/text'
import { shownColumn } from '../review/steps'
import type { Loose } from '../types'

// Midday UTC: the local day is 2026-12-10 in Cairo and in New York alike.
const NOW = new Date('2026-12-10T12:00:00Z')
const AT = '2026-12-10'
const EGP = 100
const en = makePlannerWords('en')

// ---- the store, shaped like the app's own records (each entered through its own sheet, start C). The debt and card
// sheets carry their "For your plan" fields (rate, standing, agreed schedule, card payment, pays in full: migration 0381). ----
const OPENED = '2026-12-01T00:00:00.000Z'
const bank = (id: string, balance: number): PaymentMethod => ({ id, name: 'Current account', type: 'bank_account', currency: 'EGP', isDefault: false, openingBalance: balance, openingAt: OPENED }) as PaymentMethod
const card = (id: string, name: string): PaymentMethod => ({ id, name, type: 'credit_card', currency: 'EGP', isDefault: false }) as PaymentMethod
const pocket = (id: string, balance: number): SavingsAccount => ({ id, name: 'Savings account', category: 'cash', type: 'savings_account', currency: 'EGP', currentBalance: balance, createdAt: OPENED }) as unknown as SavingsAccount
const salary = (amount: number, day: number, pm: string, extra: Partial<IncomeSource> = {}): IncomeSource =>
  ({ id: 'inc.sal', name: 'Salary', amount, currency: 'EGP', isRecurring: true, recurringFrequency: 'monthly', dayOfMonth: day, effectiveStart: '2026-01-01', paymentMethodId: pm, ...extra }) as IncomeSource
const debt = (d: Partial<Debt> & { id: string; name: string; startingBalance: number }): Debt =>
  ({ person: d.name, currency: 'EGP', isGold: false, createdAt: OPENED, status: 'active', direction: 'i_owe', ...d }) as Debt
const goal = (id: string, name: string, targetAmount: number, targetDate: string): Goal =>
  ({ id, name, type: 'saving', currency: 'EGP', targetAmount, targetDate, status: 'active', fundingMode: 'fixed', frequency: 'monthly', linkedSavingsAccountIds: [], linkedDebtIds: [], priority: 1 }) as unknown as Goal
const sub = (id: string, name: string, amount: number): Subscription => ({ id, name, amount, currency: 'EGP', billingCycle: 'monthly', status: 'active', createdAt: OPENED, updatedAt: OPENED }) as unknown as Subscription

function storeOf(over: Partial<Record<keyof PlannerState, unknown>>): PlannerState {
  return {
    profile: { id: 'u1', country: 'EG', financialProfile: null },
    settings: { baseCurrency: 'EGP' },
    paymentMethods: [], incomeSources: [], subscriptions: [], savingsAccounts: [], investmentHoldings: [], goals: [], debts: [],
    expenses: [], incomeEvents: [], debtPayments: [], savingsTransactions: [], accountAdjustments: [],
    exchangeRates: { USD_EGP: 50 }, goldPricePerGram: 6000, goldPriceAvailable: true, lastRatesFetch: '2026-12-10T08:00:00.000Z', lastGoldFetch: '2026-12-10T08:00:00.000Z',
    plannerAnswers: [],
    ...over,
  } as unknown as PlannerState
}

const STORES: Record<string, PlannerState> = {
  P1: storeOf({
    paymentMethods: [bank('pm.cib', 20000), card('pm.a', 'CIB Visa'), card('pm.b', 'NBE Mastercard')],
    incomeSources: [salary(75000, 25, 'pm.cib')],
    debts: [
      debt({ id: 'd.a', name: 'CIB Visa', debtType: 'credit_card', startingBalance: 3000, creditLimit: 30000, paymentDueDay: 5, linkedPaymentMethodId: 'pm.a', apr: 36, rateType: 'reducing', cardPayment: 150, paysInFull: 'no', standing: 'standard' }),
      debt({ id: 'd.b', name: 'NBE Mastercard', debtType: 'credit_card', startingBalance: 8000, creditLimit: 20000, paymentDueDay: 15, linkedPaymentMethodId: 'pm.b', apr: null, cardPayment: 400, paysInFull: 'no', standing: 'standard' }),
      debt({ id: 'd.car', name: 'Car instalment', debtType: 'installment', startingBalance: 210000, installmentAmount: 7000, installmentFrequency: 'monthly', installmentCount: 30, paymentDueDay: 28, installmentProviderName: 'Bank', apr: null, standing: 'priority' }),
      debt({ id: 'd.app', name: 'Appliance', debtType: 'installment', startingBalance: 15000, installmentAmount: 1500, installmentFrequency: 'monthly', installmentCount: 10, paymentDueDay: 28, installmentProviderName: 'valU', standing: 'standard' }),
    ],
  }),
  P2: storeOf({
    paymentMethods: [bank('pm.cur', 10000)], savingsAccounts: [pocket('sv.1', 35000)], incomeSources: [salary(50000, 27, 'pm.cur')],
    subscriptions: [sub('sub.gym', 'Gym', 600)], goals: [goal('g.laptop', 'Laptop', 30000, '2027-06-20')],
  }),
  P3: storeOf({
    paymentMethods: [bank('pm.cur', 8000)], savingsAccounts: [pocket('sv.1', 20000)], incomeSources: [salary(45000, 28, 'pm.cur')],
    goals: [goal('g.wed', 'Wedding', 300000, '2028-02-20')],
  }),
  // The household (2 adults, 2 children) is answered in the builder (ENGINE BUG B2), which opens the partner, allowance
  // and children questions.
  P4: storeOf({
    paymentMethods: [bank('pm.cur', 2000), card('pm.card', 'Credit card')], incomeSources: [salary(17000, 1, 'pm.cur')],
    debts: [
      debt({ id: 'd.app', name: 'Appliance', debtType: 'installment', startingBalance: 20000, installmentAmount: 2500, installmentFrequency: 'monthly', installmentCount: 8, paymentDueDay: 10, installmentProviderName: 'Shop', standing: 'legal' }),
      debt({ id: 'd.card', name: 'Credit card', debtType: 'credit_card', startingBalance: 15000, paymentDueDay: 20, linkedPaymentMethodId: 'pm.card', apr: 30, rateType: 'reducing', cardPayment: 1500, paysInFull: 'no', standing: 'standard' }),
      debt({ id: 'd.bro', name: 'Brother', debtType: 'personal', relationship: 'family', personName: 'Brother', startingBalance: 12000, installmentAmount: 1000, installmentFrequency: 'monthly', paymentDueDay: 1, repaymentAgreed: true }),
    ],
  }),
  P5: storeOf({
    paymentMethods: [bank('pm.cur', 15000)], savingsAccounts: [pocket('sv.1', 15000)],
    incomeSources: [{ id: 'inc.free', name: 'Freelance design', amount: 30000, currency: 'EGP', isRecurring: true, recurringFrequency: 'monthly', irregular: true, effectiveStart: '2026-01-01', paymentMethodId: 'pm.cur' } as IncomeSource],
    subscriptions: [sub('sub.adobe', 'Adobe', 1000)],
  }),
}

// ---- the device entry lookup (oracle "Device entry steps"); anything not listed is answered None ----
type Form = Record<string, string | string[] | Record<string, string>[]>
type Reply = Form | 'none' | 'skip'
const monthly = (name: string, amount: string) => ({ name, amount, often: 'Each month' })
const LOOKUP: Record<string, [RegExp, Reply][]> = {
  P1: [
    [/^household\.size$/, { adults: 'Just me', children: 'None' }],
    // The rest of each card and debt was entered on its sheet; these only answer if the builder asks again.
    [/^debt\.payment:pm\.a$/, { amount: '150', day: '5' }], [/^debt\.payment:pm\.b$/, { amount: '400', day: '15' }],
    [/^housing\.status$/, { choice: 'Rented' }], [/^housing\.cost$/, { amount: '10000', day: '1' }],
    [/^utilities\.bills$/, { bills: [{ name: 'Electricity', amount: '700' }, { name: 'Water', amount: '100' }, { name: 'Gas', amount: '100' }, { name: 'Internet', amount: '350' }, { name: 'Mobile', amount: '250' }] }],
    [/^food\.groceries$/, { amount: '5000' }],
    [/^car\.owned$/, { choice: 'Yes' }], [/^car\.instalment$/, { choice: 'Instalments left' }], [/^car\.fuel$/, { amount: '2500' }],
    // Council rule 13: the service question asks each month or each year; P1 pays 250 each month.
    [/^car\.car_service$/, { amount: '250', often: 'Each month' }],
    [/^car\.car_licence$/, { amount: '1200', due: '2027-12-20' }], [/^car\.car_insurance$/, { amount: '6000', due: '2027-12-20' }],
    [/^debt\.standing:d\.car$/, { choice: ['I could lose the car, the home or a service'] }], [/^debt\.standing:/, { choice: ['Neither'] }],
    // Card B's rate: "I don't know" is leaving the (non-critical) question open.
    [/^debt\.apr:pm\.a$/, { rate: '36', type: 'On the balance left' }], [/^debt\.apr:pm\.b$/, 'skip'],
    [/^card\.inFull:/, { choice: 'No' }], [/^card\.costs:/, { choice: ['None of them'] }],
    [/^lifestyle$/, { items: [monthly('Eating out', '3000'), monthly('Clothes and personal', '2000')] }],
  ],
  P2: [
    [/^household\.size$/, { adults: 'Just me', children: 'None' }],
    [/^housing\.status$/, { choice: 'Rented' }], [/^housing\.cost$/, { amount: '6000', day: '5' }],
    [/^utilities\.bills$/, { bills: [{ name: 'Electricity', amount: '400' }, { name: 'Water', amount: '100' }, { name: 'Gas', amount: '100' }, { name: 'Internet', amount: '250' }, { name: 'Mobile', amount: '150' }] }],
    [/^food\.groceries$/, { amount: '3000' }], [/^car\.owned$/, { choice: 'No' }], [/^transport\.any$/, { rides: [{ name: 'Transport', amount: '1500' }] }],
    [/^support\.family$/, { people: [{ name: 'Parents', amount: '2000' }] }], [/^support\.relies:/, { choice: 'No' }],
    [/^lifestyle$|^personal\.any$/, { items: [monthly('Eating out', '2500'), monthly('Clothes', '1500')] }],
    [/^goal\.indexed:/, { choice: 'The price is fixed' }],
  ],
  P3: [
    [/^household\.size$/, { adults: 'Just me', children: 'None' }],
    [/^housing\.status$/, { choice: 'Rented' }], [/^housing\.cost$/, { amount: '5000', day: '1' }],
    [/^utilities\.bills$/, { bills: [{ name: 'Utilities', amount: '800' }] }],
    [/^food\.groceries$/, { amount: '3500' }], [/^car\.owned$/, { choice: 'No' }], [/^transport\.any$/, { rides: [{ name: 'Transport', amount: '2000' }] }],
    [/^lifestyle$|^personal\.any$/, { items: [monthly('Eating out', '3000'), monthly('Personal', '1500')] }],
    [/^goal\.indexed:/, { choice: 'The price is fixed' }],
  ],
  P4: [
    [/^debt\.payment:pm\.card$/, { amount: '1500', day: '20' }],
    [/^housing\.status$/, { choice: 'Rented' }], [/^housing\.cost$/, { amount: '4500', day: '1' }],
    [/^utilities\.bills$/, { bills: [{ name: 'Utilities', amount: '1200' }] }],
    [/^household\.size$/, { adults: 'Two', children: 'Two' }],
    [/^household\.partner$/, { choice: 'No, not working at the moment' }],
    [/^household\.allowance$/, { amount: '5000' }], [/^allowance\.covers$/, { choice: ['Groceries'] }],
    [/^children\.costs$/, { items: [monthly('Tutoring', '1500')] }],
    [/^car\.owned$/, { choice: 'No' }], [/^transport\.any$/, { rides: [{ name: 'Transport', amount: '1000' }] }],
    [/^debt\.standing:d\.app$/, { choice: ['I signed cheques or a trust receipt for it'] }], [/^debt\.standing:/, { choice: ['Neither'] }],
    [/^debt\.apr:pm\.card$/, { rate: '30', type: 'On the balance left' }],
    [/^card\.inFull:/, { choice: 'No' }], [/^card\.costs:/, { choice: ['None of them'] }],
    [/^lifestyle$|^personal\.any$/, { items: [monthly('Outings', '500')] }],
  ],
  P5a: [
    [/^income\.low:/, { amount: '22000' }], [/^income\.window:/, { choice: 'Yes', from: '5', to: '10' }],
    [/^household\.size$/, { adults: 'Just me', children: 'None' }],
    [/^housing\.status$/, { choice: 'Rented' }], [/^housing\.cost$/, { amount: '7000', day: '1' }],
    [/^utilities\.bills$/, { bills: [{ name: 'Utilities', amount: '1000' }] }],
    [/^food\.groceries$/, { amount: '4000' }], [/^car\.owned$/, { choice: 'No' }], [/^transport\.any$/, { rides: [{ name: 'Transport', amount: '1500' }] }],
    [/^lifestyle$|^personal\.any$/, { items: [monthly('Eating out', '2000')] }],
  ],
}
LOOKUP.P2y = [[/^support\.relies:/, { choice: 'Yes' }], ...LOOKUP.P2]
LOOKUP.P5b = [[/^income\.low:/, 'skip'], ...LOOKUP.P5a.slice(1)]

// ---- the run: the store's answers are the store's own log, written through the flow ----
interface Run { store: AnswerStore; asked: string[]; state: PlannerState }
const stateOf = (r: Run): PlannerState => ({ ...r.state, plannerAnswers: r.store.plannerAnswers as PlannerAnswer[] })
const planOf = (r: Run): Loose => buildPlannerPlan(stateOf(r), NOW).plan

let n = 0
const deps = { newId: () => `00000000-0000-4000-8000-${String(++n).padStart(12, '0')}`, now: () => new Date(NOW.getTime() + n * 1000) }

function run(profile: string, intent: 'debt' | 'save' | 'goal', intentGoal: string | null = null): Run {
  const state = STORES[profile] ?? STORES[profile.slice(0, 2)]
  const store: AnswerStore = { plannerAnswers: [], writePlannerAnswer: (a, drop) => { store.plannerAnswers = [...store.plannerAnswers.filter((x) => !drop.includes(x.id)), a] } }
  const r: Run = { store, asked: [], state }
  setPrefs(store, { intent, intentGoal, spare: null }, deps)
  const table = LOOKUP[profile]
  const seen = new Set<string>()
  for (let i = 0; i < 100; i++) {
    const s = stateOf(r)
    const { read, plan } = buildPlannerPlan(s, NOW)
    const q = (plan.questions as Loose[]).find((x) => !seen.has(x.id))
    if (!q) break
    seen.add(q.id)
    const reply = table.find(([re]) => re.test(q.id))?.[1] ?? 'none'
    r.asked.push(`${q.id}${q.critical ? '!' : ''}=${reply === 'none' || reply === 'skip' ? reply : 'answer'}`)
    if (reply === 'skip') continue
    const out = reply === 'none' ? saveNone(store, read.profile, q, AT, deps) : saveFields(store, read.profile, q, reply, AT, deps)
    expect(out, `${profile} ${q.id}`).toEqual({ ok: true })
  }
  // The profile the plan reads is the one the page reads.
  expect(readPlanner(stateOf(r), NOW).profile).toBeTruthy()
  return r
}

// ---- what is recorded: every line, amount, status, debt order, reserve, goals, free, spare rows and messages ----
const money = (minor: number) => minor / EGP
function record(plan: Loose) {
  const a = plan.alloc
  return {
    status: plan.status,
    lines: (a.lines as Loose[]).map((l) => `${l.tier} ${l.id} want ${money(l.want)} funded ${money(l.funded)}`),
    income: money(a.income), free: money(a.free), shortfall: money(a.shortfall), undistributed: money(a.undistributed),
    rankNeeded: a.rankNeeded, firstMissed: a.firstMissed ?? null, suggestedOrder: a.suggestedOrder ?? null,
    costly: { target: a.costlyTarget ?? null, threshold: a.costlyThreshold ?? null, basis: a.costlyBasis ?? null },
    debtOrder: debtOrderOf(plan).map((d) => `${d.id} ${d.date ?? '-'}`),
    proposedOrder: plan.debts?.proposedOrder ?? null,
    reserve: { essentialMonthly: money(plan.n.essentialMonthly), knownOngoing: money(plan.n.knownOngoing), reserve: plan.n.reserve },
    goals: plan.goals,
    spare: plan.spare,
    verdict: plan.verdict,
    open: (plan.questions as Loose[]).map((q) => `${q.id}${q.critical ? '!' : ''}`),
    messages: {
      headline: headlineOf(en, plan),
      spareWhyNot: spareWhyNot(en, plan),
      spare: plan.spare ? spareText(en, plan, plan.spare) : null,
      rows: plan.spare ? (plan.spare.rows as Loose[]).map((row, i) => spareRowText(en, plan, row, i)) : [],
    },
  }
}
const lineOf = (plan: Loose, id: string) => (plan.alloc.lines as Loose[]).find((l) => l.id === id)
const funded = (plan: Loose, id: string) => money(lineOf(plan, id)?.funded ?? 0)
const tier = (plan: Loose, t: string) => money((plan.alloc.lines as Loose[]).filter((l) => l.tier === t).reduce((s, l) => s + l.funded, 0))
const balanced = (plan: Loose) => (plan.alloc.lines as Loose[]).reduce((s, l) => s + l.funded, 0) + plan.alloc.free + (plan.alloc.undistributed ?? 0)

describe('P1 debt-heavy (Get out of debt)', () => {
  const r = run('P1', 'debt')
  const plan = planOf(r)

  test('the full output', () => {
    expect({ asked: r.asked, ...record(plan) }).toMatchSnapshot()
  })

  test('nothing entered on a card or debt sheet is asked again (ENGINE BUG B3)', () => {
    for (const q of ['debt.payment:', 'debt.standing:', 'card.inFull:', 'debt.apr:pm.a']) expect(r.asked.filter((x) => x.startsWith(q))).toEqual([])
  })

  test('status ok with Card B rate unknown (AMBIGUOUS-14: the engine keeps it ok; the rate question stays open, non-critical)', () => {
    expect(plan.status).toBe('ok')
    expect(record(plan).open).toEqual(['debt.apr:pm.b'])
    expect(balanced(plan)).toBe(plan.alloc.income)
  })

  test('yearly car costs are paced over the 12 months to their next due date (ENGINE BUG B1: the year of the due date was dropped)', () => {
    expect(funded(plan, 'spend.car.car_licence.0')).toBe(100)
    expect(funded(plan, 'spend.car.car_insurance.0')).toBe(500)
    expect(plan.n.irregular.find((x: Loose) => x.id === 'spend.car.car_licence.0').due).toBe('2027-12-20')
  })

  test('needs, known costs, owed list, lifestyle (council rule 13: a monthly service is a need)', () => {
    expect(tier(plan, 'needs')).toBe(19250)
    expect(tier(plan, 'known')).toBe(600)
    expect(tier(plan, 'owed')).toBe(9050)
    expect(tier(plan, 'living')).toBe(5000)
  })

  test('reserve and costly debt', () => {
    // Council rules 1 and 13: 28,300 × 12/52 = 6,530.77, paced 1,088.47; fuller 3,340.39; free 36,643.99, as in the oracle.
    expect(funded(plan, 'reserve.starter')).toBe(1088.47)
    expect(funded(plan, 'pm.a#extra')).toBe(27.15)
    expect(funded(plan, 'pm.b#extra')).toBe(0)
    expect(funded(plan, 'reserve.full')).toBe(3340.39)
    expect(plan.alloc.free).toBe(3664399)
  })

  test('council rule 17: known rates, then unknown rates that can take extra, then instalments by smaller balance', () => {
    expect(plan.debts.proposedOrder).toEqual(['pm.a', 'pm.b', 'd.app', 'd.car'])
  })

  test('council rule 4: Card B (rate unknown) gets no amount, only its rate question; left over 33,743.99', () => {
    const sp = plan.spare
    expect(sp.cushion).toBe(28900 * EGP)
    expect(sp.rows.map((x: Loose) => [x.id, money(x.amount), Boolean(x.needsRate)])).toEqual([['pm.a', 2900, false], ['pm.b', 0, true]])
    expect(money(sp.rows[0].cap)).toBe(2912.85)
    expect(money(sp.left)).toBe(33743.99)
    expect(spareRowText(en, plan, sp.rows[1], 1).text).toBe("Add NBE Mastercard's rate to size this.")
  })

  test('after Accept on Card A the plan moves exactly that amount; the rate row cannot be accepted', () => {
    const before = plan.alloc.free
    expect(saveSpare(r.store, { 'pm.a': true, 'pm.b': true })).toEqual({ ok: true })
    const after = planOf(r)
    expect(funded(after, 'pm.a#extra')).toBe(27.15 + 2900)
    expect(funded(after, 'pm.b#extra')).toBe(0)
    expect(after.alloc.free).toBe(before - 2900 * EGP)
    expect(balanced(after)).toBe(after.alloc.income)
    expect(record(after)).toMatchSnapshot()
    saveSpare(r.store, {})
  })
})

describe('P2 saver (Save more)', () => {
  const r = run('P2', 'save')
  const plan = planOf(r)
  test('the full output', () => {
    expect({ asked: r.asked, ...record(plan) }).toMatchSnapshot()
  })

  test('the lines', () => {
    expect(plan.status).toBe('ok')
    expect(tier(plan, 'needs')).toBe(11500)
    expect(tier(plan, 'known')).toBe(0)
    expect(funded(plan, 'spend.support.family.0')).toBe(2000)
    expect(lineOf(plan, 'spend.support.family.0').tier).toBe('owed')
    expect(tier(plan, 'living')).toBe(4600)
    expect(funded(plan, 'reserve.starter')).toBe(0)
    expect(funded(plan, 'g.laptop')).toBe(5000)
    expect(balanced(plan)).toBe(plan.alloc.income)
  })

  test('council rule 15: the parents would not rely on the money, so no extra month: 3 × 13,500 = 40,500, pace 229.17', () => {
    expect(plan.n.reserve.months).toBe(3)
    expect(funded(plan, 'reserve.full')).toBe(229.17)
    expect(money(plan.alloc.free)).toBe(26670.83)
  })

  test('D48 (council rule 10: support counts in the cushion): reserve 5,250 and laptop 7,900', () => {
    const sp = plan.spare
    expect(money(sp.cushion)).toBe(13500)
    expect(sp.rows.map((x: Loose) => [x.id, money(x.amount)])).toEqual([['reserve.full', 5250], ['g.laptop', 7900]])
  })

  test('council rule 15, yes: they would rely on it, +1 month with its reason: 54,000, pace 791.67, one reserve row of 12,600', () => {
    const y = planOf(run('P2y', 'save'))
    expect(y.n.reserve.months).toBe(4)
    expect(y.n.reserve.reasons.map((x: Loose) => x.why)).toContain('family relies on you')
    expect(funded(y, 'reserve.full')).toBe(791.67)
    expect(money(y.alloc.free)).toBe(26108.33)
    expect(y.spare.rows.map((x: Loose) => [x.id, money(x.amount)])).toEqual([['reserve.full', 12600]])
  })
})

describe('P3 goal-focused (Plan a big goal)', () => {
  const r = run('P3', 'goal', 'g.wed')
  const plan = planOf(r)
  test('the full output', () => {
    expect({ asked: r.asked, ...record(plan) }).toMatchSnapshot()
  })

  test('matches the oracle: wedding 21,428.58 first, fuller 579.17, free 7,192.25, no proposal', () => {
    expect(plan.status).toBe('ok')
    expect(tier(plan, 'needs')).toBe(11300)
    expect(tier(plan, 'living')).toBe(4500)
    expect(funded(plan, 'reserve.starter')).toBe(0)
    expect(funded(plan, 'g.wed')).toBe(21428.58)
    expect(funded(plan, 'reserve.full')).toBe(579.17)
    expect(money(plan.alloc.free)).toBe(7192.25)
    expect(plan.goals[0]).toMatchObject({ id: 'g.wed', onTime: true, months: 14 })
    expect(plan.spare).toBeNull()
    expect(spareWhyNot(en, plan)).toBe('No suggestion for spare money: what is left over stays as your cushion for surprises.')
    expect(balanced(plan)).toBe(plan.alloc.income)
  })

  test('council rule 8: the plan keeps piastres; the shown column is whole pounds and adds up to the income', () => {
    expect(lineOf(plan, 'g.wed').funded).toBe(2142858)
    expect(headlineOf(en, plan).text).toContain('7,192 EGP')
    const c = shownColumn(plan)
    expect(c.free).toBe(7192 * EGP)
    expect(c.steps.reduce((t, x) => t + x.amount, 0) + c.held + c.free).toBe(45000 * EGP)
  })

  test('expert review (c): the price question unanswered, the wedding (14 months away) rises at the 12.7% base, labelled as assumed', () => {
    const s = stateOf(r)
    const open = buildPlannerPlan({ ...s, plannerAnswers: s.plannerAnswers.filter((a) => !a.q.startsWith('goal.indexed')) } as PlannerState, NOW).plan as Loose
    const g = open.n.goals[0]
    expect(g).toMatchObject({ indexed: true, indexedBy: 'default', targetToday: 300000 * EGP })
    // 300,000 × (1 + monthly 12.7%)^14; paced over 14 pay days; free is what is left. Still no proposal (free < cushion).
    expect(money(g.target)).toBe(344904.74)
    expect(funded(open, 'g.wed')).toBe(24636.06)
    expect(money(open.alloc.free)).toBe(3984.77)
    expect(open.spare).toBeNull()
    expect(balanced(open)).toBe(open.alloc.income)
  })

  test('council rule 19: the first pay-day move is the regular amount, 22,007.75, with no catch-up; 14 pay days to the date', () => {
    const first = movesOf(plan).find((m) => m.kind === 'move')!
    expect(first).toMatchObject({ date: '2026-12-28', amount: 2200775, onPayday: true })
    expect('catchUp' in first).toBe(false)
    expect(plan.n.goals[0]).toMatchObject({ payDays: 14, pace: 2142858, beforePayday: false, fewerPaydays: false })
  })

  test('council rule 19: a date before the next pay day gets no pace and says so; the status does not change', () => {
    const s = stateOf(r)
    const early = buildPlannerPlan({ ...s, goals: [{ ...s.goals[0], targetDate: '2026-12-20' }] } as PlannerState, NOW).plan as Loose
    expect(early.n.goals[0]).toMatchObject({ payDays: 0, pace: 0, beforePayday: true })
    expect(early.status).toBe('ok')
    expect(goalRow(early.goals[0]).beforePayday).toBe(true)
  })

  test('council rule 19: a second income on the same pay date does not double the pace', () => {
    const s = stateOf(r)
    const second = { ...s.incomeSources[0], id: 'inc.side', name: 'Side job', amount: 1000 }
    const two = buildPlannerPlan({ ...s, incomeSources: [...s.incomeSources, second] } as PlannerState, NOW).plan as Loose
    expect(two.n.payPerMonth).toBe(1)
    expect(two.n.goals[0]).toMatchObject({ payDays: 14, pace: 2142858 })
  })
})

describe('P4 shortfall (Get out of debt)', () => {
  const r = run('P4', 'debt')
  const plan = planOf(r)
  test('the full output, before ranking', () => {
    expect({ asked: r.asked, ...record(plan) }).toMatchSnapshot()
  })

  test('before ranking: needs in full, 3,800 not yet shared out, short 1,200, the appliance flagged legal and suggested first', () => {
    expect(plan.status).toBe('shortfall')
    // ENGINE BUG B2: the household is asked, so the partner, allowance and its cover are reached; groceries are not asked.
    // AMBIGUOUS-18 (question order): groceries come before the allowance, so they are asked and answered None.
    expect(r.asked.filter((x) => /^(household|allowance|food)\./.test(x))).toEqual(['household.size=answer', 'household.partner!=answer', 'food.groceries=none', 'household.allowance=answer', 'allowance.covers=answer'])
    expect(readPlanner(stateOf(r), NOW).profile.household).toMatchObject({ adults: 2, children: [{}, {}], partner: { earns: false }, allowanceCovers: ['groceries'] })
    expect(tier(plan, 'needs')).toBe(13200)
    expect(money(plan.alloc.undistributed)).toBe(3800)
    expect(money(plan.alloc.shortfall)).toBe(1200)
    expect(plan.alloc.rankNeeded).toBe(true)
    expect(funded(plan, 'spend.lifestyle.0')).toBe(0)
    expect(money(plan.alloc.free)).toBe(0)
    expect(plan.spare).toBeNull()
    expect(record(plan).open).toEqual(['debts.rank!'])
    // ENGINE BUG B3: the brother's agreed 1,000 a month (repaymentAgreed on his debt sheet) is on the owed list.
    expect(lineOf(plan, 'd.bro#min')).toMatchObject({ tier: 'owed', want: 1000 * EGP })
    expect(plan.debts.perDebt.find((d: Loose) => d.id === 'd.app').legalRisk).toBe(true)
    expect(rankOrder(plan, null)).toEqual(['d.app', 'pm.card', 'd.bro'])
  })

  test('after Confirm with the pre-filled order: appliance 2,500, card 1,300 of 1,500, brother 0; first unmet the card, short 200', () => {
    expect(saveDebtOrder(r.store, rankOrder(plan, null))).toEqual({ ok: true })
    const after = planOf(r)
    expect(after.status).toBe('shortfall')
    expect(funded(after, 'd.app#min')).toBe(2500)
    expect(funded(after, 'pm.card#min')).toBe(1300)
    expect(funded(after, 'd.bro#min')).toBe(0)
    expect(after.alloc.firstMissed).toBe('Credit card payment')
    expect(money(after.alloc.shortfall)).toBe(1200)
    expect(money(after.alloc.undistributed)).toBe(0)
    expect(balanced(after)).toBe(after.alloc.income)
    expect(record(after)).toMatchSnapshot()
  })

  test('brother before card: card 300 of 1,500, still the first unmet', () => {
    saveDebtOrder(r.store, ['d.app', 'd.bro', 'pm.card'])
    const after = planOf(r)
    expect(funded(after, 'd.bro#min')).toBe(1000)
    expect(funded(after, 'pm.card#min')).toBe(300)
    expect(after.alloc.firstMissed).toBe('Credit card payment')
  })
})

describe('P5 variable income (Save more)', () => {
  const a = run('P5a', 'save')
  const b = run('P5b', 'save')
  const pa = planOf(a)
  const pb = planOf(b)
  test('the full output', () => {
    expect({ asked: a.asked, ...record(pa) }).toMatchSnapshot()
    expect({ asked: b.asked, ...record(pb) }).toMatchSnapshot()
  })

  test('P5a slow month answered: the usual month (D39), 6 months of reserve (expert review (e): 3 + 3; was 5), lean covered, no proposal (2-month cushion)', () => {
    expect(pa.status).toBe('ok')
    expect(money(pa.alloc.income)).toBe(30000)
    expect(tier(pa, 'needs')).toBe(13500)
    // AMBIGUOUS-13: Adobe is a subscription, planned as lifestyle.
    expect(tier(pa, 'living')).toBe(3000)
    // Expert review (e): (13,500 × 6 − 15,000) ÷ 24 = 2,750 (was 2,187.50 on 5 months); free 10,750 (was 11,312.50).
    expect(pa.n.reserve.months).toBe(6)
    expect(funded(pa, 'reserve.full')).toBe(2750)
    expect(money(pa.alloc.free)).toBe(10750)
    expect(pa.verdict.lean).toMatchObject({ income: 22000 * EGP, shortOnNeeds: 0, fallback: false })
    expect(pa.spare).toBeNull()
    // ENGINE BUG B4: the pay-day window is asked and lands on the income as a monthly window, the 5th to the 10th.
    expect(a.asked).toContain('income.window:inc.free=answer')
    expect(readPlanner(stateOf(a), NOW)?.profile.incomes?.[0]?.cadence).toEqual({ type: 'monthly', window: [5, 10] })
  })

  test('P5b slow month skipped: needs_info, 80% fallback 24,000 labelled, reading A of AMBIGUOUS-2 (lines as P5a), no proposal', () => {
    expect(pb.status).toBe('needs_info')
    expect(pb.verdict.lean).toMatchObject({ income: 24000 * EGP, fallback: true })
    expect(pb.verdict.covered).toBeNull()
    expect(money(pb.alloc.free)).toBe(10750)
    expect(pb.spare).toBeNull()
    expect(record(pb).open).toEqual(['income.low:inc.free!'])
    // Council rule 2: the slow month's figure is shown beside free.
    expect(leanFreeText(en, pb)).toBe('In a slow month (24,000 EGP, assumed): 4,750 EGP free')
  })
})

describe('Samsung round 4 (device-1210)', () => {
  test('finding 8: a brother entered on the family sheet (no "For" name, no country yet) is must-pay, named and rankable', () => {
    const bro = { ...STORES.P4.debts[2], name: '', relationship: undefined, standing: 'relational', repaymentAgreed: true }
    STORES.P4dev = { ...STORES.P4, profile: { ...STORES.P4.profile, country: undefined }, debts: [STORES.P4.debts[0], STORES.P4.debts[1], bro] } as PlannerState
    LOOKUP.P4dev = LOOKUP.P4
    const plan = planOf(run('P4dev', 'debt'))
    expect(lineOf(plan, 'd.bro#min')).toMatchObject({ tier: 'owed', want: 1000 * EGP, label: 'Brother payment' })
    expect(money(plan.alloc.shortfall)).toBe(1200)
    // Finding 9: the appliance the user marked "Legal action" comes first, as the sheet's own copy says.
    expect(rankOrder(plan, null)).toEqual(['d.app', 'pm.card', 'd.bro'])
  })

  test('finding 10 (council-taxi-need): Taxi answered to "How do you get around?" plans exactly like Bus', () => {
    const as = (way: string): Loose => {
      const key = `P2${way}`
      STORES[key] = STORES.P2
      LOOKUP[key] = [[/^transport\.any$/, { rides: [{ name: way, amount: '1500' }] }], ...LOOKUP.P2]
      return planOf(run(key, 'save'))
    }
    const taxi = as('Taxi')
    const bus = as('Bus')
    expect(tier(taxi, 'needs')).toBe(11500)
    expect(tier(taxi, 'living')).toBe(4600)
    expect(money(taxi.alloc.free)).toBe(money(bus.alloc.free))
    expect(taxi.spare.rows.map((x: Loose) => [x.id, money(x.amount)])).toEqual([['reserve.full', 5250], ['g.laptop', 7900]])
  })
})

describe('Samsung round 4: one free figure per screen (finding 13)', () => {
  const shown = (plan: Loose) => `${(shownColumn(plan).free / EGP).toLocaleString('en-US')} EGP`
  test('P1: the headline says the free figure the Unplanned tile shows', () => {
    const plan = planOf(run('P1', 'debt'))
    expect(headlineOf(en, plan).text).toContain(shown(plan))
  })
  test('P5a: the slow-month sentence starts from the shown free figure', () => {
    const plan = planOf(run('P5a', 'save'))
    const slow = (shownColumn(plan).free - (plan.alloc.income - plan.verdict.lean.income)) / EGP
    expect(leanFreeText(en, plan)).toContain(`${slow.toLocaleString('en-US')} EGP free`)
  })
})

describe('Samsung round 4: an instalment that starts later (finding 11)', () => {
  test('the appliance starting 10 Jan 2027 is not paid on 10 Dec 2026', () => {
    STORES.P4late = { ...STORES.P4, debts: [{ ...STORES.P4.debts[0], startDate: '2027-01-10' }, ...STORES.P4.debts.slice(1)] } as PlannerState
    LOOKUP.P4late = LOOKUP.P4
    const plan = planOf(run('P4late', 'debt'))
    const pays = (plan.cashflow.periods as Loose[]).flatMap((p) => p.due as Loose[]).filter((d) => /Appliance/.test(d.label))
    expect(pays[0]?.date).toBe('2027-01-10')
  })
})

describe('Samsung round 4: pay days follow the app\'s own weekend (finding 14)', () => {
  test('P2 in Cairo (Fri-Sat weekend): pay day 27 is Sunday 27 Dec, as the income sheet shows, not Friday 25', () => {
    STORES.P2cai = { ...STORES.P2, settings: { baseCurrency: 'EGP', timezone: 'Africa/Cairo' } } as PlannerState
    LOOKUP.P2cai = LOOKUP.P2
    const move = movesOf(planOf(run('P2cai', 'save'))).find((m) => m.kind === 'move' && m.onPayday)
    expect(move?.date).toBe('2026-12-27')
  })
})

describe('Samsung round 4: an earlier "expects it back" answer does not undo an agreed schedule (finding 8, existing accounts)', () => {
  test('the brother answered "by 1 Dec 2027" while the switch was hidden, then the switch is turned on: must-pay 1,000', () => {
    const bro = { ...STORES.P4.debts[2], name: '', standing: 'relational', repaymentAgreed: null }
    STORES.P4old = { ...STORES.P4, debts: [STORES.P4.debts[0], STORES.P4.debts[1], bro] } as PlannerState
    LOOKUP.P4old = [[/^debt\.expectation:d\.bro$/, { when: '2027-12-01' }], ...LOOKUP.P4]
    const r = run('P4old', 'debt')
    expect(r.asked).toContain('debt.expectation:d.bro=answer')
    const flipped = { ...r, state: { ...r.state, debts: [STORES.P4.debts[0], STORES.P4.debts[1], { ...bro, repaymentAgreed: true }] } as PlannerState }
    expect(lineOf(planOf(flipped), 'd.bro#min')).toMatchObject({ tier: 'owed', want: 1000 * EGP })
  })
})

describe('Samsung round 4: an answered question can be skipped again (finding 16)', () => {
  test('P5a: the slow month answered, then skipped on Change, reads as P5b (open, 80% fallback)', () => {
    const r = run('P5a', 'save')
    expect(saveSkip(r.store, 'income.low:inc.free', deps)).toEqual({ ok: true })
    const plan = planOf(r)
    expect(record(plan).open).toEqual(['income.low:inc.free!'])
    expect(plan.verdict.lean).toMatchObject({ income: 24000 * EGP, fallback: true })
  })
})

describe('iOS round 13b: P5a as entered on the device, no current account recorded (council-opening-balance.md)', () => {
  const noAccount = { ...STORES.P5, paymentMethods: [], incomeSources: STORES.P5.incomeSources.map((i) => ({ ...i, paymentMethodId: undefined })) } as PlannerState
  STORES.P5dev = noAccount
  STORES.P5dev15 = noAccount
  STORES.P5dev0 = noAccount
  STORES.P5zero = { ...STORES.P5, paymentMethods: [bank('pm.cur', 0)] } as PlannerState
  LOOKUP.P5dev = [[/^cash\.now$/, 'skip'], ...LOOKUP.P5a]
  LOOKUP.P5dev15 = [[/^cash\.now$/, { amount: '15000' }], ...LOOKUP.P5a]
  LOOKUP.P5dev0 = [[/^cash\.now$/, { amount: '0' }], ...LOOKUP.P5a]
  LOOKUP.P5zero = LOOKUP.P5a

  test('cash on hand not known: no short week is claimed from an assumed 0; "cash.now" is asked, not needed, with the income', () => {
    const r = run('P5dev', 'save')
    const plan = planOf(r)
    expect(plan.status).toBe('ok')
    expect(plan.verdict.cashShortOn).toBeNull()
    expect(plan.cashflow.runsOutOn).toBeNull()
    expect(plan.cashflow.lean).toBeNull()
    expect(plan.cashflow.openingUnknownGap).toBeGreaterThan(0)
    expect(plan.quality.level).toBe('indicative')
    const q = (plan.questions as Loose[]).find((x) => x.id === 'cash.now')
    expect(q?.critical).toBe(false)
    expect(q?.domain).toBe('income')
    expect(plan.questionSummary.needed).toBe(0)
    expect(money(plan.alloc.free)).toBe(10750)
  })

  test('answered 15,000: the oracle\'s P5a (ok, the 1,682 short week covered by savings)', () => {
    const plan = planOf(run('P5dev15', 'save'))
    const oracle = planOf(run('P5a', 'save'))
    expect(plan.status).toBe('ok')
    expect(plan.questions.some((x: Loose) => x.id === 'cash.now')).toBe(false)
    expect(plan.cashflow.timingGap).toBe(oracle.cashflow.timingGap)
    expect(plan.cashflow.note?.amount).toBe(oracle.cashflow.note?.amount)
    expect(money(plan.alloc.free)).toBe(money(oracle.alloc.free))
  })

  test('answered 0, or a current account recorded at 0: the short week is real and named', () => {
    for (const id of ['P5dev0', 'P5zero']) {
      const plan = planOf(run(id, 'save'))
      expect(plan.status, id).toBe('timing_gap')
      expect(plan.verdict.cashShortOn, id).toBe('2026-12-10')
      expect(plan.questions.some((x: Loose) => x.id === 'cash.now'), id).toBe(false)
    }
  })

  test('the oracle\'s P5a (current account 15,000) never asks it', () => {
    expect(run('P5a', 'save').asked.some((x) => x.startsWith('cash.now'))).toBe(false)
  })
})
