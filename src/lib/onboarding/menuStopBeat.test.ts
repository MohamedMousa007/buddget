import { beforeEach, describe, expect, it } from 'vitest'
import { computeTourStops, type TourInputs } from '@/hooks/useSetupProgress'
import { useFinanceStore } from '@/lib/store/useFinanceStore'
import { menuStopBeat, type MenuStopFacts } from './menuStopBeat'
import { chooseIncomeVaries, goToTourStop, skipTourStop, startTour } from './tour'

const facts = (over: Partial<MenuStopFacts> = {}): MenuStopFacts => ({ onPage: true, arrived: false, hasRecord: false, sheetOpen: false, ...over })
const noRecords: TourInputs['has'] = { accounts: false, sms: false, income: false, subs: false, savings: false, debts: false, goals: false, budget: false }
const onboarding = () => useFinanceStore.getState().profile.financialProfile?.onboarding
const incomeDone = (has = noRecords) => computeTourStops({ smsAvailable: true, tour: onboarding()?.tour, has }).steps.find((s) => s.id === 'income')?.done

beforeEach(() => useFinanceStore.getState().resetAllData())

describe('menu stop beats', () => {
  it('goes through the menu, the example, the empty state, a sheet and the result', () => {
    expect(menuStopBeat(facts({ onPage: false }))).toBe('go')
    expect(menuStopBeat(facts())).toBe('arrive')
    expect(menuStopBeat(facts({ arrived: true }))).toBe('do')
    expect(menuStopBeat(facts({ arrived: true, sheetOpen: true }))).toBe('sheet')
    expect(menuStopBeat(facts({ arrived: true, hasRecord: true }))).toBe('see')
  })
  it('a sheet closed without saving goes back to the empty state; a user who already has one lands on See', () => {
    expect(menuStopBeat(facts({ arrived: true, sheetOpen: false }))).toBe('do')
    expect(menuStopBeat(facts({ hasRecord: true }))).toBe('see')
  })
  it('irregular income shows its confirmation, and a saved salary beats it', () => {
    expect(menuStopBeat(facts({ arrived: true, saidNone: true }))).toBe('none')
    expect(menuStopBeat(facts({ arrived: true, saidNone: true, sheetOpen: true }))).toBe('sheet')
    expect(menuStopBeat(facts({ arrived: true, saidNone: true, hasRecord: true }))).toBe('see')
  })
})

describe('irregular income closes the income stop as none', () => {
  it('stores the choice, marks income none without moving on, and counts it done with no income source', () => {
    startTour()
    goToTourStop('income')
    expect(incomeDone()).toBe(false)
    chooseIncomeVaries({ kind: 'varies', average: 8000 })
    expect(onboarding()?.incomeVaries).toEqual({ kind: 'varies', average: 8000 })
    expect(onboarding()?.tour?.status.income).toBe('none')
    expect(onboarding()?.tour?.stop).toBe('income')
    expect(incomeDone()).toBe(true)
  })
  it('a later Skip keeps it closed instead of downgrading it to skipped', () => {
    startTour()
    goToTourStop('income')
    chooseIncomeVaries({ kind: 'not_earning' })
    skipTourStop()
    expect(onboarding()?.tour?.status.income).toBe('none')
    expect(onboarding()?.tour?.stop).toBe('subs')
  })
  it('Skip alone leaves income skipped, which does not count', () => {
    startTour()
    goToTourStop('income')
    skipTourStop()
    expect(onboarding()?.tour?.status.income).toBe('skipped')
    expect(incomeDone()).toBe(false)
  })
  it('writes nothing for a user with no tour', () => {
    expect(chooseIncomeVaries({ kind: 'supported' })).toBeUndefined()
    expect(onboarding()?.incomeVaries).toBeUndefined()
  })
})
