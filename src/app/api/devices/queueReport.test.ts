import { beforeEach, describe, expect, it, vi } from 'vitest'

type Row = Record<string, unknown>
const db = vi.hoisted(() => ({ rows: [] as Record<string, unknown>[], failUpdate: false }))

/** user_devices stub that refuses a non-date in a timestamptz column the way Postgres does (22007), so a bad value fails the whole update. */
function table() {
  let op: 'select' | 'update' = 'select'
  let patch: Row = {}
  const filters: ((r: Row) => boolean)[] = []
  const run = () => {
    const hit = db.rows.filter((r) => filters.every((f) => f(r)))
    if (op === 'update') {
      if (db.failUpdate) return { data: null, error: { code: '57014', message: 'canceling statement due to statement timeout' } }
      const at = patch.sms_queue_oldest_at
      if (typeof at === 'string' && !Number.isFinite(Date.parse(at))) return { data: null, error: { code: '22007', message: `invalid input syntax for type timestamp with time zone: "${at}"` } }
      hit.forEach((r) => Object.assign(r, patch))
    }
    return { data: hit, error: null }
  }
  const q: Record<string, unknown> = {
    select: () => q,
    update: (p: Row) => { op = 'update'; patch = p; return q },
    eq: (k: string, v: unknown) => { filters.push((r) => r[k] === v); return q },
    is: (k: string, v: unknown) => { filters.push((r) => (r[k] ?? null) === v); return q },
    single: () => { const r = run(); return Promise.resolve({ data: (r.data as Row[] | null)?.[0] ?? null, error: r.error }) },
    then: (res: (v: unknown) => unknown) => Promise.resolve(run()).then(res),
  }
  return q
}

vi.mock('server-only', () => ({}))
vi.mock('@/lib/supabase/service', () => ({ createServiceRoleClient: () => ({ from: table, rpc: () => Promise.resolve({ data: null, error: null }) }) }))
vi.mock('@/lib/supabase/resolveRouteUser', () => ({ resolveRouteIdentity: async () => ({ id: 'u1', email: null, amr: [], sessionId: null }) }))
vi.mock('@/lib/server/clientGate', () => ({ gateOutdatedClient: async () => null }))
vi.mock('@/lib/server/emitNotification', () => ({ emitNotification: async () => undefined }))
vi.mock('@/lib/server/userDictionary', () => ({ getUserDictionary: async () => ({}) }))

import { PATCH } from '@/app/api/devices/route'

const PHONE = 'bbbbbbbb-0000-4000-8000-000000000002'
const patchReq = (body: unknown, headers: Record<string, string> = {}) =>
  new Request('http://x/api/devices', { method: 'PATCH', headers: { 'content-type': 'application/json', 'x-buddget-device-id': PHONE, ...headers }, body: JSON.stringify(body) })
const phone = () => db.rows.find((r) => r.device_id === PHONE)!

describe('BUD-129: the iPhone queue report is saved when the queue is empty', () => {
  beforeEach(() => {
    db.rows = [{
      user_id: 'u1', device_id: PHONE, platform: 'ios', revoked_at: null, is_main: true, install_key: null,
      sms_queue_pending: 1, sms_queue_oldest_at: '2026-11-26T14:41:08Z', sms_last_result: 'http_401', sms_queue_reported_at: '2026-11-26T14:41:15Z', app_version: null,
    }]
  })

  it('an empty oldest time from iOS (builds up to 162) is stored as null and the report lands', async () => {
    const res = await PATCH(patchReq({ platform: 'ios', smsQueue: { pending: 0, oldestAt: '', lastResult: '', evicted: 0 } }))
    expect(res?.status).toBe(200)
    expect(phone().sms_queue_pending).toBe(0)
    expect(phone().sms_queue_oldest_at).toBeNull()
    expect(phone().sms_last_result).toBeNull()
    expect(phone().sms_queue_reported_at).not.toBe('2026-11-26T14:41:15Z')
  })

  it('a real oldest time is kept', async () => {
    await PATCH(patchReq({ platform: 'ios', smsQueue: { pending: 2, oldestAt: '2026-12-11T09:00:00Z', lastResult: 'queued', evicted: 0 } }))
    expect(phone().sms_queue_oldest_at).toBe('2026-12-11T09:00:00Z')
  })

  it('a refused update is an error, not a 200 the phone would count as saved', async () => {
    const { upsertSelf } = await import('@/lib/server/devices/registry')
    const { createServiceRoleClient } = await import('@/lib/supabase/service')
    await expect(upsertSelf(createServiceRoleClient(), 'u1', PHONE, { platform: 'ios', smsQueue: { pending: 0, oldestAt: 'not a date', lastResult: null } })).rejects.toThrow('device update failed')
  })

  it('stores the app version from the x-app-version header, and never blanks a known one', async () => {
    await PATCH(patchReq({ platform: 'ios' }, { 'x-app-version': '1.0.0' }))
    expect(phone().app_version).toBe('1.0.0')
    await PATCH(patchReq({ platform: 'ios' }))
    expect(phone().app_version).toBe('1.0.0')
  })
})

describe('BUD-129 / BUD-128: owner split, background result and bad input', () => {
  const ROW = {
    user_id: 'u1', device_id: PHONE, platform: 'ios', revoked_at: null, is_main: true, install_key: null, app_version: '1.0.0',
    sms_queue_pending: 3, sms_queue_oldest_at: '2026-12-10T08:00:00Z', sms_last_result: 'queued', sms_queue_reported_at: '2026-12-10T08:00:05Z',
    sms_queue_own_count: 1, sms_queue_other_count: 2, sms_queue_unowned_count: 0, sms_bg_result: 'bg_delivered', sms_bg_at: '2026-12-10T07:00:00Z',
  }
  const queue = (o: Record<string, unknown>) => ({ platform: 'ios', smsQueue: { pending: 3, oldestAt: '2026-12-11T09:00:00Z', lastResult: 'queued', evicted: 0, ...o } })
  beforeEach(() => {
    db.failUpdate = false
    db.rows = [{ ...ROW }]
    vi.spyOn(console, 'error').mockImplementation(() => {})
  })

  it('stores the three owner counts and the background run when the phone sends them', async () => {
    const res = await PATCH(patchReq(queue({ own: 0, other: 1, unowned: 2, bgResult: 'bg_upload_network', bgAt: '2026-12-11T09:30:00Z' })))
    expect(res?.status).toBe(200)
    expect(phone()).toMatchObject({ sms_queue_own_count: 0, sms_queue_other_count: 1, sms_queue_unowned_count: 2, sms_bg_result: 'bg_upload_network', sms_bg_at: '2026-12-11T09:30:00Z' })
  })

  it('an older build (no split, no background result) never blanks what a newer one reported', async () => {
    await PATCH(patchReq(queue({})))
    expect(phone()).toMatchObject({ sms_queue_pending: 3, sms_queue_own_count: 1, sms_queue_other_count: 2, sms_queue_unowned_count: 0, sms_bg_result: 'bg_delivered', sms_bg_at: '2026-12-10T07:00:00Z' })
  })

  it('half a split is not written, and an empty background result writes nothing', async () => {
    await PATCH(patchReq(queue({ own: 5, unowned: 1, bgResult: '', bgAt: '2026-12-11T09:30:00Z' })))
    expect(phone()).toMatchObject({ sms_queue_own_count: 1, sms_queue_other_count: 2, sms_queue_unowned_count: 0, sms_bg_result: 'bg_delivered', sms_bg_at: '2026-12-10T07:00:00Z' })
  })

  it('a background time that is not a date is stored as null with its result, never refused', async () => {
    const res = await PATCH(patchReq(queue({ bgResult: 'bg_delivered', bgAt: 'yesterday' })))
    expect(res?.status).toBe(200)
    expect(phone()).toMatchObject({ sms_bg_result: 'bg_delivered', sms_bg_at: null })
  })

  it.each([
    ['a negative count', { pending: -1 }],
    ['a fractional count', { pending: 1.5 }],
    ['an owner count past the cap', { own: 100_001, other: 0, unowned: 0 }],
    ['a negative owner count', { own: 0, other: -1, unowned: 0 }],
    ['a last result past 60 characters', { lastResult: 'x'.repeat(61) }],
    ['a background result past 60 characters', { bgResult: 'x'.repeat(61) }],
    ['an oldest time past 40 characters', { oldestAt: '2026-12-11T09:00:00.000000000000000000000Z' }],
  ])('refuses %s with 400 and changes nothing', async (_name, o) => {
    const res = await PATCH(patchReq(queue(o)))
    expect(res?.status).toBe(400)
    expect(phone()).toEqual(ROW)
  })

  it('a refused database write fails the request instead of answering 200', async () => {
    db.failUpdate = true
    await expect(PATCH(patchReq(queue({ own: 3, other: 0, unowned: 0 })))).rejects.toThrow('device update failed')
  })

  it('ignores an x-app-version header that is not a version, and prefers the version in the body', async () => {
    for (const bad of ['1.0 beta', '<script>', 'v'.repeat(51)]) {
      await PATCH(patchReq({ platform: 'ios' }, { 'x-app-version': bad }))
      expect(phone().app_version).toBe('1.0.0')
    }
    await PATCH(patchReq({ platform: 'ios', appVersion: '2.0.0' }, { 'x-app-version': '1.9.0' }))
    expect(phone().app_version).toBe('2.0.0')
  })

  it('refuses a request with no device id or a malformed one', async () => {
    const noId = new Request('http://x/api/devices', { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify(queue({})) })
    expect((await PATCH(noId))?.status).toBe(400)
    expect((await PATCH(patchReq(queue({}), { 'x-buddget-device-id': 'not a device id!' })))?.status).toBe(400)
    expect(phone()).toEqual(ROW)
  })
})
