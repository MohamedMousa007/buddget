// S2: the store adapter against the prototype's golden profiles, the intake port against the golden persona stages,
// and the store selectors' filters.
import { describe, expect, test } from 'vitest'
import type { Loose } from '../types'
import { stable } from '../money'
import { loadGolden } from '../__fixtures__/golden'
import { PERSONAS as GOLDEN_PERSONAS, stages as goldenStages } from '../__fixtures__/personas'
import { PERSONAS, stages } from '../__fixtures__/personaData'
import { APP_PEOPLE } from '../__fixtures__/demoPeople'
import { AT, STARTS } from '../__fixtures__/appRecords'
import { fromStore } from '../profile/fromStore'
import { selectPlannerRecords, type StoreReads, type StoreSlices } from '../profile/selectRecords'
import { plannerDebtRemaining } from '../profile/fromState'

const golden = new Map(loadGolden().cases.map((c) => [c.id, c.profile]))

describe('golden parity', () => {
  test.each(APP_PEOPLE.map((p: Loose) => [p.id, p]) as [string, Loose][])('%s: start and answered profiles equal the prototype', (_id, p) => {
    const planner = p.app.builder?.planner
    const start = fromStore(p.app, { at: AT, builder: { planner } }).profile
    const answered = fromStore(p.app, { at: AT, builder: { planner, answers: p.answers ?? [] } }).profile
    expect(stable(start)).toBe(stable(golden.get(`app:${p.id}:start:blank`)))
    expect(stable(answered)).toBe(stable(golden.get(`app:${p.id}:answered:blank`)))
  })
  test('every app person has a golden case', () => {
    expect(APP_PEOPLE.length).toBe(15)
  })
  test.each(PERSONAS.map((p: Loose) => [p.id, p]) as [string, Loose][])('%s: the stages built through intake equal the golden stages', (id, p) => {
    const g = goldenStages(GOLDEN_PERSONAS.find((x) => x.id === id)!)
    const s = stages(p)
    for (const k of ['s0', 's1', 's2'] as const) expect(stable(s[k])).toBe(stable(g[k]))
  })
})

const fp = { housing: 'rent', dependents: 0, hasCar: false, supportsOthers: false, incomeStability: 'fixed' }
const store = (onboarding?: object): StoreSlices => ({
  profile: { id: 'u1', country: 'EG', financialProfile: { ...fp, ...(onboarding ? { onboarding } : {}) } },
  settings: { baseCurrency: 'EGP' },
  paymentMethods: [
    { id: 'pm.live', name: 'Bank', type: 'bank_account', currency: 'EGP' },
    { id: 'pm.nobal', name: 'Wallet', type: 'wallet', currency: 'EGP' },
    { id: 'pm.closed', name: 'Old', type: 'bank_account', currency: 'EGP', closedAt: '2026-01-01' },
    { id: 'pm.excl', name: 'Hidden', type: 'bank_account', currency: 'EGP', excluded: true },
    { id: 'pm.prov', name: 'From SMS', type: 'bank_account', currency: 'EGP', provisional: true },
  ],
  incomeSources: [
    { id: 'inc.pay', name: 'Pay', amount: 20000, currency: 'EGP', recurringFrequency: 'monthly', isRecurring: true, dayOfMonth: 25 },
    { id: 'inc.once', name: 'Bonus', amount: 5000, currency: 'EGP', recurringFrequency: 'monthly', isRecurring: false },
    { id: 'inc.ended', name: 'Old job', amount: 9000, currency: 'EGP', recurringFrequency: 'monthly', isRecurring: true, effectiveEnd: '2026-11-30' },
  ],
  subscriptions: [{ id: 'sub.half', name: 'Gym', amount: 1200, currency: 'EGP', billingCycle: 'semiannual', status: 'active' }],
  savingsAccounts: [],
  investmentHoldings: [{ id: 'h.stock', name: 'Fund', assetType: 'stock', quantity: 3, currency: 'EGP' }],
  debts: [
    { id: 'd.open', name: 'Loan', currency: 'EGP', debtType: 'general', direction: 'i_owe', status: 'active' },
    { id: 'd.done', name: 'Paid', currency: 'EGP', debtType: 'general', direction: 'i_owe', status: 'cleared' },
  ],
  goals: [
    { id: 'g.on', name: 'Trip', currency: 'EGP', targetAmount: 10000, status: 'active' },
    { id: 'g.off', name: 'Paused', currency: 'EGP', targetAmount: 10000, status: 'paused' },
  ],
}) as unknown as StoreSlices
const reads: StoreReads = {
  balanceOf: (pm) => (pm.id === 'pm.live' ? 7000 : undefined),
  debtRemaining: () => 3000,
  holdingValue: () => null,
  nextPayday: (s) => (s.id === 'inc.pay' ? '2026-12-24' : null),
}

describe('store selectors', () => {
  const rec = selectPlannerRecords(store(), reads, '2026-12-01')
  const ids = (xs: { id: string }[]) => xs.map((x) => x.id)
  test('closed, excluded and unconfirmed accounts, cleared debts, ended or one-off income and inactive goals are left out', () => {
    expect(ids(rec.paymentMethods)).toEqual(['pm.live', 'pm.nobal'])
    expect(ids(rec.incomeSources)).toEqual(['inc.pay'])
    expect(ids(rec.debts)).toEqual(['d.open'])
    expect(ids(rec.goals)).toEqual(['g.on'])
    expect(rec.profile.currency).toBe('EGP')
    expect(rec.incomeSources[0].nextPayday).toBe('2026-12-24')
  })
  test('an account with no known balance gets none (asked), an unpriced holding no value, a semiannual subscription a sixth a month', () => {
    const p: Loose = fromStore(rec, { at: AT }).profile
    expect(p.accounts.find((a: Loose) => a.id === 'pm.live').balance).toEqual({ amt: 7000, cur: 'EGP' })
    expect(p.accounts.find((a: Loose) => a.id === 'pm.nobal').balance).toBeUndefined()
    expect(p.accounts.find((a: Loose) => a.id === 'h.stock').balance).toBeUndefined()
    const gym = p.spend.find((s: Loose) => s.id === 'sub.half')
    expect([gym.value.amt, gym.cadence.type]).toEqual([200, 'monthly'])
  })
  test('the tour fields are read when present; missing means ask', () => {
    const asked: Loose = fromStore(rec, { at: AT }).profile
    expect(asked.answered ?? []).not.toContain('subs.any')
    const toured: Loose = fromStore(selectPlannerRecords(store({ tour: { status: { subs: 'done' } }, other: 1 }), reads, '2026-12-01'), { at: AT }).profile
    expect(toured.answered).toContain('subs.any')
  })
  test("Samir's QNB account reads at 21,000", () => {
    const p: Loose = fromStore(STARTS.samir, { at: AT }).profile
    expect(p.accounts.find((a: Loose) => a.id === 'pm.qnb').balance.amt).toBe(21000)
  })
})

// Card audit 2026-12-10: the builder reads a card the way the Debts total does (final-ui COUNCIL_DECISIONS 5 and 11: a card
// plan is owed once, inside the card; D40: nothing is counted twice).
describe('the builder reads card debt once', () => {
  const card = { id: 'card', name: 'Visa', currency: 'EGP', debtType: 'credit_card', direction: 'i_owe', status: 'active', startingBalance: 0, linkedPaymentMethodId: 'pm.visa', createdAt: '2026-10-01' }
  const tv = { id: 'tv', name: 'TV', currency: 'EGP', debtType: 'installment', installmentProvider: 'credit_card', linkedCreditCardDebtId: 'card', direction: 'i_owe', status: 'active', startingBalance: 6000, startDate: '2026-11-01', installmentCount: 6, installmentAmount: 1000, createdAt: '2026-11-01' }
  const tvBought = { id: 'e.tv', paymentMethodId: 'pm.visa', amount: 6000, currency: 'EGP', date: '2026-11-01', linkedDebtId: 'tv', category: 'Shopping' }
  const shoes = { id: 'e.shoes', paymentMethodId: 'pm.visa', amount: 800, currency: 'EGP', date: '2026-12-02', category: 'Shopping' }
  const state = (debts: Loose[]) => ({ debts, debtPayments: [], expenses: [tvBought, shoes], exchangeRates: {} }) as never

  test('a plan inside a card: the card carries its own charges, the plan its principal; together what the Debts total owes', () => {
    const s = state([card, tv])
    expect(plannerDebtRemaining(card as never, s)).toBe(800)
    expect(plannerDebtRemaining(tv as never, s)).toBe(6000)
  })
  test('a card marked settled while it still owes is still read by the builder', () => {
    const settled = { ...card, status: 'cleared' }
    const r: StoreReads = { ...reads, debtRemaining: (d) => plannerDebtRemaining(d, state([settled])) }
    const rec = selectPlannerRecords({ ...store(), debts: [settled] } as unknown as StoreSlices, r, '2026-12-10')
    expect(rec.debts.map((d) => [d.id, d.balance])).toEqual([['card', 6800]])
  })
})
