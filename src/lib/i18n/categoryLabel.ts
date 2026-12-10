import type { Dictionary } from '@/lib/i18n/types'
import { getServerDictionary } from '@/lib/i18n/getServerDictionary'

/** Display name of a stored category ("Food" → "طعام" in Arabic). The stored value never changes; unknown categories show as typed. */
export function categoryLabel(t: Pick<Dictionary, 'expenseForm'>, category: string): string {
  return t.expenseForm.categoryLabels[category] ?? category
}

/** `categoryLabel` for code that only knows the locale (Buddgy tool previews). */
export function categoryLabelFor(locale: 'en' | 'ar', category: string): string {
  return categoryLabel(getServerDictionary(locale), category)
}

const BUILT_IN_CATEGORIES = ['Rent', 'Transport', 'Food', 'Groceries', 'Fuel', 'Enjoyment', 'Shopping', 'Health', 'Education', 'Utilities', 'Subscription', 'Debt', 'Remittance', 'Other']

/** "Groceries = بقالة, …": tells a model what to call the built-in categories in an Arabic reply. Static, so prompts stay cacheable. */
export const ARABIC_CATEGORY_GLOSSARY = BUILT_IN_CATEGORIES.map((c) => `${c} = ${categoryLabelFor('ar', c)}`).join(', ')
