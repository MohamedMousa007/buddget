import type { BudgetPlanCategory, Currency } from '@/lib/store/types'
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

/** A plan sized on spending (no income) is measured against what it was sized on; an income plan follows projected income. */
export function draftIncomeOverride(draft: PlanDraft): number | undefined {
  return draft.basis === 'spend' ? draft.income : undefined
}
