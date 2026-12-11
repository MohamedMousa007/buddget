import { describe, expect, it } from 'vitest'
import { computeSetupSteps, computeTourStops, doneSoFar, finishSetupProgress, tourRecords, tourRows, type TourInputs } from './useSetupProgress'
import type { BudgetPlan, PaymentMethod, SavingsAccount } from '@/lib/store/types'

const none = { smsAvailable: true, hasAccount: false, smsArmed: false, hasPayday: false, hasBudget: false, hasTransaction: false }
const all = { smsAvailable: true, hasAccount: true, smsArmed: true, hasPayday: true, hasBudget: true, hasTransaction: true }

describe('computeSetupSteps', () => {
  it('starts at zero with five steps in order, accounts first, where SMS capture can run', () => {
    const r = computeSetupSteps(none)
    expect(r.steps.map((s) => s.id)).toEqual(['accounts', 'sms', 'payday', 'budget', 'expense'])
    expect(r).toMatchObject({ doneCount: 0, pct: 0 })
  })
  it('counts each finished step', () => {
    expect(computeSetupSteps({ ...none, hasAccount: true }).pct).toBe(20)
    expect(computeSetupSteps({ ...none, smsArmed: true, hasBudget: true }).pct).toBe(40)
    expect(computeSetupSteps({ ...none, hasPayday: true, hasBudget: true, hasTransaction: true }).pct).toBe(60)
  })
  it('reaches 100 when everything is done', () => {
    expect(computeSetupSteps(all)).toMatchObject({ doneCount: 5, pct: 100 })
  })
  it('leaves the SMS step out where capture cannot run, and counts over four', () => {
    const r = computeSetupSteps({ ...none, smsAvailable: false })
    expect(r.steps.map((s) => s.id)).toEqual(['accounts', 'payday', 'budget', 'expense'])
    expect(r).toMatchObject({ doneCount: 0, pct: 0 })
    expect(computeSetupSteps({ ...none, smsAvailable: false, hasAccount: true, hasPayday: true, hasBudget: true })).toMatchObject({ doneCount: 3, pct: 75 })
  })
  it('ignores a synced SMS intent where the step does not apply, and reaches 100 without it', () => {
    expect(computeSetupSteps({ ...none, smsAvailable: false, smsArmed: true })).toMatchObject({ doneCount: 0, pct: 0 })
    expect(computeSetupSteps({ ...all, smsAvailable: false, smsArmed: false })).toMatchObject({ doneCount: 4, pct: 100 })
  })
})

const noRecords: TourInputs['has'] = { accounts: false, sms: false, income: false, subs: false, savings: false, debts: false, goals: false, budget: false }
const tourAt = (stop: NonNullable<TourInputs['tour']>['stop'], status: NonNullable<TourInputs['tour']>['status'] = {}) => ({ stop, paused: false, status })
const doneIds = (i: TourInputs) => computeTourStops(i).steps.filter((s) => s.done).map((s) => s.id)

describe('computeTourStops', () => {
  it('counts nine stops in the apps and eight on the web', () => {
    expect(computeTourStops({ smsAvailable: true, tour: undefined, has: noRecords })).toMatchObject({ doneCount: 0, total: 9, pct: 0 })
    const web = computeTourStops({ smsAvailable: false, tour: undefined, has: { ...noRecords, sms: true } })
    expect(web.steps.map((s) => s.id)).not.toContain('sms')
    expect(web).toMatchObject({ doneCount: 0, total: 8 })
  })
  it('done and none count, skipped does not', () => {
    const tour = tourAt('goals', { income: 'none', subs: 'done', savings: 'skipped' })
    expect(doneIds({ smsAvailable: true, tour, has: noRecords })).toEqual(['flow', 'income', 'subs'])
  })
  it('a real record beats the status', () => {
    const tour = tourAt('goals', { accounts: 'skipped', debts: 'skipped' })
    expect(doneIds({ smsAvailable: true, tour, has: { ...noRecords, accounts: true, debts: true, sms: true } })).toEqual(['flow', 'accounts', 'sms', 'debts'])
  })
  it('Savings and Debts said none count as done; Later on Goals does not', () => {
    const tour = tourAt('budget', { savings: 'none', debts: 'none', goals: 'skipped' })
    expect(doneIds({ smsAvailable: true, tour, has: noRecords })).toEqual(['flow', 'savings', 'debts'])
  })
  it('debts and goals from the start questions count, even after Later or a stale none', () => {
    const tour = tourAt('budget', { debts: 'skipped', goals: 'skipped' })
    expect(doneIds({ smsAvailable: true, tour, has: { ...noRecords, debts: true, goals: true } })).toEqual(['flow', 'debts', 'goals'])
    expect(doneIds({ smsAvailable: true, tour: tourAt('goals', { debts: 'none' }), has: { ...noRecords, debts: true } })).toEqual(['flow', 'debts'])
  })
  it('Flow is done once the tour has left it', () => {
    expect(doneIds({ smsAvailable: true, tour: tourAt('flow'), has: noRecords })).toEqual([])
    expect(doneIds({ smsAvailable: true, tour: tourAt('accounts'), has: noRecords })).toEqual(['flow'])
    expect(doneIds({ smsAvailable: true, tour: undefined, has: noRecords })).toEqual([])
  })
  it('Budget is done only by an approved plan or a live plan; Later and none leave it open', () => {
    const at = (status: NonNullable<TourInputs['tour']>['status']) => doneIds({ smsAvailable: true, tour: tourAt('budget', status), has: noRecords })
    expect(at({ budget: 'skipped' })).not.toContain('budget')
    expect(at({ budget: 'none' })).not.toContain('budget')
    expect(at({ budget: 'done' })).toContain('budget')
    expect(doneIds({ smsAvailable: true, tour: undefined, has: { ...noRecords, budget: true } })).toEqual(['budget'])
  })
  it('reaches 100 over the stops this platform runs', () => {
    const all = { ...noRecords, accounts: true, income: true, subs: true, savings: true, debts: true, goals: true, budget: true }
    expect(computeTourStops({ smsAvailable: false, tour: tourAt('budget'), has: all })).toMatchObject({ doneCount: 8, pct: 100 })
    expect(computeTourStops({ smsAvailable: true, tour: tourAt('budget'), has: all })).toMatchObject({ doneCount: 8, total: 9, pct: 89 })
  })
})

describe('tourRecords', () => {
  const empty = { paymentMethods: [], incomeSources: [], subscriptions: [], investmentHoldings: [], savingsHoldings: [], savingsAccounts: [], debts: [], goals: [], budgetPlans: [], activeBudgetPlanId: null, budgetPlanActivations: [] }
  const cash = { id: 'cash-1', type: 'cash', name: 'Cash' } as unknown as PaymentMethod
  const pocket = (p: Partial<SavingsAccount>) => ({ id: 'p', name: 'p', category: 'savings', type: 'bank', currency: 'EGP', currentBalance: 0, createdAt: '', ...p }) as SavingsAccount

  it('the untracked system Cash is not an account; a tracked one is', () => {
    expect(tourRecords({ ...empty, paymentMethods: [cash] }).accounts).toBe(false)
    expect(tourRecords({ ...empty, paymentMethods: [{ ...cash, openingBalance: 100, openingAt: '2026-12-01' }] }).accounts).toBe(true)
  })
  it('the system savings vault and goal parts are not savings; a pocket of the user is', () => {
    expect(tourRecords({ ...empty, savingsAccounts: [pocket({ type: 'vault', isMonthlySavings: true }), pocket({ goalId: 'g1' })] }).savings).toBe(false)
    expect(tourRecords({ ...empty, savingsAccounts: [pocket({})] }).savings).toBe(true)
  })
  it('a plan in review does not close Budget; an activated or pre-status plan does', () => {
    const plan = (p: Partial<BudgetPlan>) => ({ id: 'b1', name: 'Plan', categories: [{ id: 'c', name: 'Food', amount: 1000, subcategories: [] }], createdAt: '', ...p }) as unknown as BudgetPlan
    const inReview = { ...empty, budgetPlans: [plan({ status: 'ready' })] }
    expect(tourRecords(inReview).budget).toBe(false)
    expect(tourRecords({ ...inReview, activeBudgetPlanId: 'b1' }).budget).toBe(false)
    expect(tourRecords({ ...inReview, budgetPlanActivations: [{ id: 'a', planId: 'b1', effectiveFrom: '2026-12-01', createdAt: '' }] }).budget).toBe(true)
    expect(tourRecords({ ...empty, budgetPlans: [plan({})] }).budget).toBe(true)
  })
  it('the active plan closes Budget even without a funded line, as the finish does; a plan in review still does not', () => {
    const plan = (p: Partial<BudgetPlan>) => ({ id: 'b1', name: 'Plan', categories: [], createdAt: '', ...p }) as unknown as BudgetPlan
    const activation = [{ id: 'a', planId: 'b1', effectiveFrom: '2026-12-01', createdAt: '' }]
    expect(tourRecords({ ...empty, budgetPlans: [plan({ status: 'ready' })], activeBudgetPlanId: 'b1', budgetPlanActivations: activation }).budget).toBe(true)
    expect(tourRecords({ ...empty, budgetPlans: [plan({ status: 'ready' })], activeBudgetPlanId: 'b1' }).budget).toBe(false)
    expect(tourRecords({ ...empty, budgetPlans: [plan({ status: 'ready' })] }).budget).toBe(false)
    expect(tourRecords({ ...empty, budgetPlans: [plan({ status: 'draft' })], activeBudgetPlanId: 'b1' }).budget).toBe(false)
  })
  it('any debt, lent money included, and any goal is a record', () => {
    expect(tourRecords({ ...empty, debts: [{ id: 'd', direction: 'they_owe' } as never] }).debts).toBe(true)
    expect(tourRecords({ ...empty, goals: [{ id: 'g' } as never] }).goals).toBe(true)
  })
  it('an empty store holds no record for any stop', () => {
    expect(Object.values(tourRecords(empty)).some(Boolean)).toBe(false)
  })
})

describe('Finish setup while the tour is paused', () => {
  const paused = { stop: 'sms' as const, paused: true, status: {} }
  it('counts Flow and Accounts done (2 of 9, 2 of 8 on the web) and resumes on the paused stop', () => {
    const app = computeTourStops({ smsAvailable: true, tour: paused, has: { ...noRecords, accounts: true } })
    expect(app).toMatchObject({ doneCount: 2, total: 9, pct: 22 })
    expect(tourRows(app, paused).map((r) => r.state)).toEqual(['done', 'done', 'current', 'todo', 'todo', 'todo', 'todo', 'todo', 'todo'])
    const web = computeTourStops({ smsAvailable: false, tour: paused, has: { ...noRecords, accounts: true } })
    expect(web).toMatchObject({ doneCount: 2, total: 8 })
    expect(tourRows(web, paused).find((r) => r.state === 'current')?.id).toBe('income')
  })
  it('a skipped stop reads Later and never counts; Budget on Later leaves 8 of 9', () => {
    const tour = { stop: 'budget' as const, paused: false, status: { income: 'skipped' as const, budget: 'skipped' as const } }
    const has = { ...noRecords, accounts: true, sms: true, income: true, subs: true, savings: true, debts: true, goals: true }
    const p = computeTourStops({ smsAvailable: true, tour, has })
    expect(p).toMatchObject({ doneCount: 8, total: 9 })
    const rows = tourRows(p, tour)
    expect(rows.find((r) => r.id === 'income')?.state).toBe('done')
    expect(rows.find((r) => r.id === 'budget')?.state).toBe('later')
    expect(rows.some((r) => r.state === 'current')).toBe(false)
  })
})

describe('finishSetupProgress', () => {
  const setup = computeSetupSteps({ ...none, hasAccount: true })
  const tour = computeTourStops({ smsAvailable: true, tour: tourAt('income'), has: { ...noRecords, accounts: true } })
  it('with onboarding_v2 off, keeps the five-step checklist exactly, tour record or not', () => {
    expect(finishSetupProgress(false, true, setup, tour)).toEqual({ tour: false, doneCount: 1, total: 5, pct: 20 })
    expect(finishSetupProgress(false, false, setup, tour)).toEqual({ tour: false, doneCount: 1, total: 5, pct: 20 })
  })
  it('with the flag on but no tour (an older account), still the checklist', () => {
    expect(finishSetupProgress(true, false, setup, tour).tour).toBe(false)
  })
  it('with the flag on and a tour, counts the tour stops', () => {
    expect(finishSetupProgress(true, true, setup, tour)).toEqual({ tour: true, doneCount: tour.doneCount, total: 9, pct: tour.pct })
  })
})

describe('doneSoFar (the pause prompt)', () => {
  it('reads 0 on stop 1 even with debts closed as none on the start screens', () => {
    const tour = tourAt('flow', { debts: 'none' })
    const p = computeTourStops({ smsAvailable: true, tour, has: noRecords })
    expect(p.doneCount).toBe(1)
    expect(doneSoFar(p, 'flow')).toBe(0)
  })
  it('on Accounts with an account added counts Flow and Accounts, matching the 2/9 label', () => {
    const p = computeTourStops({ smsAvailable: true, tour: tourAt('accounts', { debts: 'none' }), has: { ...noRecords, accounts: true } })
    expect(p.doneCount).toBe(3)
    expect(doneSoFar(p, 'accounts')).toBe(2)
  })
  it('counts the closed debts stop once the tour reaches it', () => {
    const p = computeTourStops({ smsAvailable: true, tour: tourAt('debts', { debts: 'none' }), has: noRecords })
    expect(doneSoFar(p, 'debts')).toBe(2)
  })
})
