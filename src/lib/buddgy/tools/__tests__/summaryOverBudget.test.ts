import { describe, expect, it, vi } from 'vitest'

vi.mock('@/lib/utils/monthlyStats', () => ({
  computeMonthlyStats: () => ({
    baseCurrency: 'EGP',
    totalIncome: 0,
    totalSpentExcludingSavings: 3740,
    totalExpenseBudget: 5000,
    leftToSpend: 0,
    netCashFlow: 0,
    suggestedDaily: 0,
    daysLeft: 10,
    paceStatus: 'over',
    projectedSpend: 0,
    savingsTotal: 0,
    debtRemainingTotal: 0,
    incomeBlocked: false,
    categorySpending: { Transport: 700, Groceries: 3040, Dining: 1500 },
    spendingByEnum: { Transport: 700, Groceries: 3040, Dining: 1500 },
    categoryBudgetCaps: { Transport: 2000, Groceries: 3000, Dining: 1000 },
    overBudgetCategories: [{ category: 'Transport', spent: 700, cap: 2000, overBy: 50 }],
  }),
}))

import { TOOLS } from '@/lib/buddgy/tools/exec'

describe('get_summary over_budget', () => {
  it('lists only categories spent past their cap, largest overage first', () => {
    const res = TOOLS.get('get_summary')!.read!({ month: '2026-10' }, { now: new Date('2026-10-19T12:00:00'), locale: 'en' }) as { over_budget: string[] }
    expect(res.over_budget).not.toContain('Transport')
    expect(res.over_budget).toEqual(['Dining', 'Groceries'])
  })
})
