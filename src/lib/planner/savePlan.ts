// Saves a v3 plan as a draft `BudgetPlan` through the store's own plan actions (document 26, section 3.3). Idempotent:
// the same plan saved twice writes nothing the second time, and the draft's category ids never change, so the
// provenance in `planner.lines` keeps pointing at the right rows. A plan that is no longer a draft, or that the person
// edited, is never overwritten: the caller gets `blocked` and offers a new build. Approval stays with `activateBudgetPlan`.
import type { BudgetPlan, BudgetPlanCategory, FinanceStore, PlannerPlanMeta } from '@/lib/store/types'
import { deepEqual } from '@/lib/supabase/remote/diff'
import { estimateJsonbBytes } from './profile/confirmAnswer'
import { toBudgetPlan, type MapContext, type MappedPlan } from './toBudgetPlan'
import type { Plan } from './types'

/** The server's check on `budget_plans.planner` (migration 0384). */
export const MAX_PLANNER_BYTES = 32768

type PlanStore = Pick<FinanceStore, 'budgetPlans' | 'addBudgetPlan' | 'updateBudgetPlan'>

export type SaveResult =
  | { ok: true; planId: string; wrote: boolean }
  | { ok: false; reason: 'blocked' | 'too_big'; planId: string | null }

/** Whether a stored plan can still be rebuilt by the planner: a v3 plan the person has not changed. */
export const isDerivable = (p: BudgetPlan): p is BudgetPlan & { planner: PlannerPlanMeta } => !!p.planner && p.planner.edited !== true

export function savePlannerPlan(
  store: PlanStore,
  built: Plan,
  ctx: Omit<MapContext, 'prior'>,
  opts: { name: string; planId?: string | null },
): SaveResult {
  const existing = opts.planId ? store.budgetPlans.find((p) => p.id === opts.planId) ?? null : null
  if (existing && (existing.status !== 'draft' || !isDerivable(existing))) return { ok: false, reason: 'blocked', planId: existing.id }
  const mapped = toBudgetPlan(built, { ...ctx, prior: existing })
  if (estimateJsonbBytes(mapped.fields.planner) > MAX_PLANNER_BYTES) return { ok: false, reason: 'too_big', planId: existing?.id ?? null }
  if (!existing) {
    const id = store.addBudgetPlan(opts.name, { status: 'draft', origin: 'ai', intent: mapped.fields.intent, rationale: null, engineVersion: mapped.fields.engineVersion, planner: mapped.fields.planner })
    store.updateBudgetPlan(id, { categories: mapped.categories, incomeOverride: mapped.fields.incomeOverride })
    return { ok: true, planId: id, wrote: true }
  }
  if (sameAsStored(existing, mapped)) return { ok: true, planId: existing.id, wrote: false }
  store.updateBudgetPlan(existing.id, { categories: mapped.categories, ...mapped.fields })
  return { ok: true, planId: existing.id, wrote: true }
}

/**
 * What the planner decides about a category. A row that came back from the server carries defaults the planner leaves
 * out (`locked`, `isSavings`, `essential` as false), so the comparison reads only these, with absent as false or null.
 */
const decided = (c: BudgetPlanCategory) => ({
  id: c.id, name: c.name, icon: c.icon, amount: c.amount, currency: c.currency ?? null, block: c.block ?? null,
  linkType: c.linkType ?? 'none', linkIds: c.linkIds ?? [], dueDay: c.dueDay ?? null, essential: c.essential === true, isSavings: c.isSavings === true,
  confidence: c.confidence ?? null, expenseCategories: c.expenseCategories ?? [],
})

/** Whether saving `mapped` over `stored` would change nothing the store holds. */
export function sameAsStored(stored: BudgetPlan, mapped: MappedPlan): boolean {
  const f = mapped.fields
  return stored.incomeOverride === f.incomeOverride && stored.intent === f.intent && stored.origin === f.origin && stored.engineVersion === f.engineVersion &&
    deepEqual(stored.planner ?? null, f.planner ?? null) && deepEqual(stored.categories.map(decided), mapped.categories.map(decided))
}

/**
 * After approving `keepId`, the planner drafts it replaces go: a run left before approval saves a draft under the same
 * name (intent and month), and a later run makes a new one. Only untouched planner drafts of that name are dropped.
 */
export function dropReplacedDrafts(store: Pick<FinanceStore, 'budgetPlans' | 'deleteBudgetPlan'>, keepId: string): void {
  const kept = store.budgetPlans.find((p) => p.id === keepId)
  if (!kept) return
  store.budgetPlans
    .filter((p) => p.id !== keepId && p.name === kept.name && p.status === 'draft' && isDerivable(p))
    .forEach((p) => store.deleteBudgetPlan(p.id))
}

/** A line was changed after approval: from now on the planner offers a new build instead of re-deriving this plan. */
export function markPlanEdited(store: Pick<FinanceStore, 'budgetPlans' | 'updateBudgetPlan'>, planId: string): void {
  const p = store.budgetPlans.find((x) => x.id === planId)
  if (p?.planner && p.planner.edited !== true) store.updateBudgetPlan(planId, { planner: { ...p.planner, edited: true } })
}
