'use client'

import { useMemo } from 'react'
import { useShallow } from 'zustand/react/shallow'
import { planIncomeDrift, type IncomeDrift } from '@/lib/planner/incomeDrift'
import type { PlannerState } from '@/lib/planner/profile/fromState'
import { useFinanceStore } from '@/lib/store/useFinanceStore'

/**
 * Income drift for at most a couple of plans (the active one, the one selected in the switcher). The planner engine runs
 * again only when one of those plans or the declared income or answers change, not on every new expense.
 */
export function usePlanIncomeDrift(planIds: readonly (string | null | undefined)[]): Record<string, IncomeDrift> {
  const ids = [...new Set(planIds.filter((x): x is string => !!x))].sort()
  // Only these plan objects: an edit to any other plan (a draft's amounts) never re-runs the engine.
  const plans = useFinanceStore(useShallow((s) => ids.map((id) => s.budgetPlans.find((p) => p.id === id))))
  const { incomeSources, plannerAnswers } = useFinanceStore(useShallow((s) => ({ incomeSources: s.incomeSources, plannerAnswers: s.plannerAnswers })))
  return useMemo(() => {
    const state = useFinanceStore.getState() as unknown as PlannerState
    const now = new Date()
    const out: Record<string, IncomeDrift> = {}
    for (const plan of plans) {
      let drift: IncomeDrift | null = null
      // The note is an extra on the page: an engine failure on odd data must not take the Budget page down with it.
      try { drift = plan ? planIncomeDrift(plan, state, now) : null } catch { drift = null }
      if (drift && plan) out[plan.id] = drift
    }
    return out
    // incomeSources and plannerAnswers are what the planner's income reads; the rest comes from getState().
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [plans, incomeSources, plannerAnswers])
}
