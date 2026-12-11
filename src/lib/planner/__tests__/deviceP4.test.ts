// Oracle P4 on the device's records (iOS + Samsung final check, dev bf1a8942). The debts are written the way the
// builder's record sheets write them (`debtPlanPatch` merged into the sheet payload, as useAddDebtSheet does), sent
// through the sync mapper and back, and read on 11 Dec: the brother's due day (1) has passed and no expected-back date
// was given. The oracle test sets the plan fields straight on its fixtures, so it never saw the sheet drop them.
import { describe, expect, test } from 'vitest'
import type { Debt, IncomeSource, PaymentMethod } from '@/lib/store/types'
import { debtPlanPatch, EMPTY_PLAN_DRAFT, personLender } from '@/lib/debts/planFields'
import { debtFromRow, debtToRow } from '@/lib/supabase/remote/mappers/debtMapper'
import { buildPlannerPlan, type PlannerState } from '../profile/fromState'
import { rankOrder } from '../review/choices'
import { saveFields } from '../flow/answers'
import type { AnswerStore } from '../profile/confirmAnswer'
import type { Loose } from '../types'

const NOW = new Date('2026-12-11T12:00:00Z')
const AT = '2026-12-11'
const OPENED = '2026-12-11T09:00:00.000Z'
const synced = (d: Debt): Debt => debtFromRow({ ...(debtToRow(d, 'u1') as Loose), id: d.id } as Loose)
const base = { createdAt: OPENED, currency: 'EGP', isGold: false, emoji: '💳', status: 'active', receivedVia: 'cash' } as const

// "Family or a friend" tile: a borrow from a person, agreed 1,000 a month on the 1st, "It strains a relationship", no date.
const brother = synced({
  ...base, id: 'd.bro', name: '', person: 'Brother', personName: 'Brother', startingBalance: 12000, debtType: 'personal', direction: 'i_owe', startDate: AT,
  ...debtPlanPatch('borrow', { ...EMPTY_PLAN_DRAFT, standing: 'relational', agreed: true, payment: '1000', dueDay: 1 }, { direction: 'i_owe', family: personLender('i_owe', false), payment: true }),
} as Debt)
// "A shop" tile: 2,500 × 8 on the 10th, "If a payment is missed: Legal action".
const fridge = synced({
  ...base, id: 'd.app', name: 'Fridge', person: 'Installment', startingBalance: 20000, debtType: 'installment', installmentCount: 8, installmentFrequency: 'monthly',
  installmentAmount: 2500, paymentDueDay: 10, startDate: '2026-12-10', installmentProvider: 'other', installmentProviderName: 'Shop',
  ...debtPlanPatch('installment', { ...EMPTY_PLAN_DRAFT, standing: 'legal' }),
} as Debt)
const card = synced({
  ...base, id: 'd.card', name: 'NBE', person: '', startingBalance: 15000, debtType: 'credit_card', linkedPaymentMethodId: 'pm.card', paymentDueDay: 20,
  ...debtPlanPatch('card', { ...EMPTY_PLAN_DRAFT, apr: '30', payment: '1500', paysInFull: 'no' }),
} as Debt)

const state = {
  profile: { id: 'u1', country: 'EG', financialProfile: null }, settings: { baseCurrency: 'EGP' },
  paymentMethods: [
    { id: 'pm.cur', name: 'Current account', type: 'bank_account', currency: 'EGP', isDefault: false, openingBalance: 2000, openingAt: OPENED } as PaymentMethod,
    { id: 'pm.card', name: 'NBE', type: 'credit_card', currency: 'EGP', isDefault: false } as PaymentMethod,
  ],
  incomeSources: [{ id: 'inc.sal', name: 'Salary', amount: 17000, currency: 'EGP', isRecurring: true, recurringFrequency: 'monthly', dayOfMonth: 1, effectiveStart: '2026-01-01', paymentMethodId: 'pm.cur' } as IncomeSource],
  subscriptions: [], savingsAccounts: [], investmentHoldings: [], goals: [], debts: [fridge, card, brother],
  expenses: [], incomeEvents: [], debtPayments: [], savingsTransactions: [], accountAdjustments: [],
  exchangeRates: { USD_EGP: 50 }, goldPricePerGram: 6000, goldPriceAvailable: true, lastRatesFetch: OPENED, lastGoldFetch: OPENED, plannerAnswers: [],
} as unknown as PlannerState

describe('P4 on the device records', () => {
  const plan: Loose = buildPlannerPlan(state, NOW).plan
  const owed = (id: string) => (plan.alloc.lines as Loose[]).find((l) => l.id === id && l.tier === 'owed')

  test('the sheet write keeps the plan fields through sync', () => {
    expect(brother).toMatchObject({ repaymentAgreed: true, standing: 'relational', installmentAmount: 1000, paymentDueDay: 1 })
    expect(fridge.standing).toBe('legal')
  })

  test("the brother's agreed 1,000 is owed this month though his due day passed and no date was given; nothing is re-asked", () => {
    expect(owed('d.bro#min')?.want).toBe(1000 * 100)
    const total = ['d.app#min', 'pm.card#min', 'd.bro#min'].reduce((s, id) => s + (owed(id)?.want ?? 0), 0)
    expect(total).toBe(5000 * 100)
    const asked = (plan.questions as Loose[]).map((q) => q.id)
    expect(asked.filter((id) => /^debt\.(expectation|standing|security):d\.(bro|app)$/.test(id))).toEqual([])
  })

  test('the instalment marked Legal action is suggested first', () => {
    expect(rankOrder(plan, null)).toEqual(['d.app', 'pm.card', 'd.bro'])
  })
})

// iOS recheck (dev b0c051c4): the builder asked the instalment's standing first ("Neither"); later the Debts sheet set
// "Legal action". The record is the source of truth for what its sheet holds: a standing on the record overrides an
// older builder answer about the same debt (the question is not asked again once the record has one).
describe('a standing set on the debt sheet after the builder answered "Neither"', () => {
  const open = synced({ ...fridge, standing: null } as Debt)
  const s0 = { ...state, debts: [open, card, brother] } as PlannerState
  const store: AnswerStore = { plannerAnswers: [], writePlannerAnswer: (a, drop) => { store.plannerAnswers = [...store.plannerAnswers.filter((x) => !drop.includes(x.id)), a] } }
  let n = 0
  const deps = { newId: () => `00000000-0000-4000-8000-${String(++n).padStart(12, '0')}`, now: () => new Date(NOW.getTime() + n * 1000) }

  test('the later Legal action on the record wins and the instalment leads the order again', () => {
    const { read, plan } = buildPlannerPlan(s0, NOW)
    const q = (plan.questions as Loose[]).find((x) => /^debt\.(standing|security):d\.app$/.test(x.id))
    expect(q, 'the builder asks the instalment standing').toBeTruthy()
    const neither = (q.options as string[]).find((o) => /^(Neither|No)$/.test(o))!
    expect(saveFields(store, read.profile, q, { choice: q.id.startsWith('debt.standing') ? [neither] : neither } as never, AT, deps)).toEqual({ ok: true })
    const answered = { ...s0, plannerAnswers: store.plannerAnswers } as PlannerState
    expect(rankOrder(buildPlannerPlan(answered, NOW).plan, null)[0]).not.toBe('d.app')
    // Later, on the Debts tab: Edit > If a payment is missed > Legal action (debtPlanPatch through updateDebt and sync).
    const edited = synced({ ...open, ...debtPlanPatch('installment', { ...EMPTY_PLAN_DRAFT, standing: 'legal' }) } as Debt)
    const after = buildPlannerPlan({ ...answered, debts: [edited, card, brother] } as PlannerState, NOW).plan
    expect(rankOrder(after, null)[0]).toBe('d.app')
  })
})
