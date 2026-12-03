import { beforeEach, describe, expect, it } from 'vitest'
import { useFinanceStore } from '@/lib/store/useFinanceStore'
import type { TourRecord } from '@/lib/store/types'
import {
  TOUR_STOPS, advanced, currentStop, goToTourStop, markTourStopNone, markedNone, nextTourStop, pauseTour, resumeTour,
  saidNoDebts, setTourStopStatus, skipTourStop, skipped, startTour, tourStops,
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
