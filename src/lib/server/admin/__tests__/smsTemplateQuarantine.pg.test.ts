import { randomUUID } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { adminPool, closePools, createPgServiceClient, pgEnabled } from './harness/pgSupabase'
import { makeUser, resetWorld } from './harness/world'

/**
 * Migration 0410 and BUD-133 on real Postgres. A row entering quarantine always gets a date, without overwriting one a
 * caller set; the backfill dates the rows quarantined by hand; the rollback and a re-run are safe. A hand retire or
 * release through the admin route leaves exactly the row record_sms_template_shadow leaves for the same verdict.
 */
const guard = vi.hoisted(() => ({ ctx: null as unknown }))
const audit = vi.hoisted(() => vi.fn(async () => true))
vi.mock('server-only', () => ({}))
vi.mock('@/lib/supabase/service', async () => (await import('./harness/mocks')).serviceMock())
vi.mock('@/lib/server/admin/guard', async (orig) => ({ ...(await orig<typeof import('@/lib/server/admin/guard')>()), guardAdmin: async () => guard.ctx }))
vi.mock('@/lib/server/admin/stepUp', () => ({ STEP_UP_ERROR: 'step-up', stepUp: async () => true }))
vi.mock('@/lib/sms/curatedDbCache', () => ({ invalidateCuratedDbCache: () => {} }))

import { POST } from '@/app/api/admin/sms/templates/route'

const MIGRATION = join(process.cwd(), 'supabase/migrations/0410_sms_template_quarantine_date.sql')
const ROLLBACK = join(process.cwd(), 'supabase/migrations/rollback/0410_rollback.sql')
const db = () => adminPool()

type Tpl = Record<string, unknown>
async function insert(o: Tpl = {}): Promise<string> {
  const row: Tpl = { sender: 'QA-BANK', regex_pattern: `qa-${randomUUID()}`, template_sample: 'Purchase of EGP {amount}', mapping_rules: '{}', ...o }
  const keys = Object.keys(row)
  const res = await db().query(`insert into public.sms_tracking_templates_ai (${keys.join(', ')}) values (${keys.map((_, i) => `$${i + 1}`).join(', ')}) returning id`, keys.map((k) => row[k]))
  return res.rows[0].id
}
const read = async (id: string) => (await db().query('select * from public.sms_tracking_templates_ai where id = $1', [id])).rows[0] as Tpl
const recent = (iso: unknown) => Math.abs(Date.now() - Date.parse(String(iso))) < 60_000

describe.skipIf(!pgEnabled)('SMS template quarantine (migration 0410, BUD-133, real Postgres)', () => {
  beforeAll(async () => { await resetWorld() })
  afterAll(async () => {
    // Leave the database with the migration applied, whatever happened above.
    await db().query(readFileSync(MIGRATION, 'utf8'))
    await db().query('delete from public.sms_tracking_templates_ai where sender = $1', ['QA-BANK'])
    await closePools()
  })
  beforeEach(async () => {
    await db().query('delete from public.sms_tracking_templates_ai where sender = $1', ['QA-BANK'])
    guard.ctx = { ok: true, ctx: { permissions: new Set(['sms.view', 'sms.manage']), user: { id: 'u1' }, audit, service: createPgServiceClient() } }
    audit.mockClear()
  })

  describe('the stamp trigger', () => {
    it('dates a row inserted as quarantined with no date, and keeps a date the caller set', async () => {
      expect(recent((await read(await insert({ status: 'quarantined' }))).quarantined_at)).toBe(true)
      expect((await read(await insert({ status: 'quarantined', quarantined_at: '2026-08-05T14:58:05Z' }))).quarantined_at).toBe('2026-08-05T14:58:05.000Z')
      expect((await read(await insert({ status: 'active' }))).quarantined_at).toBeNull()
    })

    it('dates a hand-written UPDATE that moves a row into quarantine by its status alone', async () => {
      const id = await insert()
      await db().query("update public.sms_tracking_templates_ai set status = 'quarantined' where id = $1", [id])
      expect(recent((await read(id)).quarantined_at)).toBe(true)
    })

    it('never re-dates a row that was already quarantined, even when an update names its status', async () => {
      const id = await insert({ status: 'quarantined', quarantined_at: '2026-08-05T14:58:05Z' })
      await db().query("update public.sms_tracking_templates_ai set status = 'quarantined', quarantined_at = null where id = $1", [id])
      expect((await read(id)).quarantined_at).toBeNull()
      await db().query('update public.sms_tracking_templates_ai set match_count = match_count + 1, last_matched_at = now() where id = $1', [id])
      expect((await read(id)).quarantined_at).toBeNull()
    })

    it('a template the failure bump quarantines keeps the date the function set', async () => {
      // A user's own template is quarantined by its first hard failure.
      const id = await insert({ user_id: (await makeUser('qa-e2e-template-owner@example.test')).id })
      expect((await db().query('select public.bump_sms_template_failure_v2($1, true, $2, null) as r', [id, 'qa'])).rows[0].r).toBe('quarantined')
      const row = await read(id)
      expect(row).toMatchObject({ status: 'quarantined', prev_tier: 'template', hard_fail: true })
      expect(recent(row.quarantined_at)).toBe(true)
    })

    it('leaves a retired or released row undated', async () => {
      const a = await insert({ status: 'quarantined' })
      await db().query("update public.sms_tracking_templates_ai set status = 'retired', retired_at = now() where id = $1", [a])
      expect((await read(a)).quarantined_at).not.toBeNull() // retiring keeps the history
      const b = await insert({ status: 'quarantined' })
      await db().query("update public.sms_tracking_templates_ai set status = 'active', quarantined_at = null where id = $1", [b])
      expect((await read(b)).quarantined_at).toBeNull()
    })

    it('gives anon and authenticated no right to run the trigger function', async () => {
      const r = await db().query(`select has_function_privilege('anon', 'public.sms_template_stamp_quarantine()', 'execute') a, has_function_privilege('authenticated', 'public.sms_template_stamp_quarantine()', 'execute') b`)
      expect(r.rows[0]).toEqual({ a: false, b: false })
    })
  })

  describe('rollback, backfill and re-run', () => {
    it('after the rollback a dateless quarantine is possible again; re-applying dates it from updated_at and only it', async () => {
      await db().query(readFileSync(ROLLBACK, 'utf8'))
      expect((await db().query("select count(*)::int n from pg_trigger where tgname = 'sms_template_stamp_quarantine'")).rows[0].n).toBe(0)
      const handMade = await insert({ status: 'quarantined', updated_at: '2026-10-22T14:50:00Z' })
      const dated = await insert({ status: 'quarantined', quarantined_at: '2026-09-01T00:00:00Z', updated_at: '2026-10-01T00:00:00Z' })
      const active = await insert({ status: 'active', updated_at: '2026-10-22T14:50:00Z' })
      expect((await read(handMade)).quarantined_at).toBeNull()

      await db().query(readFileSync(MIGRATION, 'utf8'))
      expect((await read(handMade)).quarantined_at).toBe('2026-10-22T14:50:00.000Z')
      expect((await read(dated)).quarantined_at).toBe('2026-09-01T00:00:00.000Z')
      expect((await read(active)).quarantined_at).toBeNull()
      // The backfill does not name the status, so it must not have stamped "now" over updated_at.
      expect((await read(handMade)).updated_at).toBe('2026-10-22T14:50:00.000Z')

      await db().query(readFileSync(MIGRATION, 'utf8'))
      expect((await db().query("select count(*)::int n from pg_trigger where tgname = 'sms_template_stamp_quarantine'")).rows[0].n).toBe(1)
      expect((await read(handMade)).quarantined_at).toBe('2026-10-22T14:50:00.000Z')
    })
  })

  describe('a hand retire or release leaves the shadow verdict’s row (BUD-133)', () => {
    const quarantined = { status: 'quarantined', tier: 'template', prev_tier: 'curated_db', failure_count: 5, hard_fail: true, shadow_agreements: 2, quarantined_at: '2026-08-05T14:58:05Z', ai_enabled: true }
    const SAME = ['status', 'tier', 'prev_tier', 'shadow_agreements', 'failure_count', 'hard_fail', 'quarantined_at', 'ai_enabled', 'match_count', 'merged_into', 'exported_at', 'promoted_at']
    const pick = (r: Tpl) => Object.fromEntries(SAME.map((k) => [k, r[k]]))
    const post = (body: unknown) => POST(new Request('http://x', { method: 'POST', body: JSON.stringify(body) }))

    it('release equals an exoneration, column for column', async () => {
      const shadow = await insert(quarantined)
      const hand = await insert(quarantined)
      expect((await db().query('select public.record_sms_template_shadow($1, true) as r', [shadow])).rows[0].r).toBe('exonerated')
      expect((await post({ op: 'release', id: hand, code: '123456' })).status).toBe(200)
      const [a, b] = [await read(shadow), await read(hand)]
      expect(pick(b)).toEqual(pick(a))
      expect(b).toMatchObject({ status: 'active', tier: 'curated_db', prev_tier: null, quarantined_at: null })
      expect(recent(b.updated_at)).toBe(true)
    })

    it('retire equals a disagreement, column for column, and keeps the row', async () => {
      const shadow = await insert(quarantined)
      const hand = await insert(quarantined)
      expect((await db().query('select public.record_sms_template_shadow($1, false) as r', [shadow])).rows[0].r).toBe('retired')
      expect((await post({ op: 'retire', id: hand, code: '123456' })).status).toBe(200)
      const [a, b] = [await read(shadow), await read(hand)]
      expect(pick(b)).toEqual(pick(a))
      expect(b).toMatchObject({ status: 'retired', ai_enabled: false })
      expect(recent(b.retired_at)).toBe(true)
    })

    it('a remembered tier the table does not accept is not written: the release keeps the current tier', async () => {
      const id = await insert({ ...quarantined, prev_tier: 'legacy' })
      expect((await post({ op: 'release', id, code: '123456' })).status).toBe(200)
      expect(await read(id)).toMatchObject({ status: 'active', tier: 'template', prev_tier: null })
    })

    it('a template that is no longer quarantined is refused and left as it is', async () => {
      const id = await insert({ ...quarantined })
      await db().query('select public.record_sms_template_shadow($1, true)', [id]) // exonerated by the shadow first
      const before = await read(id)
      const res = await post({ op: 'retire', id, code: '123456' })
      expect(res.status).toBe(400)
      expect(await read(id)).toEqual(before)
      expect(audit).not.toHaveBeenCalled()
    })

    it('an unknown template answers 404', async () => {
      expect((await post({ op: 'release', id: '00000000-0000-4000-8000-0000000000ff', code: '123456' })).status).toBe(404)
    })
  })
})
