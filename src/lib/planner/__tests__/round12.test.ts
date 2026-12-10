// iOS round 12, oracle profile P3 (Plan a big goal): salary 45,000 on the 28th, current 8,000, savings 20,000, rent 5,000,
// a 300,000 wedding by 20 Feb 2028. Read through `fromStore` with answers written by the flow's own write path.
import { describe, expect, test } from 'vitest'
import type { PlannerRecords } from '../profile/fromStore'
import { answerIn, deps, memory, planFor } from './support/device'
import { setPrefs } from '../flow/answers'
import { movesOf } from '../review/choices'
import { goalRow } from '../review/text'
import type { Loose } from '../types'

const P3 = {
  id: 'p3',
  profile: { country: 'EG', currency: 'EGP', financialProfile: { housing: 'rent' } },
  paymentMethods: [{ id: 'pm.bank', name: 'Current', type: 'bank_account', currency: 'EGP', balance: 8000 }],
  incomeSources: [{ id: 'inc.sal', name: 'Salary', amount: 45000, currency: 'EGP', recurringFrequency: 'monthly', dayOfMonth: 28, nextPayday: '2026-12-28', paymentMethodId: 'pm.bank' }],
  subscriptions: [], holdings: [], debts: [],
  savingsAccounts: [{ id: 'sav', name: 'Savings', currency: 'EGP', currentBalance: 20000, heldInPaymentMethodId: 'pm.bank' }],
  goals: [{ id: 'g.wed', name: 'Wedding', currency: 'EGP', targetAmount: 300000, targetDate: '2028-02-20' }],
} as unknown as PlannerRecords

const plan = (() => {
  const s = memory()
  setPrefs(s, { intent: 'goal' }, deps)
  answerIn(P3, s, 'housing.cost', { amount: '5000', day: '1' })
  return planFor(P3, s)
})()

describe('the wedding in "When each goal is reached"', () => {
  const g = (plan.goals as Loose[])[0]
  test('shows the pace it needs, not 0 (the review read a field the engine never sets)', () => {
    expect(goalRow(g).perMonth).toBe(2142858)
  })
  test('on time, it shows the date asked for, not the earlier day the projection lands on', () => {
    expect(g.onTime).toBe(true)
    expect(g.date < g.deadline).toBe(true)
    expect(goalRow(g).date).toBe('2028-02-20')
  })
  test('a late goal keeps the projected date', () => {
    expect(goalRow({ ...g, onTime: false, date: '2028-06-01' }).date).toBe('2028-06-01')
  })
})

describe('the pay-day move', () => {
  test('names the catch-up for the days before the first pay, so it reads against the monthly lines', () => {
    const periods = plan.cashflow.periods as Loose[]
    const first = movesOf(plan).find((m) => m.kind === 'move')!
    const p = periods.find((x) => x.start === first.date)!
    expect(p.income).toBeGreaterThan(0)
    expect(first.catchUp).toBeGreaterThan(0)
    expect(first.amount).toBe(Math.min(p.transfer, p.planned + first.catchUp!))
    expect(first.catchUp).toBe(p.transfer - p.planned)
  })
})
