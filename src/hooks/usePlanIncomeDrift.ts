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
  const { plans, incomeSources, plannerAnswers } = useFinanceStore(
    useShallow((s) => ({ plans: s.budgetPlans, incomeSources: s.incomeSources, plannerAnswers: s.plannerAnswers })),
  )
  const key = [...new Set(planIds.filter((x): x is string => !!x))].sort().join(',')
  return useMemo(() => {
    const state = useFinanceStore.getState() as unknown as PlannerState
    const now = new Date()
    const out: Record<string, IncomeDrift> = {}
    for (const id of key ? key.split(',') : []) {
      const plan = plans.find((p) => p.id === id)
      let drift: IncomeDrift | null = null
      // The note is an extra on the page: an engine failure on odd data must not take the Budget page down with it.
      try { drift = plan ? planIncomeDrift(plan, state, now) : null } catch { drift = null }
      if (drift) out[id] = drift
    }
    return out
    // incomeSources and plannerAnswers are what the planner's income reads; the rest comes from getState().
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, plans, incomeSources, plannerAnswers])
}
