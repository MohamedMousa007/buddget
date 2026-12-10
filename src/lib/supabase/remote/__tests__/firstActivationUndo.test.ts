// iOS rounds 9-10: Undo right after the first plan activation. Driven through the real store actions and the real flush,
// so what reaches the server (plan status, the activation row, the profile's active plan) is what the app sends.
import { describe, expect, it } from 'vitest'
import { flushDiff } from '@/lib/supabase/remote/sync'
import { snapshot } from '@/lib/supabase/remote/snapshot'
import { useFinanceStore } from '@/lib/store/useFinanceStore'
import { approvePlan } from '@/lib/budget/activePlan'

type Op = { table: string; op: 'upsert' | 'tombstone'; rows: Record<string, unknown>[] | string[] }

function recordingClient(log: Op[]) {
  const done = { error: null, data: null }
  const chain = (table: string, ids?: string[]) => {
    const p = Promise.resolve(done) as Promise<typeof done> & Record<string, unknown>
    for (const m of ['eq', 'in', 'is', 'select', 'neq', 'lt', 'gt']) {
      p[m] = (_c: string, v: unknown) => {
        if (m === 'in' && ids === undefined) log.push({ table, op: 'tombstone', rows: v as string[] })
        return chain(table, ids ?? [])
      }
    }
    return p
  }
  return {
    from: (table: string) => ({
      upsert: (rows: Record<string, unknown>[]) => { log.push({ table, op: 'upsert', rows }); return chain(table, []) },
      update: () => chain(table),
    }),
    rpc: () => Promise.resolve(done),
  }
}

describe('Undo of the first activation reaches the server', () => {
  it('sends the plan back to draft, clears the active plan and tombstones the activation row', async () => {
    useFinanceStore.setState({ budgetPlans: [], budgetPlanActivations: [], activeBudgetPlanId: null })
    const st = useFinanceStore.getState()
    const id = st.addBudgetPlan('Get out of debt', { status: 'draft', origin: 'ai', intent: 'debt_crusher' })
    expect(useFinanceStore.getState().budgetPlans[0].status).toBe('draft')
    const before = approvePlan(useFinanceStore.getState(), id)
    const undo = useFinanceStore.getState().activateBudgetPlan(id, '2026-12', before)
    const delivered = snapshot(useFinanceStore.getState())
    expect(delivered.activeBudgetPlanId).toBe(id)
    expect(delivered.budgetPlanActivations).toHaveLength(1)

    useFinanceStore.getState().restoreBudgetActivation(undo)
    const next = snapshot(useFinanceStore.getState())
    const log: Op[] = []
    const res = await flushDiff(recordingClient(log) as never, 'user-1', delivered, next)
    expect(res.anyError).toBe(false)

    const plan = log.find((o) => o.table === 'budget_plans' && o.op === 'upsert')?.rows[0] as Record<string, unknown> | undefined
    expect(plan?.status).toBe('draft')
    const profile = log.find((o) => o.table === 'profiles' && o.op === 'upsert')?.rows[0] as Record<string, unknown> | undefined
    expect(profile?.active_budget_plan_id).toBeNull()
    expect(log.some((o) => o.table === 'budget_plan_activations' && o.op === 'tombstone' && (o.rows as string[]).includes(delivered.budgetPlanActivations[0].id))).toBe(true)
  })
})
