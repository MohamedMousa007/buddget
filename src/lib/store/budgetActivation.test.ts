import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useFinanceStore } from '@/lib/store/useFinanceStore'
import { planForMonth } from '@/lib/budget/activations'
import { approvePlan, selectActivePlan } from '@/lib/budget/activePlan'
import type { BudgetPlan } from '@/lib/store/types'

const plan = (id: string, createdAt: string): BudgetPlan => ({ id, name: id, categories: [], createdAt, status: 'ready' })

describe('activateBudgetPlan', () => {
  beforeEach(() => {
    useFinanceStore.setState({
      budgetPlans: [plan('old', '2026-07-10T00:00:00Z'), plan('new', '2026-10-01T00:00:00Z')],
      budgetPlanActivations: [],
      activeBudgetPlanId: 'old',
    })
  })

  it('keeps earlier months with the plan that was active, and the new plan from the cycle on', () => {
    useFinanceStore.getState().activateBudgetPlan('new', '2026-10')
    const s = useFinanceStore.getState()
    expect(s.activeBudgetPlanId).toBe('new')
    expect(planForMonth(s.budgetPlans, s.budgetPlanActivations, '2026-08', s.activeBudgetPlanId)?.id).toBe('old')
    expect(planForMonth(s.budgetPlans, s.budgetPlanActivations, '2026-10', s.activeBudgetPlanId)?.id).toBe('new')
    expect(planForMonth(s.budgetPlans, s.budgetPlanActivations, '2027-03', s.activeBudgetPlanId)?.id).toBe('new')
  })

  it('undo restores the active plan and the log', () => {
    const undo = useFinanceStore.getState().activateBudgetPlan('new', '2026-10')
    useFinanceStore.getState().restoreBudgetActivation(undo)
    const s = useFinanceStore.getState()
    expect(s.activeBudgetPlanId).toBe('old')
    expect(s.budgetPlanActivations).toEqual([])
  })

  it('a second switch in the same cycle replaces the first', () => {
    const st = useFinanceStore.getState()
    st.activateBudgetPlan('new', '2026-10')
    st.activateBudgetPlan('old', '2026-10')
    const s = useFinanceStore.getState()
    expect(s.budgetPlanActivations.filter((a) => a.effectiveFrom === '2026-10-01')).toEqual([])
    expect(planForMonth(s.budgetPlans, s.budgetPlanActivations, '2026-10', s.activeBudgetPlanId)?.id).toBe('old')
  })

  it('an old plan created in the switch month still covers the months before it', () => {
    useFinanceStore.setState({ budgetPlans: [plan('old', '2026-10-05T00:00:00Z'), plan('new', '2026-10-06T00:00:00Z')] })
    useFinanceStore.getState().activateBudgetPlan('new', '2026-10')
    const s = useFinanceStore.getState()
    expect(planForMonth(s.budgetPlans, s.budgetPlanActivations, '2026-09', s.activeBudgetPlanId)?.id).toBe('old')
    expect(planForMonth(s.budgetPlans, s.budgetPlanActivations, '2026-10', s.activeBudgetPlanId)?.id).toBe('new')
  })
})

describe('deleteBudgetPlan', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-10-19T09:00:00Z'))
    useFinanceStore.setState({
      budgetPlans: [plan('third', '2026-10-02T00:00:00Z'), plan('old', '2026-07-10T00:00:00Z'), plan('new', '2026-10-01T00:00:00Z')],
      budgetPlanActivations: [],
      activeBudgetPlanId: 'old',
    })
    useFinanceStore.getState().activateBudgetPlan('new', '2026-10')
  })
  afterEach(() => vi.useRealTimers())

  it('hands the current cycle to the fallback plan when the active plan is deleted', () => {
    useFinanceStore.getState().deleteBudgetPlan('new')
    const s = useFinanceStore.getState()
    expect(s.activeBudgetPlanId).toBe('third')
    expect(planForMonth(s.budgetPlans, s.budgetPlanActivations, '2026-10', s.activeBudgetPlanId)?.id).toBe('third')
    expect(planForMonth(s.budgetPlans, s.budgetPlanActivations, '2026-08', s.activeBudgetPlanId)?.id).toBe('old')
    expect(s.budgetPlanActivations.every((a) => a.planId !== 'new')).toBe(true)
  })

  it('only drops the activations of a plan that was not active', () => {
    useFinanceStore.getState().deleteBudgetPlan('old')
    const s = useFinanceStore.getState()
    expect(s.activeBudgetPlanId).toBe('new')
    expect(s.budgetPlanActivations.map((a) => a.planId)).toEqual(['new'])
  })

  it('marks the guided tour\'s Budget stop done when a tour exists, and writes nothing to the profile when none does', () => {
    const before = useFinanceStore.getState().profile
    useFinanceStore.setState({ profile: { ...before, financialProfile: undefined } })
    const bare = useFinanceStore.getState().profile
    useFinanceStore.getState().activateBudgetPlan('new', '2026-10')
    expect(useFinanceStore.getState().profile).toBe(bare)

    const onboarding = { v: 1 as const, step: 0, startedAt: '2026-12-01T00:00:00Z', tour: { stop: 'budget' as const, paused: false, status: { budget: 'skipped' as const } } }
    useFinanceStore.setState({ profile: { ...bare, financialProfile: { onboarding } } })
    useFinanceStore.getState().activateBudgetPlan('old', '2026-11')
    const tour = useFinanceStore.getState().profile.financialProfile?.onboarding?.tour
    expect(tour?.status.budget).toBe('done')
    expect(tour?.stop).toBe('budget')
  })
})

// iOS round 9: Undo on the very first activation left the plan "Active" through the live-plan fallback.
describe('undo of a first plan approval', () => {
  it('puts the plan back to its status before approval, so nothing is live', () => {
    useFinanceStore.setState({ budgetPlans: [{ ...plan('first', '2026-12-01T00:00:00Z'), status: 'draft' }], budgetPlanActivations: [], activeBudgetPlanId: null })
    useFinanceStore.getState().updateBudgetPlan('first', { status: 'ready' })
    const undo = useFinanceStore.getState().activateBudgetPlan('first', '2026-12', 'draft')
    useFinanceStore.getState().restoreBudgetActivation(undo)
    const s = useFinanceStore.getState()
    expect(s.activeBudgetPlanId).toBeNull()
    expect(s.budgetPlans[0].status).toBe('draft')
    expect(selectActivePlan(s.budgetPlans, s.activeBudgetPlanId)).toBeNull()
  })
})

// Every builder (planner, PlanFlow review, ManualBuilder) approves through approvePlan, so Undo is the same on each path.
describe('approvePlan', () => {
  it('returns the status before approval, and Undo through it leaves nothing live', () => {
    useFinanceStore.setState({ budgetPlans: [{ ...plan('first', '2026-12-01T00:00:00Z'), status: 'draft' }], budgetPlanActivations: [], activeBudgetPlanId: null })
    const before = approvePlan(useFinanceStore.getState(), 'first')
    expect(before).toBe('draft')
    expect(useFinanceStore.getState().budgetPlans[0].status).toBe('ready')
    useFinanceStore.getState().restoreBudgetActivation(useFinanceStore.getState().activateBudgetPlan('first', '2026-12', before))
    const s = useFinanceStore.getState()
    expect(s.budgetPlans[0].status).toBe('draft')
    expect(selectActivePlan(s.budgetPlans, s.activeBudgetPlanId)).toBeNull()
  })
  it('an already ready plan reports nothing, so Undo leaves its status alone', () => {
    useFinanceStore.setState({ budgetPlans: [plan('r', '2026-12-01T00:00:00Z')], budgetPlanActivations: [], activeBudgetPlanId: null })
    expect(approvePlan(useFinanceStore.getState(), 'r')).toBeUndefined()
    useFinanceStore.getState().restoreBudgetActivation(useFinanceStore.getState().activateBudgetPlan('r', '2026-12', undefined))
    expect(useFinanceStore.getState().budgetPlans[0].status).toBe('ready')
  })
})
