import { describe, expect, it } from 'vitest'
import { INACTIVE_AFTER_MS, SILENT_AFTER_MS, STUCK_AFTER_MS, canaryState, stuckReason, watchFindings, type WatchDevice } from './queueWatch'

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

describe('stuckReason and watchFindings edges (BUD-129, BUD-128)', () => {
  const waiting = (o: Partial<WatchDevice> = {}) => device({ sms_queue_pending: 2, sms_queue_oldest_at: hoursAgo(30), sms_queue_reported_at: hoursAgo(2), last_sms_at: hoursAgo(40), ...o })
  const split = (own: number, other: number, unowned: number) => ({ sms_queue_own_count: own, sms_queue_other_count: other, sms_queue_unowned_count: unowned })

  it('an out-of-date report wins over every other reason, then another account, then an unopened app', () => {
    expect(stuckReason(waiting({ ...split(0, 2, 0), last_sms_at: hoursAgo(1), sms_last_result: 'http_401' }), NOW)).toBe('stale_report')
    expect(stuckReason(waiting({ ...split(0, 2, 0), last_seen_at: hoursAgo(24 * 10), sms_last_result: 'http_401' }), NOW)).toBe('other_account')
    expect(stuckReason(waiting({ last_seen_at: hoursAgo(24 * 10), sms_last_result: 'http_401' }), NOW)).toBe('inactive')
  })

  it('a split of all zeros (counts out of step with pending) is not read as another account', () => {
    expect(stuckReason(waiting({ ...split(0, 0, 0), sms_last_result: 'http_401' }), NOW)).toBe('sign_in')
  })

  it('reads each result family the phone records', () => {
    const r = (sms_last_result: string | null) => stuckReason(waiting({ sms_last_result }), NOW)
    expect(r('http_403')).toBe('sign_in')
    expect(r('no_token')).toBe('sign_in')
    expect(r('queued_http_401')).toBe('sign_in')
    expect(r('queued')).toBe('network') // the Shortcut got no answer at all
    expect(r('delivered drain:network')).toBe('network')
    expect(r('http_429')).toBe('refused')
    expect(r('http_500')).toBe('unknown')
    expect(r(null)).toBe('unknown')
  })

  // BUG (BUD-129): the Shortcut records "queued_http_<status>" when the server answered with an error, and the app adds
  // " drain:<outcome>" after a capture result. /network|queued/ is tested before /http_4\d\d/, so a message the server
  // refused (422) is shown to staff as a network problem. Expected 'refused'; got 'network'.
  it.fails('a message the server refused is "refused", even when the capture result says it was queued', () => {
    expect(stuckReason(waiting({ sms_last_result: 'queued_http_422' }), NOW)).toBe('refused')
    expect(stuckReason(waiting({ sms_last_result: 'queued drain:http_422' }), NOW)).toBe('refused')
  })

  it('a queue counts as stuck only once its oldest SMS is more than a day old', () => {
    const at = (ms: number) => watchFindings([waiting({ sms_queue_oldest_at: new Date(NOW - ms).toISOString() })], NOW).map((f) => f.kind)
    expect(at(STUCK_AFTER_MS)).toEqual([])
    expect(at(STUCK_AFTER_MS + 1000)).toEqual(['stuck'])
  })

  it('a queue with no oldest time is never called stuck, but evictions still show', () => {
    expect(watchFindings([waiting({ sms_queue_oldest_at: null })], NOW)).toEqual([])
    expect(watchFindings([waiting({ sms_queue_oldest_at: null, sms_evicted_count: 2 })], NOW).map((f) => f.kind)).toEqual(['evicted'])
  })

  it('an app opened exactly 3 days ago is not yet inactive', () => {
    expect(stuckReason(waiting({ last_seen_at: new Date(NOW - INACTIVE_AFTER_MS).toISOString(), sms_last_result: 'http_401' }), NOW)).toBe('sign_in')
    expect(stuckReason(waiting({ last_seen_at: new Date(NOW - INACTIVE_AFTER_MS - 1000).toISOString(), sms_last_result: 'http_401' }), NOW)).toBe('inactive')
  })

  it('silent is measured from the latest sign of life, app open or SMS, and needs an SMS ever received', () => {
    const quiet = (o: Partial<WatchDevice>) => watchFindings([device(o)], NOW).filter((f) => f.kind === 'silent')
    expect(quiet({ last_seen_at: hoursAgo(24 * 30), last_sms_at: null })).toEqual([])
    const [f] = quiet({ last_seen_at: hoursAgo(24 * 9), last_sms_at: hoursAgo(24 * 8) })
    expect(f!.since).toBe(hoursAgo(24 * 8))
    expect(quiet({ last_seen_at: hoursAgo(24 * 30), last_sms_at: new Date(NOW - SILENT_AFTER_MS).toISOString() })).toEqual([])
  })

  it('a report with no time is never called out of date', () => {
    const [f] = watchFindings([waiting({ sms_queue_reported_at: null, last_sms_at: hoursAgo(1) })], NOW)
    expect(f!.reportStale).toBe(false)
    expect(f!.reportedAt).toBeNull()
  })

  it('lists out-of-date reports after real stuck queues, oldest real one first', () => {
    const out = watchFindings([
      waiting({ device_id: 'stale-oldest', sms_queue_oldest_at: hoursAgo(24 * 30), last_sms_at: hoursAgo(1) }),
      waiting({ device_id: 'newer', sms_queue_oldest_at: hoursAgo(26) }),
      waiting({ device_id: 'older', sms_queue_oldest_at: hoursAgo(48) }),
    ], NOW)
    expect(out.map((f) => f.deviceId)).toEqual(['older', 'newer', 'stale-oldest'])
  })

  it('keeps one finding per kind for a phone that is evicting, stuck and silent at once', () => {
    const out = watchFindings([waiting({ sms_evicted_count: 4, last_seen_at: hoursAgo(24 * 9), last_sms_at: hoursAgo(24 * 8), sms_queue_reported_at: hoursAgo(24 * 8) })], NOW)
    expect(out.map((f) => f.kind)).toEqual(['evicted', 'stuck', 'silent'])
    expect(out.map((f) => f.reason)).toEqual([null, 'inactive', null])
  })
})
