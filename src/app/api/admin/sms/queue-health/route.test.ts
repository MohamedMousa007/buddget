/**
 * BUD-129 / BUD-128: the admin SMS queue. Reads the owner split and the background run from user_devices (migration 0409)
 * and hands them to the panel; only staff with sms.view get it, and emails are masked for staff who may not see them.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest'

const s = vi.hoisted(() => ({
  guard: null as unknown,
  devices: { data: [] as unknown[] | null, error: null as unknown },
  canary: { data: null as unknown, error: null },
  profiles: [] as Array<{ id: string; email: string | null }>,
  calls: [] as Array<[string, string, unknown[]]>,
}))

vi.mock('@/lib/server/admin/guard', async () => {
  const actual = await vi.importActual<typeof import('@/lib/server/admin/guard')>('@/lib/server/admin/guard')
  return { ...actual, guardAdmin: async () => s.guard }
})

import { GET } from './route'

const from = (table: string) => {
  const c: Record<string, unknown> = {}
  for (const m of ['select', 'is', 'or', 'limit', 'eq', 'in']) c[m] = (...a: unknown[]) => { s.calls.push([table, m, a]); return c }
  c.maybeSingle = async () => s.canary
  c.then = (res: (v: unknown) => unknown) =>
    Promise.resolve(table === 'user_devices' ? s.devices : table === 'profiles' ? { data: s.profiles, error: null } : { data: null, error: null }).then(res)
  return c
}
const ctx = (canSeePii: boolean) => ({ ok: true, ctx: { canSeePii, permissions: new Set(['sms.view']), service: { from } } })
const NOW = Date.now()
const ago = (h: number) => new Date(NOW - h * 3600_000).toISOString()
const row = (o: Record<string, unknown> = {}) => ({
  user_id: 'u1', device_id: 'd1', platform: 'ios', name: 'Phone', collects_sms: true, last_seen_at: ago(1), last_sms_at: ago(40),
  sms_queue_pending: 4, sms_queue_oldest_at: ago(30), sms_last_result: 'delivered', sms_evicted_count: 0, sms_queue_reported_at: ago(2),
  sms_queue_own_count: 0, sms_queue_other_count: 1, sms_queue_unowned_count: 3, sms_bg_result: 'bg_upload_network', sms_bg_at: ago(2), ...o,
})
const get = async () => { const res = await GET(new Request('http://x/api/admin/sms/queue-health')); return { status: res.status, body: await res.json() } }

beforeEach(() => {
  s.guard = ctx(true)
  s.devices = { data: [], error: null }
  s.canary = { data: null, error: null }
  s.profiles = []
  s.calls = []
})

describe('GET /api/admin/sms/queue-health', () => {
  it('passes a guard refusal through and reads nothing', async () => {
    s.guard = { ok: false, res: Response.json({ error: 'Your role does not allow this.' }, { status: 403 }) }
    expect((await get()).status).toBe(403)
    expect(s.calls).toEqual([])
  })

  it('reads the owner split and the background run, only from phones that are not removed', async () => {
    await get()
    const select = s.calls.find(([t, m]) => t === 'user_devices' && m === 'select')![2][0] as string
    for (const col of ['sms_queue_own_count', 'sms_queue_other_count', 'sms_queue_unowned_count', 'sms_bg_result', 'sms_bg_at', 'sms_queue_reported_at']) expect(select).toContain(col)
    expect(s.calls).toContainEqual(['user_devices', 'is', ['revoked_at', null]])
  })

  it('returns each finding with its reason, split and background run, and the email', async () => {
    s.devices = { data: [row()], error: null }
    s.profiles = [{ id: 'u1', email: 'qa-e2e-owner@example.test' }]
    const { status, body } = await get()
    expect(status).toBe(200)
    expect(body.findings).toEqual([expect.objectContaining({ kind: 'stuck', reason: 'other_account', split: { own: 0, other: 1, unowned: 3 }, bgResult: 'bg_upload_network', bgAt: ago(2), email: 'qa-e2e-owner@example.test' })])
  })

  it('masks the email for staff who may not see personal data', async () => {
    s.guard = ctx(false)
    s.devices = { data: [row()], error: null }
    s.profiles = [{ id: 'u1', email: 'qa-e2e-owner@example.test' }]
    const { body } = await get()
    expect(body.findings[0].email).not.toBe('qa-e2e-owner@example.test')
    expect(body.findings[0].email).not.toContain('qa-e2e-owner')
  })

  it('answers 500 when the devices cannot be read', async () => {
    s.devices = { data: null, error: { message: 'boom' } }
    expect((await get()).status).toBe(500)
  })

  it('looks up no profiles when nothing is wrong, and says the canary never ran', async () => {
    s.devices = { data: [row({ sms_queue_pending: 0, sms_queue_oldest_at: null, last_sms_at: ago(3) })], error: null }
    const { body } = await get()
    expect(body.findings).toEqual([])
    expect(s.calls.some(([t]) => t === 'profiles')).toBe(false)
    expect(body.canary).toEqual({ state: 'unknown', at: null, checks: [] })
  })

  it('caps the list at 100 findings and looks up each account once', async () => {
    s.devices = { data: Array.from({ length: 150 }, (_, i) => row({ device_id: `d${i}`, user_id: `u${i % 3}` })), error: null }
    const { body } = await get()
    expect(body.findings).toHaveLength(100)
    const ids = s.calls.find(([t, m]) => t === 'profiles' && m === 'in')![2][1] as string[]
    expect([...ids].sort()).toEqual(['u0', 'u1', 'u2'])
  })
})
