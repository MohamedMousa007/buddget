import { beforeEach, describe, expect, it } from 'vitest'
import { TOOLS } from '@/lib/buddgy/tools/exec'
import { buildLiveDataBlock } from '@/lib/ai/runAiCommand'
import { formatLocalAnswer } from '@/lib/buddgy/local/localAnswers'
import { computeMonthlyStats } from '@/lib/utils/monthlyStats'
import { useFinanceStore } from '@/lib/store/useFinanceStore'
import type { BudgetPlan, Expense } from '@/lib/store/types'

const ctx = { now: new Date('2026-10-19T12:00:00'), locale: 'en' as const }

const expense = (id: string, category: string, amount: number): Expense =>
  ({
    id, date: '2026-10-10', description: category, category, amount, currency: 'EGP', amountInBaseCurrency: amount,
    paymentMethodId: 'aaaaaaaa-0000-0000-0000-000000000001', isRecurring: false,
    createdAt: '2026-10-10T10:00:00.000Z', updatedAt: '2026-10-10T10:00:00.000Z',
  }) as Expense

const row = (id: string, name: string, amount: number) => ({ id, name, icon: 'x', amount, subcategories: [] })
// No Groceries/Food/Other row: the plan-row spend for Groceries and Dining is dropped.
const plan = { id: 'p1', name: 'Plan', createdAt: '2026-10-01T00:00:00Z', categories: [row('c1', 'Transport', 2000), row('c2', 'Rent', 5000)] } as unknown as BudgetPlan

beforeEach(() => {
  useFinanceStore.setState({
    paymentMethods: [{ id: 'aaaaaaaa-0000-0000-0000-000000000001', name: 'Cash', type: 'cash', currency: 'EGP', isDefault: true } as never],
    expenses: [expense('e1', 'Groceries', 3040), expense('e2', 'Dining', 1500), expense('e3', 'Transport', 700)],
    incomeSources: [], incomeEvents: [], investmentHoldings: [], debts: [], debtPayments: [],
    budgetPlans: [plan], budgetPlanActivations: [], activeBudgetPlanId: 'p1', exchangeRates: {},
    settings: { ...useFinanceStore.getState().settings, baseCurrency: 'EGP' },
  })
})

describe('top category ranks raw spend, not budget-plan rows', () => {
  it('get_summary and the local answer name Groceries', () => {
    const res = TOOLS.get('get_summary')!.read!({ month: '2026-10' }, ctx) as Record<string, unknown>
    expect(res.top_category).toEqual({ name: 'Groceries', spent: 3040 })
    expect((res.top_categories as { name: string }[]).map((c) => c.name)).toEqual(['Groceries', 'Dining', 'Transport'])
    expect(formatLocalAnswer('top_category', res, 'en')).toContain('Groceries')
  })

  it('live data block names the top category explicitly', () => {
    const s = useFinanceStore.getState()
    const stats = computeMonthlyStats({ ...s, monthFilter: '2026-10', trustLocalFinance: true } as never)
    const block = buildLiveDataBlock(s, stats as never, '2026-10')
    expect(block).toContain('Top category this month (highest spent): Groceries 3040')
  })

  it('does not list a plan row total that folds other categories in (the 3600-for-Transport case)', () => {
    const s = useFinanceStore.getState()
    const stats = computeMonthlyStats({ ...s, monthFilter: '2026-10', trustLocalFinance: true } as never)
    const line = buildLiveDataBlock(s, stats as never, '2026-10').split('\n').find((l) => l.startsWith('Spent by category'))!
    expect(line).toContain('Groceries 3040')
    expect(line).toContain('Transport 700')
    expect(line).not.toContain('/')
    expect(line.indexOf('Groceries')).toBeLessThan(line.indexOf('Transport'))
  })
})
