// P-17: the income a planner plan was built on against the one the planner would build it on today, both from the
// planner's own income basis on the plan's own day (reopenPlan), so a plan built a moment ago never reads as moved.
import type { BudgetPlan } from '@/lib/store/types'
import { unitOf } from './money'
import { readPlanner, type PlannerState } from './profile/fromState'
import { reopenPlan } from './reopen'
import { isDerivable } from './savePlan'

/** Whole units of the plan currency. */
export interface IncomeDrift { built: number; rebuilt: number }

/** Null when there is nothing honest to compare: not a planner plan, hand-edited, spend-basis, no income now, or no move. */
export function planIncomeDrift(plan: BudgetPlan, state: PlannerState, now: Date): IncomeDrift | null {
  if (!isDerivable(plan) || plan.rationale?.basis === 'spend') return null
  const out = reopenPlan(plan, { profile: readPlanner(state, now, plan.planner.asOf).profile, market: null })
  if (out.state === 'not_derivable' || !out.income) return null
  const unit = unitOf(out.next.cur)
  const built = Math.round(out.income.before / unit)
  const rebuilt = Math.round(out.income.after / unit)
  return rebuilt > 0 && built !== rebuilt ? { built, rebuilt } : null
}
