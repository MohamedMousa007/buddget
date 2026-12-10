import type { BudgetBlock, BudgetPlan, Currency } from '@/lib/store/types'
import { BUDGET_BLOCKS, blockTotals, percentOfIncome, planTotal } from '@/lib/budget/blocks'
import { effectivePlanCategoryAmountInBase, isSavingsPlanCategory } from '@/lib/budget/budgetPlans'
import { unknownBlocksOf } from '@/lib/planner/review/unknown'

export interface PlanSummary {
  total: number
  /** Income minus every line. */
  free: number
  /** One entry per block in page order, as 0-100 shares of income, for a mini flow strip. */
  flow: { block: BudgetBlock; percent: number; amount: number }[]
  /** Share of income that goes to savings movements, 0-100. */
  savingsRate: number
  everyday: number
  /** Debt money beyond the linked minimums (lines in the debts block that nobody links). */
  extraPayoff: number
  lineCount: number
  /** Part of the everyday spending was never given (skipped answers): `everyday` is short by what no line holds. */
  unknownEveryday: boolean
  /** Some block's amounts were never given: the money no line holds is left over, so the savings rate and extra payoff are inflated. */
  unknownAny: boolean
}

export type SummaryRow = 'savingsRate' | 'everyday' | 'extraPayoff'

/**
 * Whether a plan's figure on a row rests on amounts it never learned. Everyday spending is unknown when part of it was
 * never given; the savings rate and the extra payoff are what the missing amounts of any block leave over.
 */
export const rowUnknown = (s: Pick<PlanSummary, 'unknownEveryday' | 'unknownAny'> | null, row: SummaryRow): boolean =>
  (row === 'everyday' ? s?.unknownEveryday : s?.unknownAny) === true

/**
 * The part of an unknown row the plan does know: everyday spending it holds lines for is a floor ("At least 3,000 EGP")
 * when other everyday answers were skipped. Null for every other case: the savings rate and the extra payoff are what
 * the missing amounts leave over, so they are inflated, not a floor.
 */
export const knownFloor = (s: Pick<PlanSummary, 'unknownEveryday' | 'everyday'> | null, row: SummaryRow): number | null =>
  s && row === 'everyday' && s.unknownEveryday && s.everyday > 0 ? s.everyday : null

/** The few numbers a plan card and the activation compare need, without building a whole PlanView. */
export function summarizePlan(plan: BudgetPlan, income: number, base: Currency, rates: Record<string, number>): PlanSummary {
  const totals = blockTotals(plan, base, rates)
  const unknown = unknownBlocksOf(plan)
  const total = planTotal(totals)
  const inBase = (amount: Parameters<typeof effectivePlanCategoryAmountInBase>[0]) =>
    effectivePlanCategoryAmountInBase(amount, base, rates)
  const savings = plan.categories.filter(isSavingsPlanCategory).reduce((s, c) => s + inBase(c), 0)
  const extraPayoff = plan.categories
    .filter((c) => c.block === 'debts' && (c.linkType ?? 'none') === 'none')
    .reduce((s, c) => s + inBase(c), 0)
  return {
    total,
    free: Math.round((income - total) * 100) / 100,
    flow: BUDGET_BLOCKS.map((block) => ({ block, percent: percentOfIncome(totals[block], income), amount: totals[block] })),
    savingsRate: percentOfIncome(savings, income),
    everyday: totals.everyday,
    extraPayoff,
    lineCount: plan.categories.length,
    unknownEveryday: unknown.includes('everyday'),
    unknownAny: unknown.length > 0,
  }
}
