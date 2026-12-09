import { isNonSpendCategory } from '@/lib/constants/categoryMeta'

/**
 * Spend categories ranked by amount, largest first. Takes the raw per-category spend, not the
 * budget-plan rows: a plan without a row for a category would otherwise drop or fold its spend.
 */
export function rankSpendCategories(spendByCategory: Readonly<Record<string, number>>): [string, number][] {
  return Object.entries(spendByCategory)
    .filter(([cat, spent]) => spent > 0 && cat !== 'Savings' && !isNonSpendCategory(cat))
    .sort(([, a], [, b]) => b - a)
}
