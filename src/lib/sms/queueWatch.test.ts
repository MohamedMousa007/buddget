import { describe, expect, it } from 'vitest'
import { canaryState, watchFindings, type WatchDevice } from './queueWatch'

const NOW = Date.parse('2026-11-13T12:00:00Z')
const hoursAgo = (h: number) => new Date(NOW - h * 3600_000).toISOString()
const device = (o: Partial<WatchDevice>): WatchDevice => ({
  user_id: 'u1', device_id: 'd1', platform: 'ios', name: null, collects_sms: true,
  last_seen_at: hoursAgo(1), last_sms_at: hoursAgo(5), sms_queue_pending: 0, sms_queue_oldest_at: null, sms_last_result: null, sms_evicted_count: 0, sms_queue_reported_at: hoursAgo(5), ...o,
})

describe('watchFindings', () => {
  it('flags a queue whose oldest message is over a day old, not a fresh one', () => {
    expect(watchFindings([device({ sms_queue_pending: 2, sms_queue_oldest_at: hoursAgo(30) })], NOW).map((f) => f.kind)).toEqual(['stuck'])
    expect(watchFindings([device({ sms_queue_pending: 2, sms_queue_oldest_at: hoursAgo(3) })], NOW)).toEqual([])
  })

  it('flags any phone that evicted messages, worst first', () => {
    const out = watchFindings([
      device({ device_id: 'a', sms_queue_pending: 1, sms_queue_oldest_at: hoursAgo(50) }),
      device({ device_id: 'b', sms_evicted_count: 3 }),
    ], NOW)
    expect(out.map((f) => `${f.deviceId}:${f.kind}`)).toEqual(['b:evicted', 'a:stuck'])
  })

  it('flags a phone that received SMS before and has shown no sign of life for a week', () => {
    expect(watchFindings([device({ last_seen_at: hoursAgo(24 * 8), last_sms_at: hoursAgo(24 * 9) })], NOW).map((f) => f.kind)).toEqual(['silent'])
    expect(watchFindings([device({ last_seen_at: hoursAgo(24 * 8), last_sms_at: null })], NOW)).toEqual([])
    expect(watchFindings([device({ last_seen_at: hoursAgo(24 * 8), last_sms_at: hoursAgo(24 * 9), collects_sms: false })], NOW)).toEqual([])
  })

  it('BUD-129: a phone that still delivers SMS is never called silent, however long since the app was opened', () => {
    expect(watchFindings([device({ last_seen_at: hoursAgo(24 * 8), last_sms_at: hoursAgo(2) })], NOW)).toEqual([])
  })

  it('BUD-129: says why a queue is waiting', () => {
    const reason = (o: Partial<WatchDevice>) => watchFindings([device({ sms_queue_pending: 1, sms_queue_oldest_at: hoursAgo(30), sms_queue_reported_at: hoursAgo(30), last_sms_at: hoursAgo(40), ...o })], NOW)[0]?.reason
    expect(reason({ sms_last_result: 'http_401' })).toBe('sign_in')
    expect(reason({ sms_last_result: 'detected drain:claim_in_progress' })).toBe('in_progress')
    expect(reason({ sms_last_result: 'queued drain:network' })).toBe('network')
    expect(reason({ sms_last_result: 'drain:http_422' })).toBe('refused')
    expect(reason({ sms_last_result: 'delivered' })).toBe('unknown')
    expect(reason({ sms_last_result: 'http_401', last_seen_at: hoursAgo(24 * 4) })).toBe('inactive')
  })

  it('BUD-129: marks a queue report the phone has overtaken by delivering SMS since', () => {
    const [f] = watchFindings([device({ sms_queue_pending: 1, sms_queue_oldest_at: hoursAgo(24 * 14), sms_queue_reported_at: hoursAgo(24 * 14), last_sms_at: hoursAgo(3), sms_last_result: 'http_401' })], NOW)
    expect(f.kind).toBe('stuck')
    expect(f.reason).toBe('stale_report')
    expect(f.reportStale).toBe(true)
    expect(f.reportedAt).toBe(hoursAgo(24 * 14))
  })

  it('BUD-129: a queue holding only another account\'s or no account\'s SMS says so, with the split', () => {
    const stuck = (o: Partial<WatchDevice>) => watchFindings([device({ sms_queue_pending: 4, sms_queue_oldest_at: hoursAgo(24 * 20), sms_queue_reported_at: hoursAgo(2), last_sms_at: hoursAgo(3), sms_last_result: 'delivered', ...o })], NOW)[0]
    const f = stuck({ sms_queue_own_count: 0, sms_queue_other_count: 1, sms_queue_unowned_count: 3 })
    expect(f.reason).toBe('other_account')
    expect(f.split).toEqual({ own: 0, other: 1, unowned: 3 })
    // One sendable SMS among them: a real backlog, judged by the usual reasons.
    expect(stuck({ sms_queue_own_count: 1, sms_queue_other_count: 0, sms_queue_unowned_count: 3 }).reason).toBe('unknown')
    // Older builds send no split: no guess.
    expect(stuck({}).split).toBeNull()
    expect(stuck({ sms_queue_own_count: 0, sms_queue_other_count: null, sms_queue_unowned_count: 3 }).split).toBeNull()
  })

  it('BUD-128: carries the iPhone background run result', () => {
    const [f] = watchFindings([device({ sms_queue_pending: 1, sms_queue_oldest_at: hoursAgo(30), sms_queue_reported_at: hoursAgo(2), last_sms_at: hoursAgo(40), sms_bg_result: 'bg_upload_network', sms_bg_at: hoursAgo(2) })], NOW)
    expect(f.bgResult).toBe('bg_upload_network')
    expect(f.bgAt).toBe(hoursAgo(2))
  })

  it('reports nothing for a healthy phone', () => {
    expect(watchFindings([device({})], NOW)).toEqual([])
  })
})

describe('canaryState', () => {
  const result = (o: { hoursOld: number; ok: boolean }) => ({ at: hoursAgo(o.hoursOld), ok: o.ok, checks: [] })
  it('separates healthy, failing, stale and never-run', () => {
    expect(canaryState(result({ hoursOld: 2, ok: true }), NOW)).toBe('ok')
    expect(canaryState(result({ hoursOld: 2, ok: false }), NOW)).toBe('failing')
    expect(canaryState(result({ hoursOld: 40, ok: true }), NOW)).toBe('stale')
    expect(canaryState(null, NOW)).toBe('unknown')
  })
})
