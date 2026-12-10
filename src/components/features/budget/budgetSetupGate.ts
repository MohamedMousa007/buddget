export type BudgetSetupGate = 'loading' | 'ready' | 'stalled'

/** How long the page waits for the server's answer before it offers a retry instead of a skeleton. */
export const BUDGET_SETUP_STALL_MS = 8000

/**
 * What the budget page shows. `synced` only turns true after a pull for this account succeeds, so a failed, offline or
 * stale pull leaves it false even though `loaded` is true: without `waitedTooLong` that is an endless skeleton.
 */
export function budgetSetupGate(i: { hasPlans: boolean; loaded: boolean; synced: boolean; waitedTooLong: boolean }): BudgetSetupGate {
  if (i.hasPlans || (i.loaded && i.synced)) return 'ready'
  return i.waitedTooLong ? 'stalled' : 'loading'
}
