import { describe, expect, it, vi } from 'vitest'

vi.mock('@/lib/server/emitNotification', () => ({ emitNotification: vi.fn() }))
vi.mock('@/lib/server/userDictionary', () => ({ getUserDictionary: async () => ({}) }))
vi.mock('@/lib/notifications/serverCopy', () => ({ renderServerCopy: () => ({}) }))
import { smsQueueColumns } from './registry'

const NOW = '2026-12-11T16:00:00.000Z'
const base = { pending: 4, oldestAt: '2026-11-13T10:00:00Z', lastResult: 'delivered' }

describe('smsQueueColumns (BUD-129, migration 0409)', () => {
  it('writes the owner split and background result when the phone sent them', () => {
    expect(smsQueueColumns({ ...base, evicted: 0, own: 0, other: 1, unowned: 3, bgResult: 'bg_delivered', bgAt: NOW }, NOW)).toEqual({
      sms_queue_pending: 4, sms_queue_oldest_at: base.oldestAt, sms_last_result: 'delivered', sms_queue_reported_at: NOW, sms_evicted_count: 0,
      sms_queue_own_count: 0, sms_queue_other_count: 1, sms_queue_unowned_count: 3, sms_bg_result: 'bg_delivered', sms_bg_at: NOW,
    })
  })

  it('leaves the new columns alone for an older build, and never writes half a split', () => {
    const cols = smsQueueColumns({ ...base, own: 2, bgResult: null }, NOW)
    expect(cols).not.toHaveProperty('sms_queue_own_count')
    expect(cols).not.toHaveProperty('sms_bg_result')
    expect(cols).not.toHaveProperty('sms_evicted_count')
  })
})
