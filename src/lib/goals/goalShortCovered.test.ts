import { describe, expect, it } from 'vitest'
import { computeGoalProgress, type GoalProgressContext } from '@/lib/goals/computeGoalProgress'
import { goalHomes } from '@/lib/goals/goalHomes'
import type { Goal, PaymentMethod, SavingsAccount } from '@/lib/store/types'

// M-11: "30,510 saved" beside "54,000 in NBE Payroll" and "Short 23,490" is one consistent state, not a money bug.
const goal = { id: 'g', category: 'wedding', currency: 'EGP', linkedSavingsAccountIds: ['p'], manualCurrentAmount: 0 } as unknown as Goal
const part = { id: 'p', goalId: 'g', currency: 'EGP', currentBalance: 54000, heldInPaymentMethodId: 'nbe' } as unknown as SavingsAccount
const nbe = { id: 'nbe', name: 'NBE Payroll', type: 'bank_account', currency: 'EGP' } as unknown as PaymentMethod
const ctx = (covered: Map<string, number>) =>
  ({ savingsAccounts: [part], debts: [], debtPayments: [], expenses: [], exchangeRates: {}, goldPricePerGram: 0, goldPriceAvailable: false, covered, monthFilter: '2026-12', monthStartDay: 1, baseCurrency: 'EGP' }) as GoalProgressContext

describe('goal saved vs set aside when the account is short', () => {
  it('progress counts only what the account still holds; the homes line shows what was set aside', () => {
    const heldInAccount = 30510
    const saved = computeGoalProgress(goal, ctx(new Map([['p', heldInAccount]])))
    const homes = goalHomes(goal, [part], [nbe], 'EGP')
    expect(saved).toBe(30510)
    expect(homes[0].amount).toBe('54,000')
    expect(part.currentBalance - saved).toBe(23490)
  })
  it('with no shortfall the whole part counts', () => {
    expect(computeGoalProgress(goal, ctx(new Map([['p', 54000]])))).toBe(54000)
  })
})
