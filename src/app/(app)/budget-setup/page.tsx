'use client'

import { useAuth } from '@/components/auth/AuthProvider'
import { BudgetPlanPage } from '@/components/features/budget/BudgetPlanPage'
import { useFinanceStore } from '@/lib/store/useFinanceStore'
import { useSettingsStore } from '@/lib/store/useSettingsStore'

/** Budget: the active plan as three chapters of seven blocks, with a This month overlay. */
export default function BudgetSetupPage() {
  const { user } = useAuth()
  // The cached store counts as "loaded" before the server has answered; only a real pull proves there are no plans.
  const synced = useSettingsStore((s) => !user || s.serverSyncedFor === user.id)
  const loaded = useFinanceStore((s) => s.dataReady)
  const hasPlans = useFinanceStore((s) => s.budgetPlans.length > 0)
  // With no plans the page is the "create a budget" chooser: never offer it while the answer is still unknown.
  return <BudgetPlanPage ready={hasPlans || (loaded && synced)} />
}
