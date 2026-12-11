'use client'

import { useEffect, useState } from 'react'
import { CloudOff } from 'lucide-react'
import { useAuth } from '@/components/auth/AuthProvider'
import { BudgetPlanPage } from '@/components/features/budget/BudgetPlanPage'
import { BUDGET_SETUP_STALL_MS, budgetSetupGate } from '@/components/features/budget/budgetSetupGate'
import { PageBody } from '@/components/layout/PageContainer'
import { Button } from '@/components/ui/button'
import { EmptyState } from '@/components/ui/EmptyState'
import { syncFinanceNow } from '@/components/sync/SupabaseFinanceSync'
import { useT } from '@/lib/i18n'
import { useFinanceStore } from '@/lib/store/useFinanceStore'
import { useSettingsStore } from '@/lib/store/useSettingsStore'

/** Budget: the active plan as three chapters of seven blocks, with a This month overlay. */
export default function BudgetSetupPage() {
  const t = useT()
  const { user } = useAuth()
  // The cached store counts as "loaded" before the server has answered; only a real pull proves there are no plans.
  const synced = useSettingsStore((s) => !user || s.serverSyncedFor === user.id)
  const loaded = useFinanceStore((s) => s.dataReady)
  const hasPlans = useFinanceStore((s) => s.budgetPlans.length > 0)
  const [waitedTooLong, setWaitedTooLong] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const answered = hasPlans || (loaded && synced)
  useEffect(() => {
    if (answered) return
    const id = setTimeout(() => setWaitedTooLong(true), BUDGET_SETUP_STALL_MS)
    return () => clearTimeout(id)
  }, [answered, attempt])
  const gate = budgetSetupGate({ hasPlans, loaded, synced, waitedTooLong })
  if (gate === 'stalled') {
    return (
      <PageBody narrow>
        <EmptyState
          variant="card"
          icon={<CloudOff className="h-6 w-6" aria-hidden />}
          iconTone="neutral"
          title={t.common.loadStalled}
          action={
            <Button
              onClick={() => {
                setWaitedTooLong(false)
                setAttempt((n) => n + 1)
                void syncFinanceNow().catch(() => { /* the gate stalls again and offers another retry */ })
              }}
            >
              {t.common.tryAgain}
            </Button>
          }
        />
      </PageBody>
    )
  }
  // With no plans the page is the "create a budget" chooser: never offer it while the answer is still unknown.
  return <BudgetPlanPage ready={gate === 'ready'} />
}
