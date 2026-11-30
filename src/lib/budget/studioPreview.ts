import { buildPlan } from '@/lib/budget/engine'
import type { BudgetFacts, PlanDraft } from '@/lib/budget/facts'
import { buildFactsFromStore, type FactsSlice } from '@/lib/budget/factsFromStore'
import { createFlow, pruneInapplicable } from '@/lib/budget/flow/flow'
import { knownFromStore } from '@/lib/budget/flow/known'
import { applyAnswers } from '@/lib/budget/flow/toFacts'
import type { FlowIntent, FlowValue } from '@/lib/budget/flow/types'
import { repairDraft } from '@/lib/budget/validate'

/**
 * The facts a build plans from: the store's facts, less the records this run created, with remembered answers and this run's
 * answers laid over them once (so a partner share is never applied twice). The builder and the Buddgy chat both call this.
 */
export function studioFacts(live: FactsSlice, answers: Record<string, FlowValue>, intent: FlowIntent, made: ReadonlySet<string> = new Set(), now = new Date()): BudgetFacts {
  const fresh = buildFactsFromStore(live, now, { remembered: false })
  const all = { ...rememberedFor(live, answers, intent, now), ...answers }
  return applyAnswers(planRecords(fresh, answers, made), all, intent)
}

/** The remembered answers that still apply once this run's answers are laid on: a partner share is forgotten once the household is solo. */
export function rememberedFor(live: FactsSlice, answers: Record<string, FlowValue>, intent: FlowIntent, now = new Date()): Record<string, FlowValue> {
  const fp = live.profile.financialProfile
  const remembered = fp?.budgetProfile ?? {}
  // The answers were written to the profile as they landed, so the remembered ones, not the live profile, are the state they changed.
  const known = knownFromStore(buildFactsFromStore(live, now, { remembered: false }), fp)
  const before = createFlow(intent, { ...known, ...Object.fromEntries(Object.entries(remembered).filter(([k]) => k in known)) })
  const kept = pruneInapplicable({ ...before, a: answers }, before).known
  return Object.fromEntries(Object.entries(remembered).filter(([k]) => !(k in known) || k in kept))
}

/**
 * The tracked debts and goals this plan counts: not the records this run just created (the answers carry them richer), and
 * none at all when the person said they are not right ("I owe nothing", "no goal"). The records themselves are untouched.
 */
export function planRecords(f: BudgetFacts, answers: Record<string, FlowValue>, made: ReadonlySet<string> = new Set()): BudgetFacts {
  return {
    ...f,
    debts: answers.confirmDebts === false ? [] : f.debts.filter((d) => !made.has(d.id)),
    goals: answers.confirmGoals === false ? [] : f.goals.filter((g) => !made.has(g.id)),
  }
}

/** What the validator checks a draft against. */
export const draftContext = (merged: BudgetFacts, d: PlanDraft) => ({
  income: d.income,
  subscriptionsLive: merged.subscriptionsMonthly,
  debtMinimums: Object.fromEntries(merged.debts.map((x) => [x.id, x.minimum])),
  goalMonthly: Object.fromEntries(merged.goals.map((g) => [g.id, g.monthly])),
})

/** The engine's plan, repaired, before any model call: the numbers the AI refinement starts from. */
export function engineDraft(merged: BudgetFacts): PlanDraft {
  const engine = buildPlan(merged)
  return repairDraft(engine, draftContext(merged, engine)).draft
}
