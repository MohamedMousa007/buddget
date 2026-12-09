import { describe, expect, it, vi } from 'vitest'

vi.mock('@/lib/utils/monthlyStats', () => ({
  computeMonthlyStats: () => ({
    baseCurrency: 'EGP',
    totalIncome: 0,
    totalSpentExcludingSavings: 5240,
    totalExpenseBudget: 5000,
    remaining: 0,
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
    categoryBudgetCaps: { Transport: 2000, Groceries: 3000, Dining: 1000 },
    overBudgetCategories: [{ category: 'Transport', spent: 700, cap: 2000, overBy: 50 }],
  }),
}))

import { TOOLS } from '@/lib/buddgy/tools/exec'
import { buildLiveDataBlock } from '@/lib/ai/runAiCommand'
import { formatLocalAnswer } from '@/lib/buddgy/local/localAnswers'

const ctx = { now: new Date('2026-10-19T12:00:00'), locale: 'en' as const }

describe('top category ranks by spent', () => {
  it('get_summary exposes top_category and answers Groceries', () => {
    const res = TOOLS.get('get_summary')!.read!({ month: '2026-10' }, ctx) as Record<string, unknown>
    expect(res.top_category).toEqual({ name: 'Groceries', spent: 3040 })
    expect((res.top_categories as { name: string }[])[0].name).toBe('Groceries')
    expect(formatLocalAnswer('top_category', res, 'en')).toContain('Groceries')
  })

  it('live data block names the top category explicitly', () => {
    const stats = {
      totalIncome: 0, totalSpentExcludingSavings: 5240, totalExpenseBudget: 5000, remaining: 0, savingsTotal: 0,
      debtRemainingTotal: 0, daysLeft: 10, leftToSpend: 0, netCashFlow: 0, suggestedDaily: 0, projectedSpend: 0, paceStatus: 'over',
      categorySpending: { Transport: 700, Groceries: 3040, Dining: 1500 },
      categoryBudgetCaps: { Transport: 2000, Groceries: 3000, Dining: 1000 },
    }
    const block = buildLiveDataBlock({ settings: { baseCurrency: 'EGP' } } as never, stats as never, '2026-10')
    expect(block).toContain('Top category this month (highest spent): Groceries 3040')
    expect(block.indexOf('Groceries 3040')).toBeLessThan(block.indexOf('Transport 700'))
  })
})
