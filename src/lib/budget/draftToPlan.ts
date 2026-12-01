import type { BudgetPlan, BudgetPlanCategory, BudgetPlanRationale, Currency } from '@/lib/store/types'
import type { PlanDraft } from '@/lib/budget/facts'

/** Turns the engine's or the AI's draft lines into plan lines ready for the store. */
export function draftToCategories(draft: PlanDraft, newId: () => string, currency: Currency): BudgetPlanCategory[] {
  return draft.lines.map((l) => ({
    id: newId(),
    name: l.name,
    icon: l.icon,
    amount: l.amount,
    currency,
    isSavings: l.isSavings,
    subcategories: [],
    block: l.block,
    linkType: l.linkType,
    linkIds: l.linkIds,
    dueDay: l.dueDay,
    essential: l.essential,
    locked: false,
    rationale: l.rationale,
    confidence: l.confidence,
    expenseCategories: l.expenseCategories,
  }))
}

/**
 * A plan sized on spending (no income) is measured against what it was sized on, and marked so real income takes over
 * once there is some. An income plan gets nothing and follows projected income.
 */
export function spendBasisPatch(draft: PlanDraft, rationale: BudgetPlanRationale | null | undefined): Partial<Pick<BudgetPlan, 'incomeOverride' | 'rationale'>> {
  return draft.basis === 'spend' ? { incomeOverride: draft.income, rationale: { ...(rationale ?? { reasons: [] }), basis: 'spend' } } : {}
}
