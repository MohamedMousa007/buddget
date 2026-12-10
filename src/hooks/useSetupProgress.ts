'use client'

import { isLivePlan } from '@/lib/budget/activePlan'
import { useShallow } from 'zustand/react/shallow'
import { useFinanceStore } from '@/lib/store/useFinanceStore'
import { effectivePlanCategoryAmount } from '@/lib/budget/budgetPlans'
import { useSmsArmed } from '@/hooks/useSmsTracking'
import { isSetUpAccount } from '@/lib/accounts/kinds'
import { isNative } from '@/lib/native/isNative'
import { TOUR_STOPS, currentStop, tourStops } from '@/lib/onboarding/tour'
import type { BudgetPlan, FinanceStore, SavingsAccount, TourRecord, TourStatusMap, TourStopId } from '@/lib/store/types'

export type SetupStepId = 'accounts' | 'sms' | 'payday' | 'budget' | 'expense'

export interface SetupStep {
  id: SetupStepId
  done: boolean
}

export interface SetupInputs {
  /** SMS capture can run here (the iOS and Android apps); on the web the step is left out. */
  smsAvailable: boolean
  hasAccount: boolean
  smsArmed: boolean
  hasPayday: boolean
  hasBudget: boolean
  hasTransaction: boolean
}

export interface SetupProgress {
  steps: SetupStep[]
  doneCount: number
  pct: number
  hasTransaction: boolean
}

export function computeSetupSteps({ smsAvailable, hasAccount, smsArmed, hasPayday, hasBudget, hasTransaction }: SetupInputs) {
  const steps: SetupStep[] = [
    { id: 'accounts', done: hasAccount },
    ...(smsAvailable ? [{ id: 'sms' as const, done: smsArmed }] : []),
    { id: 'payday', done: hasPayday },
    { id: 'budget', done: hasBudget },
    { id: 'expense', done: hasTransaction },
  ]
  const doneCount = steps.filter((s) => s.done).length
  return { steps, doneCount, pct: Math.round((doneCount / steps.length) * 100) }
}

/** Setup checklist state derived from the stores, counting only the steps this platform can do; `hasTransaction` = any expense or income event. */
export function useSetupProgress(): SetupProgress {
  const smsArmed = useSmsArmed()
  const snap = useFinanceStore(
    useShallow((s) => ({
      hasAccount: s.paymentMethods.some(isSetUpAccount),
      hasPayday: s.incomeSources.some((i) => i.isRecurring),
      hasBudget: hasLiveBudget(s.budgetPlans),
      hasTransaction: s.expenses.length + s.incomeEvents.length > 0,
    })),
  )
  return { ...computeSetupSteps({ smsAvailable: isNative(), smsArmed, ...snap }), hasTransaction: snap.hasTransaction }
}

/** A live plan with at least one funded line; the same test for the checklist and the tour. */
export function hasLiveBudget(plans: BudgetPlan[]): boolean {
  return plans.filter(isLivePlan).some((p) => p.categories.some((c) => effectivePlanCategoryAmount(c) > 0))
}

/** A pocket the user made: not the system Monthly Savings vault, not a goal's part. */
export const isOwnPocket = (a: SavingsAccount) => a.type !== 'vault' && !a.isMonthlySavings && !a.goalId

export interface TourStep {
  id: TourStopId
  done: boolean
}

export interface TourProgress {
  steps: TourStep[]
  doneCount: number
  total: number
  pct: number
}

export interface TourInputs {
  smsAvailable: boolean
  tour: TourRecord | undefined
  /** Whether a real record exists for each stop (Flow has none). */
  has: Record<Exclude<TourStopId, 'flow'>, boolean>
}

const closes = (s: TourStatusMap[TourStopId]) => s === 'done' || s === 'none'

/**
 * Finish setup over the tour's stops. A real record beats the stored status; `skipped` never counts.
 * Flow is done once the tour has left it; Budget only through an approved plan (`done`) or a live plan.
 */
export function computeTourStops({ smsAvailable, tour, has }: TourInputs): TourProgress {
  const status: TourStatusMap = tour?.status ?? {}
  const done = (id: TourStopId): boolean => {
    if (id === 'flow') return status.flow !== undefined || (!!tour && TOUR_STOPS.indexOf(tour.stop) > 0)
    if (id === 'budget') return has.budget || status.budget === 'done'
    return has[id] || closes(status[id])
  }
  const steps = tourStops(smsAvailable).map((id) => ({ id, done: done(id) }))
  const doneCount = steps.filter((s) => s.done).length
  return { steps, doneCount, total: steps.length, pct: Math.round((doneCount / steps.length) * 100) }
}

/**
 * The pause prompt's count: done stops up to the one the tour is on. A stop ahead already closed (debts answered "No debts"
 * on the start screens) counts once the tour gets there, so the prompt never reads "1 of 9 done" on stop 1.
 */
export function doneSoFar(progress: TourProgress, stop: TourStopId): number {
  const at = progress.steps.findIndex((s) => s.id === stop)
  return progress.steps.slice(0, at + 1).filter((s) => s.done).length
}

type RecordSlices = Pick<
  FinanceStore,
  | 'paymentMethods' | 'incomeSources' | 'subscriptions' | 'investmentHoldings' | 'savingsHoldings' | 'savingsAccounts' | 'debts' | 'goals'
  | 'budgetPlans' | 'activeBudgetPlanId' | 'budgetPlanActivations'
>

/**
 * Budget counts for the tour only once a plan went live. The active plan counts even without a funded line (the finish
 * opens on it), once it was activated; an older activated plan, or one from before plan statuses existed, needs a funded line. A plan still in
 * review (`ready`, never activated) does not count.
 */
export function hasActivatedBudget(s: Pick<RecordSlices, 'budgetPlans' | 'activeBudgetPlanId' | 'budgetPlanActivations'>): boolean {
  if (hasActivatedActivePlan(s)) return true
  return hasLiveBudget(s.budgetPlans.filter((p) => isActivated(p, s.budgetPlanActivations)))
}

const isActivated = (p: BudgetPlan, activations: RecordSlices['budgetPlanActivations']) => p.status === undefined || activations.some((a) => a.planId === p.id)

/** The active plan, only when it really went live: deleting a plan can promote one still in review without an activation. */
export function hasActivatedActivePlan(s: Pick<RecordSlices, 'budgetPlans' | 'activeBudgetPlanId' | 'budgetPlanActivations'>): boolean {
  return s.budgetPlans.some((p) => p.id === s.activeBudgetPlanId && isLivePlan(p) && isActivated(p, s.budgetPlanActivations))
}

/** Which stops already hold a real record. The untracked system Cash and the system savings vault never count. */
export function tourRecords(s: RecordSlices): Omit<TourInputs['has'], 'sms'> {
  return {
    accounts: s.paymentMethods.some(isSetUpAccount),
    income: s.incomeSources.some((i) => i.isRecurring),
    subs: s.subscriptions.length > 0,
    savings: s.investmentHoldings.length > 0 || s.savingsHoldings.length > 0 || s.savingsAccounts.some(isOwnPocket),
    debts: s.debts.length > 0,
    goals: s.goals.length > 0,
    budget: hasActivatedBudget(s),
  }
}

/** Tour progress from the stores, counting only the stops this platform runs. */
export function useTourProgress(): TourProgress {
  const smsArmed = useSmsArmed()
  const tour = useFinanceStore((s) => s.profile.financialProfile?.onboarding?.tour)
  const has = useFinanceStore(useShallow(tourRecords))
  return computeTourStops({ smsAvailable: isNative(), tour, has: { ...has, sms: smsArmed } })
}

/** A Finish setup row: `later` is a stop the user skipped (it never counts), `current` the one the tour resumes on. */
export type TourRowState = 'done' | 'later' | 'current' | 'todo'

export interface TourRow {
  id: TourStopId
  state: TourRowState
}

/** Rows for Finish setup: done beats Later, Later beats current; current is the paused stop, else the first open one. */
export function tourRows(progress: TourProgress, tour: TourRecord | undefined): TourRow[] {
  const open = (id: TourStopId) => !progress.steps.find((s) => s.id === id)?.done && tour?.status[id] !== 'skipped'
  const stops = progress.steps.map((s) => s.id)
  const paused = tour ? currentStop(tour.stop, stops) : undefined
  const current = paused && open(paused) ? paused : stops.find(open)
  return progress.steps.map((s) => ({
    id: s.id,
    state: s.done ? 'done' : tour?.status[s.id] === 'skipped' ? 'later' : s.id === current ? 'current' : 'todo',
  }))
}

export interface FinishSetup {
  /** The 9 tour stops (8 on the web) instead of the 5-step checklist. */
  tour: boolean
  doneCount: number
  total: number
  pct: number
}

/** Finish setup counts the tour's stops only with `onboarding_v2` on and a tour record; otherwise the 5-step checklist, unchanged. */
export function finishSetupProgress(flagOn: boolean, hasTour: boolean, setup: Pick<SetupProgress, 'steps' | 'doneCount' | 'pct'>, tour: TourProgress): FinishSetup {
  if (flagOn && hasTour) return { tour: true, doneCount: tour.doneCount, total: tour.total, pct: tour.pct }
  return { tour: false, doneCount: setup.doneCount, total: setup.steps.length, pct: setup.pct }
}
