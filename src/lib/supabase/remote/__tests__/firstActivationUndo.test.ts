// iOS rounds 9-10: Undo right after the first plan activation. Driven through the real store actions and the real flush,
// so what reaches the server (plan status, the activation row, the profile's active plan) is what the app sends.
import { describe, expect, it, vi } from 'vitest'
import { flushDiff } from '@/lib/supabase/remote/sync'
import { applyDelta, type MappedDelta } from '@/lib/supabase/remote/delta'
import { emptySnapshot, snapshot } from '@/lib/supabase/remote/snapshot'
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
    expect(res.profileSent).toBe(true)
    expect((await flushDiff(recordingClient([]) as never, 'user-1', next, next)).profileSent).toBeUndefined()

    const plan = log.find((o) => o.table === 'budget_plans' && o.op === 'upsert')?.rows[0] as Record<string, unknown> | undefined
    expect(plan?.status).toBe('draft')
    const profile = log.find((o) => o.table === 'profiles' && o.op === 'upsert')?.rows[0] as Record<string, unknown> | undefined
    expect(profile?.active_budget_plan_id).toBeNull()
    expect(log.some((o) => o.table === 'budget_plan_activations' && o.op === 'tombstone' && (o.rows as string[]).includes(delivered.budgetPlanActivations[0].id))).toBe(true)
  })
})

// iOS round 10 race: a pull sent before the activation flush was acknowledged comes back after the Undo. Its baseline is
// the pre-activation state, which the Undo restored exactly, so the profile looked "not pending" and the server's older
// copy (active plan set) won. The activation row stays out through its pending delete (held while a pull is in flight).
describe('a pull that raced the activation flush, merged after the Undo', () => {
  it('keeps the Undo: no active plan, plan draft, no activation row', () => {
    useFinanceStore.setState({ budgetPlans: [], budgetPlanActivations: [], activeBudgetPlanId: null })
    const id = useFinanceStore.getState().addBudgetPlan('P', { status: 'draft', origin: 'ai', intent: 'debt_crusher' })
    const pre = snapshot(useFinanceStore.getState())
    const undo = useFinanceStore.getState().activateBudgetPlan(id, '2026-12', approvePlan(useFinanceStore.getState(), id))
    const server = snapshot(useFinanceStore.getState())
    vi.useFakeTimers()
    vi.setSystemTime(Date.now() + 3000)
    useFinanceStore.getState().restoreBudgetActivation(undo)
    vi.useRealTimers()
    const local = snapshot(useFinanceStore.getState())
    const none = { upserts: [], deletedIds: [] }
    const echo = {
      ...Object.fromEntries(Object.keys(emptySnapshot()).map((k) => [k, none])),
      cursor: 'c', settings: null, staleBefore: null, deletedBudgetPlanIds: [], deletedBudgetPlanActivationIds: [],
      profile: { profile: server.profile, extras: { financialGoalsNotes: server.financialGoalsNotes, activeBudgetPlanId: id, baseCurrency: server.settings.baseCurrency, secondaryCurrency: null } },
      budgetPlans: server.budgetPlans, budgetPlanActivations: server.budgetPlanActivations,
    } as unknown as MappedDelta
    const deleted = new Set(server.budgetPlanActivations.map((a) => a.id))
    expect(applyDelta(local, echo, pre, deleted).activeBudgetPlanId).toBe(id)
    const out = applyDelta(local, echo, pre, deleted, true)
    expect(out.activeBudgetPlanId).toBeNull()
    expect(out.budgetPlans[0].status).toBe('draft')
    expect(out.budgetPlanActivations).toHaveLength(0)
  })
})
