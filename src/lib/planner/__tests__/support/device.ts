// The Android device user of rounds 4 and 5 (s1): salary 5,500, a card, money owed to family and an instalment, read
// through `fromStore`, with answers written through the flow's own write path, never hand-made plan objects.
import { expect } from 'vitest'
import type { PlannerAnswer } from '@/lib/store/types'
import { SNAPSHOT } from '../../__fixtures__/snapshot'
import { buildPlan } from '../../engine/plan'
import { fromStore, type BuilderAnswer, type PlannerRecords } from '../../profile/fromStore'
import type { AnswerStore } from '../../profile/confirmAnswer'
import { saveFields, setPrefs } from '../../flow/answers'
import type { Loose } from '../../types'

export const AT = '2026-12-09'
export const S1 = {
  id: 's1',
  profile: { country: 'EG', currency: 'EGP', financialProfile: { housing: 'rent' } },
  paymentMethods: [
    { id: 'pm.bank', name: 'Bank', type: 'bank_account', currency: 'EGP', balance: 12000 },
    { id: 'pm.qnb', name: 'QNB card', type: 'credit_card', currency: 'EGP' },
  ],
  incomeSources: [{ id: 'inc.sal', name: 'Salary', amount: 5500, currency: 'EGP', recurringFrequency: 'monthly', dayOfMonth: 25, nextPayday: '2026-12-25', paymentMethodId: 'pm.bank' }],
  subscriptions: [], savingsAccounts: [], holdings: [],
  debts: [
    { id: 'd.qnb', name: 'QNB credit card', debtType: 'credit_card', direction: 'i_owe', currency: 'EGP', balance: 8420, linkedPaymentMethodId: 'pm.qnb' },
    { id: 'd.rent', name: 'Rent help', debtType: 'personal', direction: 'i_owe', personName: 'Ali', currency: 'EGP', balance: 3000 },
    { id: 'd.phone', name: 'Phone installment', debtType: 'installment', direction: 'i_owe', installmentProviderName: 'valU', currency: 'EGP', balance: 9000 },
  ],
  goals: [],
} as unknown as PlannerRecords

const ids = (() => { let n = 0; return () => `00000000-0000-4000-8000-${String(++n).padStart(12, '0')}` })()
let tick = 0
export const deps = { newId: ids, now: () => new Date(Date.UTC(2026, 11, 9, 0, 0, ++tick)) }

export function memory(): AnswerStore {
  const store: AnswerStore = {
    plannerAnswers: [],
    writePlannerAnswer: (a: PlannerAnswer, supersede) => { store.plannerAnswers = [...store.plannerAnswers.filter((x) => !supersede.includes(x.id)), a] },
  }
  return store
}
const answersOf = (s: AnswerStore): BuilderAnswer[] => s.plannerAnswers.map((a) => ({ q: a.q, ...(a.body as object) }))
export const readOf = (s: AnswerStore) => fromStore(S1, { at: AT, builder: { answers: answersOf(s) } })
export const planOf = (s: AnswerStore): Loose => buildPlan(readOf(s).profile, SNAPSHOT, { asOf: AT })

/** Answers the open question `id` the way the question screen does: the question taken from the plan, typed values as strings. */
export function answer(s: AnswerStore, id: string, form: Record<string, string>) {
  const q = planOf(s).questions.find((x: Loose) => x.id === id)
  expect(q, `${id} is open`).toBeTruthy()
  expect(saveFields(s, readOf(s).profile, q, form, AT, deps)).toEqual({ ok: true })
}

/** Android round 6 (s2): the same debts, 30,000 a month, and the card's debt with no card on file. */
export const S2 = {
  ...S1,
  paymentMethods: S1.paymentMethods.filter((x) => x.id !== 'pm.qnb'),
  incomeSources: [{ ...S1.incomeSources[0], amount: 30000 }],
  debts: S1.debts.map((d) => (d.id === 'd.qnb' ? { ...d, linkedPaymentMethodId: undefined } : d)),
} as unknown as PlannerRecords

export const readFor = (app: PlannerRecords, s: AnswerStore) => fromStore(app, { at: AT, builder: { answers: answersOf(s) } })
export const planFor = (app: PlannerRecords, s: AnswerStore, opts: Loose = {}): Loose => buildPlan(readFor(app, s).profile, SNAPSHOT, { asOf: AT, ...opts })

/** `answer` for any of the device users' records. */
export function answerIn(app: PlannerRecords, s: AnswerStore, id: string, form: Record<string, string>) {
  const q = planFor(app, s).questions.find((x: Loose) => x.id === id)
  expect(q, `${id} is open`).toBeTruthy()
  expect(saveFields(s, readFor(app, s).profile, q, form, AT, deps)).toEqual({ ok: true })
}

/** The round-6 answers: rent 5,000, food 3,000, the phone instalment 1,000 a month and the card's 600. */
export function surplus(intent: 'save' | 'debt' | 'goal' | null, app: PlannerRecords = S2): AnswerStore {
  const s = memory()
  if (intent) setPrefs(s, { intent }, deps)
  answerIn(app, s, 'housing.cost', { amount: '5000', day: '1' })
  answerIn(app, s, 'food.groceries', { amount: '3000' })
  answerIn(app, s, 'debt.payment:d.phone', { amount: '1000', day: '10' })
  answerIn(app, s, 'debt.payment:d.qnb', { amount: '600', day: '5' })
  return s
}

/** The device user in a deficit: rent 5,000, the card's 800 a month and food 3,000 against 5,500 coming in. */
export function deficit(intent: 'save' | 'debt' | null = 'debt'): AnswerStore {
  const s = memory()
  if (intent) setPrefs(s, { intent }, deps)
  answer(s, 'housing.cost', { amount: '5000', day: '1' })
  answer(s, 'debt.payment:pm.qnb', { amount: '800', day: '5' })
  answer(s, 'food.groceries', { amount: '3000' })
  return s
}
