import { beforeEach, describe, expect, it } from 'vitest'
import { useFinanceStore } from '@/lib/store/useFinanceStore'
import type { TourRecord } from '@/lib/store/types'
import { useTourSession } from './tourSession'
import {
  TOUR_STOPS, advanced, atFinish, currentStop, finishTour, finishedRecord, goToTourStop, markTourStopNone, markedNone, nextTourStop,
  pauseTour, resumeFromPause, resumeTour, resumeTourAt, resumedAt, saidNoDebts, setTourStopStatus, skipTourStop, skipped, startTour, tourRunning, tourStops,
} from './tour'

const app = tourStops(true)
const web = tourStops(false)
const at = (stop: TourRecord['stop'], status: TourRecord['status'] = {}): TourRecord => ({ stop, paused: false, status })
const onboarding = () => useFinanceStore.getState().profile.financialProfile?.onboarding

beforeEach(() => useFinanceStore.getState().resetAllData())

describe('tour stops', () => {
  it('runs nine stops in the apps and drops Bank messages on the web', () => {
    expect(app).toEqual(['flow', 'accounts', 'sms', 'income', 'subs', 'savings', 'debts', 'goals', 'budget'])
    expect(web).toEqual(TOUR_STOPS.filter((s) => s !== 'sms'))
    expect(web).toHaveLength(8)
  })
  it('reads a synced Bank messages stop as Income on the web', () => {
    expect(currentStop('sms', web)).toBe('income')
    expect(advanced(at('sms'), web).stop).toBe('subs')
  })
})

describe('transitions', () => {
  it('next moves one stop on, and stays on the last stop', () => {
    expect(advanced(at('accounts'), app).stop).toBe('sms')
    expect(advanced(at('accounts'), web).stop).toBe('income')
    expect(advanced(at('budget'), app).stop).toBe('budget')
  })
  it('skip marks the stop skipped and moves on, without downgrading a closed stop', () => {
    expect(skipped(at('income'), app)).toMatchObject({ stop: 'subs', status: { income: 'skipped' } })
    expect(skipped(at('debts', { debts: 'none' }), app).status.debts).toBe('none')
    expect(skipped(at('budget', { budget: 'done' }), app)).toMatchObject({ stop: 'budget', status: { budget: 'done' } })
    expect(skipped(at('budget'), app)).toMatchObject({ stop: 'budget', status: { budget: 'skipped' } })
  })
  it('none marks the stop and moves on', () => {
    expect(markedNone(at('debts'), app)).toMatchObject({ stop: 'goals', status: { debts: 'none' } })
  })
  it('No debts closes the stop as none without a debt, and only moves on with one', () => {
    expect(saidNoDebts(at('debts'), app, false)).toMatchObject({ stop: 'goals', status: { debts: 'none' } })
    const withDebt = saidNoDebts(at('debts'), app, true)
    expect(withDebt.stop).toBe('goals')
    expect(withDebt.status.debts).toBeUndefined()
  })
  it('I don\'t have any on Savings closes it as none and moves on to Debts', () => {
    expect(markedNone(at('savings'), app)).toMatchObject({ stop: 'debts', status: { savings: 'none' } })
  })
})

describe('writers', () => {
  it('start creates the tour once and keeps one under way', () => {
    expect(startTour()).toEqual({ stop: 'flow', paused: false, status: {} })
    nextTourStop()
    expect(startTour().stop).toBe('accounts')
    expect(onboarding()).toMatchObject({ v: 1, tour: { stop: 'accounts' } })
  })
  it('pause keeps the stop, and Keep going returns to it', () => {
    startTour()
    goToTourStop('savings')
    pauseTour()
    expect(onboarding()?.tour).toMatchObject({ stop: 'savings', paused: true })
    resumeTour()
    expect(onboarding()?.tour).toMatchObject({ stop: 'savings', paused: false })
  })
  it('skip, none and set status write the whole tour', () => {
    startTour()
    goToTourStop('income')
    skipTourStop()
    markTourStopNone()
    setTourStopStatus('budget', 'done')
    expect(onboarding()?.tour).toEqual({ stop: 'savings', paused: false, status: { income: 'skipped', subs: 'none', budget: 'done' } })
  })
  it('never creates a record for a user with no tour', () => {
    expect(setTourStopStatus('budget', 'done')).toBeUndefined()
    expect(nextTourStop()).toBeUndefined()
    expect(pauseTour()).toBeUndefined()
    expect(onboarding()).toBeUndefined()
  })
})

describe('finish', () => {
  it('begins only on Budget once it is closed (approved, Later, Skip) or a plan is already activated', () => {
    expect(atFinish(at('goals', { budget: 'done' }), app, true)).toBe(false)
    expect(atFinish(at('budget'), app, false)).toBe(false)
    expect(atFinish(at('budget', { budget: 'skipped' }), app, false)).toBe(true)
    expect(atFinish(at('budget', { budget: 'done' }), web, false)).toBe(true)
    expect(atFinish(at('budget'), app, true)).toBe(true)
  })
  it('stamps doneAt, clears a pause and keeps every stop status', () => {
    const now = new Date('2026-12-03T10:00:00Z')
    const t: TourRecord = { stop: 'budget', paused: true, status: { budget: 'skipped', debts: 'none' } }
    expect(finishedRecord(t, now)).toEqual({ tour: { ...t, paused: false }, doneAt: '2026-12-03T10:00:00.000Z', skippedAt: undefined })
  })
  it('a finished tour never runs again, and is not paused', () => {
    startTour()
    goToTourStop('budget')
    skipTourStop()
    expect(tourRunning(onboarding())).toBe(true)
    finishTour()
    expect(onboarding()?.doneAt).toBeTruthy()
    expect(onboarding()?.tour).toMatchObject({ stop: 'budget', paused: false, status: { budget: 'skipped' } })
    expect(tourRunning(onboarding())).toBe(false)
    expect(startTour()).toMatchObject({ stop: 'budget' })
    expect(tourRunning(onboarding())).toBe(false)
  })
  it('a paused tour is not running; finishing needs a tour', () => {
    expect(finishTour()).toBeUndefined()
    expect(onboarding()).toBeUndefined()
    startTour()
    pauseTour()
    expect(tourRunning(onboarding())).toBe(false)
  })
})

describe('resuming', () => {
  const started = () => {
    startTour()
    goToTourStop('income')
  }
  beforeEach(() => useTourSession.setState({ incomeArrived: false, accountsArrived: false, resumePath: null }))

  it('a Later row resumes the tour at that stop and keeps its status', () => {
    expect(resumedAt({ stop: 'budget', paused: true, status: { income: 'skipped' } }, 'income', app)).toEqual({ stop: 'income', paused: false, status: { income: 'skipped' } })
    started()
    pauseTour()
    resumeTourAt('subs')
    expect(onboarding()?.tour).toMatchObject({ stop: 'subs', paused: false })
  })
  it('a pause keeps what the stop remembered; moving to another stop drops it', () => {
    started()
    useTourSession.setState({ incomeArrived: true })
    pauseTour()
    expect(useTourSession.getState().incomeArrived).toBe(true)
    resumeTour()
    expect(useTourSession.getState().incomeArrived).toBe(true)
    skipTourStop()
    expect(useTourSession.getState().incomeArrived).toBe(false)
  })
  it('Resume clears the remembered page and runs the tour again on the same stop', () => {
    started()
    useTourSession.setState({ resumePath: '/paydays' })
    pauseTour()
    resumeFromPause()
    expect(useTourSession.getState().resumePath).toBeNull()
    expect(onboarding()?.tour).toMatchObject({ stop: 'income', paused: false })
  })
})

describe('undoing a budget activation', () => {
  const plan = { id: 'b1', name: 'Plan', categories: [], createdAt: '2026-12-01T00:00:00Z', status: 'ready' } as never
  it('puts the tour back as it was: Budget no longer done', () => {
    startTour()
    useFinanceStore.setState({ budgetPlans: [plan] })
    const undo = useFinanceStore.getState().activateBudgetPlan('b1', '2026-12')
    expect(onboarding()?.tour?.status.budget).toBe('done')
    useFinanceStore.getState().restoreBudgetActivation(undo)
    expect(onboarding()?.tour?.status.budget).toBeUndefined()
    expect(useFinanceStore.getState().activeBudgetPlanId).toBeNull()
  })
  it('keeps a Later the user had already chosen', () => {
    startTour()
    setTourStopStatus('budget', 'skipped')
    useFinanceStore.setState({ budgetPlans: [plan] })
    const undo = useFinanceStore.getState().activateBudgetPlan('b1', '2026-12')
    useFinanceStore.getState().restoreBudgetActivation(undo)
    expect(onboarding()?.tour?.status.budget).toBe('skipped')
  })
})
