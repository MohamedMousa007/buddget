import { describe, expect, it } from 'vitest'
import type { TourRecord } from '@/lib/store/types'
import { leftSms, tourStops } from './tour'

const app = tourStops(true)
const at = (stop: TourRecord['stop'], status: TourRecord['status'] = {}): TourRecord => ({ stop, paused: false, status })

describe('leaving Bank messages', () => {
  it('moves on to Income without a status when the phone is armed (the record makes it done)', () => {
    expect(leftSms(at('sms'), app, true)).toEqual(at('income'))
  })
  it('is a skip, never done, after a denial, Later or a guide closed early', () => {
    expect(leftSms(at('sms'), app, false)).toEqual(at('income', { sms: 'skipped' }))
  })
  it('changes nothing when the answer lands after the tour left the stop', () => {
    const skippedAhead = at('income', { sms: 'skipped' })
    expect(leftSms(skippedAhead, app, true)).toBe(skippedAhead)
    expect(leftSms(skippedAhead, app, false)).toBe(skippedAhead)
  })
})
