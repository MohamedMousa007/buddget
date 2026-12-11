import { describe, it, expect } from 'vitest'
import { baselineAfterFlush, flushRetryDelay, reconnectDelay } from './flushBaseline'
import { emptySnapshot } from '@/lib/supabase/remote/snapshot'

describe('baselineAfterFlush', () => {
  const previous = emptySnapshot()
  const current = { ...emptySnapshot(), financialGoalsNotes: 'x' }

  it('advances the baseline after a successful flush', () => {
    expect(baselineAfterFlush(previous, current, true)).toBe(current)
  })

  it('keeps the old baseline after a failed flush so the diff is retried', () => {
    expect(baselineAfterFlush(previous, current, false)).toBe(previous)
  })

  it('QA-16: a row the server set aside stays out of the new baseline, so the next flush offers it again', () => {
    const delivered = { ...emptySnapshot(), expenses: [{ id: 'old', amount: 1 }] } as never
    const store = { ...emptySnapshot(), expenses: [{ id: 'old', amount: 2 }, { id: 'ok', amount: 3 }], debtPayments: [{ id: 'new' }] } as never
    const parked = [{ table: 'debt_payments', id: 'new', rootId: 'new', code: '22P02' }, { table: 'expenses', id: 'old', rootId: 'old', code: '23503' }] as never
    const next = baselineAfterFlush(delivered, store, true, parked)!
    expect(next.debtPayments).toEqual([])
    expect(next.expenses).toEqual([{ id: 'old', amount: 1 }, { id: 'ok', amount: 3 }])
  })
})

describe('flushRetryDelay', () => {
  it('D-4: backs off, then keeps retrying once a minute instead of giving up', () => {
    expect([0, 1, 2, 3, 4].map(flushRetryDelay)).toEqual([2_000, 6_000, 15_000, 30_000, 60_000])
    expect(flushRetryDelay(5)).toBe(60_000)
    expect(flushRetryDelay(500)).toBe(60_000)
  })
})

describe('reconnectDelay (BUD-127)', () => {
  it('keeps the 2 s debounce and spreads devices over the next 3 s', () => {
    expect(reconnectDelay(() => 0)).toBe(2_000)
    expect(reconnectDelay(() => 0.5)).toBe(3_500)
    expect(reconnectDelay(() => 0.999)).toBe(4_997)
  })
})

describe('reconnectDelay bounds (BUD-127)', () => {
  it('is always a whole number of ms in [2 s, 5 s), with the real random source too', () => {
    for (let i = 0; i < 200; i++) {
      const ms = reconnectDelay()
      expect(Number.isInteger(ms)).toBe(true)
      expect(ms).toBeGreaterThanOrEqual(2_000)
      expect(ms).toBeLessThan(5_000)
    }
  })
})
