// S4: the store glue and the `__planner` shadow-run hook, over a store state shaped like the app's own (the balance, debt,
// payday and price engines run for real). The hook reports counts and booleans only.
import { describe, expect, test } from 'vitest'
import type { Debt, IncomeSource, PaymentMethod, Subscription } from '@/lib/store/types'
import { answersToBuilder, buildPlannerPlan, liveAmountsOf, readPlanner, type PlannerState } from '../profile/fromState'
import { runPlannerQa } from '../qa'
import { toBudgetPlan } from '../toBudgetPlan'
import { uuid } from './support/plans'

const NOW = new Date('2026-12-01T10:00:00Z')
const BANK = uuid()
const DEBT = uuid()
const stamp = '2026-12-01T08:00:00.000Z'

const state = (over: Partial<Record<keyof PlannerState, unknown>> = {}): PlannerState => ({
  profile: { id: 'u1', country: 'EG', financialProfile: { housing: 'rent', dependents: 0, hasCar: false, supportsOthers: false, incomeStability: 'fixed' } },
  settings: { baseCurrency: 'EGP', timezone: 'Africa/Cairo' },
  paymentMethods: [{ id: BANK, name: 'Main bank', type: 'bank_account', currency: 'EGP', isDefault: false, openingBalance: 40000, openingAt: '2026-01-01T00:00:00.000Z' } as PaymentMethod],
  incomeSources: [{ id: uuid(), name: 'Salary', amount: 32000, currency: 'EGP', isRecurring: true, recurringFrequency: 'monthly', dayOfMonth: 25, effectiveStart: '2026-01-01', paymentMethodId: BANK } as IncomeSource],
  subscriptions: [{ id: uuid(), name: 'Streaming', amount: 165, currency: 'EGP', billingCycle: 'monthly', status: 'active', billingDay: 3, createdAt: '2026-01-01', updatedAt: '2026-01-01' } as unknown as Subscription],
  savingsAccounts: [], investmentHoldings: [], goals: [],
  debts: [{ id: DEBT, name: 'Phone plan', person: 'Phone plan', startingBalance: 12000, currency: 'EGP', isGold: false, createdAt: '2026-01-01', status: 'active', debtType: 'installment', direction: 'i_owe', installmentAmount: 1000, installmentFrequency: 'monthly', installmentCount: 12, installmentProviderName: 'Phone plan' } as Debt],
  expenses: [], incomeEvents: [], debtPayments: [], savingsTransactions: [], accountAdjustments: [],
  exchangeRates: { USD_EGP: 54.4 }, goldPricePerGram: 6600, goldPriceAvailable: true, lastRatesFetch: stamp, lastGoldFetch: stamp,
  plannerAnswers: [],
  ...over,
}) as unknown as PlannerState

describe('the store glue', () => {
  test('records are read through the balance, debt and payday engines', () => {
    const { read } = buildPlannerPlan(state(), NOW)
    expect(read.records.paymentMethods[0].balance).toBe(40000)
    // Pay day 25 is a Friday: the Cairo weekend (Fri-Sat) moves it to Thursday 24, as the income sheet shows (device round 4).
    expect(read.records.incomeSources[0].nextPayday).toBe('2026-12-24')
    expect(read.records.debts[0].balance).toBe(12000)
    expect(read.market.fx).toEqual({})
    expect(read.market.gold).toMatchObject({ src: 'app price table', perGram24k: 6600 })
  })

  test('a currency the records use is cut from the app rate', () => {
    const usd = { id: uuid(), name: 'Remote', amount: 500, currency: 'USD', isRecurring: true, recurringFrequency: 'monthly', dayOfMonth: 10, effectiveStart: '2026-01-01' } as IncomeSource
    const s = state()
    const { read } = buildPlannerPlan({ ...s, incomeSources: [...s.incomeSources, usd] }, NOW)
    expect(read.market.fx.USD).toMatchObject({ perUnit: 54.4, src: 'app rates' })
  })

  test('live amounts are what planView will read: the debt minimum, the subscriptions total', () => {
    const live = liveAmountsOf(state(), NOW)
    expect(live.debts.get(DEBT)).toBe(100000)
    expect(live.subscriptions).toBe(16500)
  })

  test('a fixed goal that sits in the savings split is read as a share, so it has no live amount to link', () => {
    const G = uuid()
    const goal = { id: G, name: 'Trip', type: 'saving', currency: 'EGP', targetAmount: 50000, status: 'active', fundingMode: 'fixed', monthlyContribution: 500, sharePct: null, frequency: 'monthly', linkedSavingsAccountIds: [], linkedDebtIds: [], priority: 1 }
    const s = state({ goals: [goal] })
    expect(liveAmountsOf(s, NOW).goals.get(G)).toBe(50000)
    const split = { ...s, profile: { ...s.profile, savingsSplit: [{ target_id: G, pct: 20 }] } } as PlannerState
    expect(liveAmountsOf(split, NOW).goals.has(G)).toBe(false)
  })

  test('a plan built on the live store links the debt and the subscriptions with no drift', () => {
    const { read, plan } = buildPlannerPlan(state(), NOW)
    const m = toBudgetPlan(plan, { newId: uuid, snapshot: read.market, live: liveAmountsOf(state(), NOW) })
    expect(m.categories.find((c) => c.block === 'debts')).toMatchObject({ linkType: 'debts', linkIds: [DEBT], amount: 1000 })
    expect(m.categories.find((c) => c.block === 'subscriptions')).toMatchObject({ linkType: 'subscriptions', amount: 165 })
  })

  test('answers replay oldest first, with their question', () => {
    const row = (id: string, q: string, at: string, body: Record<string, unknown>) => ({ id, q, body, answeredAt: at, v: 1, createdAt: at, updatedAt: at })
    const rows = [row('b', 'prefs', '2026-12-02T00:00:00Z', { facts: [2] }), row('a', 'income.any', '2026-12-01T00:00:00Z', { facts: [1] })]
    expect(answersToBuilder(rows)).toEqual([{ q: 'income.any', facts: [1] }, { q: 'prefs', facts: [2] }])
  })

  test('an account with no opening balance has none to read (the engine asks)', () => {
    const s = state({ paymentMethods: [{ id: BANK, name: 'Main bank', type: 'bank_account', currency: 'EGP', isDefault: false } as PaymentMethod] })
    expect(readPlanner(s, NOW).records.paymentMethods[0].balance).toBeUndefined()
  })
})

describe('__planner', () => {
  test('runs the engine over the store and passes its invariants', () => {
    const r = runPlannerQa(state(), NOW, uuid)
    expect(r).toMatchObject({ ok: true, counts: { incomes: 1, debts: 1, categories: expect.any(Number) } })
    expect(Object.values(r.invariants).every(Boolean)).toBe(true)
  })

  test('returns counts and booleans only: no name, id or amount of the person', () => {
    const text = JSON.stringify(runPlannerQa(state(), NOW, uuid))
    for (const secret of ['Main bank', 'Salary', 'Phone plan', 'Streaming', BANK, DEBT, '32000', '40000', '12000']) expect(text).not.toContain(secret)
  })

  test('an empty store is a report, not an exception', () => {
    const r = runPlannerQa(state({ paymentMethods: [], incomeSources: [], subscriptions: [], debts: [] }), NOW, uuid)
    expect(typeof r.ok).toBe('boolean')
    expect(r.counts.categories).toBeGreaterThanOrEqual(0)
  })

  test('a store the engine cannot read reports the error name only', () => {
    const r = runPlannerQa({} as PlannerState, NOW, uuid)
    expect(r).toMatchObject({ ok: false, status: 'error' })
    expect(r.error).toMatch(/^[A-Za-z]+$/)
  })
})
