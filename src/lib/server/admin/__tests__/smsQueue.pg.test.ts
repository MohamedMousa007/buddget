import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { adminPool, closePools, createPgServiceClient, pgEnabled } from './harness/pgSupabase'
import { makeUser, resetWorld, type TestUser } from './harness/world'

/**
 * Migration 0409 (BUD-129, BUD-128) on real Postgres: the phone's queue report (owner split, background run) lands in
 * user_devices through the real PATCH /api/devices route, a value Postgres would refuse never reaches it, another
 * account's phone is never touched, and the admin queue reads the new columns.
 */
const identity = vi.hoisted(() => ({ id: '' }))
const guard = vi.hoisted(() => ({ ctx: null as unknown }))
vi.mock('server-only', () => ({}))
vi.mock('@/lib/supabase/service', async () => (await import('./harness/mocks')).serviceMock())
vi.mock('@/lib/supabase/resolveRouteUser', () => ({ resolveRouteIdentity: async () => (identity.id ? { id: identity.id, email: null, amr: [], sessionId: null } : null) }))
vi.mock('@/lib/server/clientGate', () => ({ gateOutdatedClient: async () => null }))
vi.mock('@/lib/server/emitNotification', () => ({ emitNotification: async () => undefined }))
vi.mock('@/lib/server/userDictionary', () => ({ getUserDictionary: async () => ({}) }))
vi.mock('@/lib/server/admin/guard', async (orig) => ({ ...(await orig<typeof import('@/lib/server/admin/guard')>()), guardAdmin: async () => guard.ctx }))

import { PATCH } from '@/app/api/devices/route'
import { GET as queueHealth } from '@/app/api/admin/sms/queue-health/route'
import { upsertSelf } from '@/lib/server/devices/registry'

const PHONE = 'cccccccc-0000-4000-8000-000000000003'
const OLD = '2026-11-26T14:41:08.000Z'

describe.skipIf(!pgEnabled)('SMS queue report (migration 0409, real Postgres)', () => {
  let ann: TestUser
  let ben: TestUser

  const patch = (who: TestUser, body: unknown, device = PHONE) => {
    identity.id = who.id
    return PATCH(new Request('http://x/api/devices', { method: 'PATCH', headers: { 'content-type': 'application/json', 'x-buddget-device-id': device }, body: JSON.stringify(body) }))
  }
  const device = async (who: TestUser, id = PHONE) =>
    (await adminPool().query('select * from public.user_devices where user_id = $1 and device_id = $2', [who.id, id])).rows[0] as Record<string, unknown> | undefined
  const queue = (o: Record<string, unknown>) => ({ platform: 'ios', smsQueue: { pending: 3, oldestAt: '2026-12-11T09:00:00Z', lastResult: 'queued', evicted: 0, ...o } })

  beforeAll(async () => {
    await resetWorld()
    ann = await makeUser('qa-e2e-queue-ann@example.test')
    ben = await makeUser('qa-e2e-queue-ben@example.test')
  })
  afterAll(async () => {
    await adminPool().query('delete from auth.users where id = any($1)', [[ann.id, ben.id]])
    await closePools()
  })
  beforeEach(async () => {
    await adminPool().query('delete from public.user_devices where user_id = any($1)', [[ann.id, ben.id]])
    await adminPool().query(
      `insert into public.user_devices (user_id, device_id, platform, is_main, sms_queue_pending, sms_queue_oldest_at, sms_last_result, sms_queue_reported_at)
       values ($1, $2, 'ios', true, 1, $3, 'http_401', $3)`, [ann.id, PHONE, OLD])
  })

  it('migration 0409 adds five nullable columns of the right types, and re-running it is harmless', async () => {
    const cols = await adminPool().query(
      `select column_name, data_type, is_nullable, column_default from information_schema.columns
        where table_schema = 'public' and table_name = 'user_devices' and column_name like any (array['sms_queue_%_count', 'sms_bg_%']) order by column_name`)
    expect(cols.rows).toEqual([
      { column_name: 'sms_bg_at', data_type: 'timestamp with time zone', is_nullable: 'YES', column_default: null },
      { column_name: 'sms_bg_result', data_type: 'text', is_nullable: 'YES', column_default: null },
      { column_name: 'sms_queue_other_count', data_type: 'integer', is_nullable: 'YES', column_default: null },
      { column_name: 'sms_queue_own_count', data_type: 'integer', is_nullable: 'YES', column_default: null },
      { column_name: 'sms_queue_unowned_count', data_type: 'integer', is_nullable: 'YES', column_default: null },
    ])
    await adminPool().query("update public.user_devices set sms_queue_own_count = 2 where user_id = $1", [ann.id])
    await adminPool().query(readFileSync(join(process.cwd(), 'supabase/migrations/0409_sms_queue_split_and_bg_result.sql'), 'utf8'))
    expect((await device(ann))!.sms_queue_own_count).toBe(2)
  })

  it('an empty oldest time from an iPhone is stored as null and the report lands', async () => {
    const res = await patch(ann, queue({ pending: 0, oldestAt: '', lastResult: '' }))
    expect(res?.status).toBe(200)
    const row = (await device(ann))!
    expect(row).toMatchObject({ sms_queue_pending: 0, sms_queue_oldest_at: null, sms_last_result: null })
    expect(row.sms_queue_reported_at).not.toBe(OLD)
  })

  it('stores the owner split and the background run in the new columns', async () => {
    expect((await patch(ann, queue({ own: 0, other: 1, unowned: 2, bgResult: 'bg_upload_network', bgAt: '2026-12-11T09:30:00Z' })))?.status).toBe(200)
    expect(await device(ann)).toMatchObject({
      sms_queue_pending: 3, sms_queue_own_count: 0, sms_queue_other_count: 1, sms_queue_unowned_count: 2,
      sms_bg_result: 'bg_upload_network', sms_bg_at: '2026-12-11T09:30:00.000Z',
    })
  })

  it('a report from an older build leaves the split and background run in place', async () => {
    await patch(ann, queue({ own: 1, other: 1, unowned: 1, bgResult: 'bg_delivered', bgAt: '2026-12-11T09:30:00Z' }))
    await patch(ann, queue({ pending: 5 }))
    expect(await device(ann)).toMatchObject({ sms_queue_pending: 5, sms_queue_own_count: 1, sms_queue_other_count: 1, sms_queue_unowned_count: 1, sms_bg_result: 'bg_delivered' })
  })

  it('a date Postgres refuses fails the write loudly and changes nothing', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    await expect(upsertSelf(createPgServiceClient() as never, ann.id, PHONE, { platform: 'ios', smsQueue: { pending: 0, oldestAt: 'not a date', lastResult: null } })).rejects.toThrow('device update failed')
    expect(await device(ann)).toMatchObject({ sms_queue_pending: 1, sms_last_result: 'http_401', sms_queue_reported_at: OLD })
  })

  it('a report sent by another account under the same device id never touches the first account’s phone', async () => {
    const before = await device(ann)
    expect((await patch(ben, queue({ pending: 9, own: 9, other: 0, unowned: 0 })))?.status).toBe(200)
    expect(await device(ann)).toEqual(before)
    expect(await device(ben)).toMatchObject({ user_id: ben.id, device_id: PHONE })
  })

  // BUG (BUD-129): when the queue report is the first request that registers this phone for the account (a reinstall or
  // another account signing in, with the report racing the un-awaited heartbeat in AppShell), upsertSelf takes its insert
  // branch, which builds the row without smsQueueColumns. The route still answers 200, so the phone counts the report as
  // saved and does not resend it while the numbers stay the same. Expected the counts stored; got the column defaults.
  it.fails('the first queue report from a phone new to this account is saved, not dropped behind a 200', async () => {
    expect((await patch(ben, queue({ pending: 9, own: 9, other: 0, unowned: 0 })))?.status).toBe(200)
    expect(await device(ben)).toMatchObject({ sms_queue_pending: 9, sms_queue_own_count: 9 })
  })

  it('a signed-out request is refused and writes nothing', async () => {
    identity.id = ''
    const res = await PATCH(new Request('http://x/api/devices', { method: 'PATCH', headers: { 'content-type': 'application/json', 'x-buddget-device-id': PHONE }, body: JSON.stringify(queue({ pending: 7 })) }))
    expect(res?.status).toBe(401)
    expect((await device(ann))!.sms_queue_pending).toBe(1)
  })

  it('the admin queue reads the new columns from the real table and explains the waiting SMS', async () => {
    await adminPool().query(
      `update public.user_devices set sms_queue_pending = 4, sms_queue_oldest_at = now() - interval '30 hours', sms_queue_reported_at = now() - interval '2 hours',
         last_sms_at = now() - interval '40 hours', last_seen_at = now() - interval '1 hour', sms_last_result = 'delivered', collects_sms = true,
         sms_queue_own_count = 0, sms_queue_other_count = 1, sms_queue_unowned_count = 3, sms_bg_result = 'bg_upload_network', sms_bg_at = now() - interval '2 hours'
       where user_id = $1`, [ann.id])
    guard.ctx = { ok: true, ctx: { canSeePii: false, permissions: new Set(['sms.view']), service: createPgServiceClient() } }
    const res = await queueHealth(new Request('http://x/api/admin/sms/queue-health'))
    expect(res.status).toBe(200)
    const body = await res.json()
    const mine = body.findings.filter((f: { userId: string }) => f.userId === ann.id)
    expect(mine).toEqual([expect.objectContaining({ kind: 'stuck', reason: 'other_account', split: { own: 0, other: 1, unowned: 3 }, bgResult: 'bg_upload_network' })])
    expect(mine[0].email).not.toContain('qa-e2e-queue-ann')
  })
})
