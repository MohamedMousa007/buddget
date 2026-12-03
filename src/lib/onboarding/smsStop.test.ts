import { beforeEach, describe, expect, it, vi } from 'vitest'
import { useFinanceStore } from '@/lib/store/useFinanceStore'
import { goToTourStop, leaveSmsStop, startTour } from './tour'

vi.mock('@/lib/native/isNative', async (importOriginal) => ({ ...(await importOriginal<object>()), isNative: () => true }))
const tour = () => useFinanceStore.getState().profile.financialProfile?.onboarding?.tour

beforeEach(() => {
  useFinanceStore.getState().resetAllData()
  startTour()
  goToTourStop('sms')
})

describe('leaving Bank messages', () => {
  it('moves on to Income without a status when the phone is armed (the record makes it done)', () => {
    leaveSmsStop(true)
    expect(tour()).toMatchObject({ stop: 'income', status: {} })
  })
  it('is a skip, never done, after a denial, Later or a guide closed early', () => {
    leaveSmsStop(false)
    expect(tour()).toMatchObject({ stop: 'income', status: { sms: 'skipped' } })
  })
})
