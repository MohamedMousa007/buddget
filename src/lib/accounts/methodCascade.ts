import { changedKeys, restoreRows, revertRows } from '@/lib/buddgy/tools/exec/restoreKit'
import { useFinanceStore } from '@/lib/store/useFinanceStore'
import type { FinanceStore } from '@/lib/store/types'

/** Every slice a card delete or account close can rewrite: the method, its debt, the goal and links the debt carried. */
export const cascadeSlices = (s: FinanceStore) => ({
  paymentMethods: s.paymentMethods,
  expenses: s.expenses,
  debts: s.debts,
  subscriptions: s.subscriptions,
  incomeSources: s.incomeSources,
  incomeEvents: s.incomeEvents,
  debtPayments: s.debtPayments,
  recurringDebtPayments: s.recurringDebtPayments,
  goals: s.goals,
})
export type CascadeSlices = ReturnType<typeof cascadeSlices>

/** Undo for a method delete or close: puts back what the cascade removed (method, debts, payments, debt goals) and what it unlinked. */
export function undoMethodCascade(was: CascadeSlices, now: CascadeSlices, methodId: string): () => void {
  const keptDebtIds = new Set(now.debts.map((d) => d.id))
  const removedDebtIds = new Set(was.debts.filter((d) => !keptDebtIds.has(d.id)).map((d) => d.id))
  const keptGoalIds = new Set(now.goals.map((g) => g.id))
  const goalGone = new Set(was.goals.filter((g) => !keptGoalIds.has(g.id)).map((g) => g.id))
  return () =>
    useFinanceStore.setState((st) => ({
      paymentMethods: revertRows(restoreRows(st.paymentMethods, was.paymentMethods, new Set([methodId])), was.paymentMethods, now.paymentMethods, ['isDefault', 'closedAt', 'parentId'], true),
      expenses: revertRows(st.expenses, was.expenses, now.expenses, changedKeys(was.expenses, now.expenses), true),
      debts: revertRows(restoreRows(st.debts, was.debts, removedDebtIds), was.debts, now.debts, changedKeys(was.debts, now.debts), true),
      debtPayments: restoreRows(st.debtPayments, was.debtPayments, new Set(was.debtPayments.filter((p) => removedDebtIds.has(p.debtId)).map((p) => p.id))),
      recurringDebtPayments: restoreRows(st.recurringDebtPayments, was.recurringDebtPayments, new Set(was.recurringDebtPayments.filter((r) => removedDebtIds.has(r.debtId)).map((r) => r.id))),
      goals: revertRows(restoreRows(st.goals, was.goals, goalGone), was.goals, now.goals, changedKeys(was.goals, now.goals), true),
      subscriptions: revertRows(st.subscriptions, was.subscriptions, now.subscriptions, ['paymentMethodId']),
      incomeSources: revertRows(st.incomeSources, was.incomeSources, now.incomeSources, changedKeys(was.incomeSources, now.incomeSources), true),
      incomeEvents: revertRows(st.incomeEvents, was.incomeEvents, now.incomeEvents, changedKeys(was.incomeEvents, now.incomeEvents), true),
    }))
}
