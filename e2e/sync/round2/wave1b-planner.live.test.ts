import { randomUUID } from 'crypto'
import { readFileSync } from 'fs'
import path from 'path'
import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { pullDelta } from '@/lib/supabase/remote/delta'
import { PUBLISHABLE_KEY, SUPABASE_URL } from '../liveClient'

/**
 * Pre-launch wave 1B (0382, 0385): planner_answers row security, the income_events.status stale-write guard and the sync
 * pull's planner_answers list. Two fresh synthetic users (qa-e2e-w1b-*), deleted in afterAll. Prints no tokens or emails.
 * Run: npx vitest run --config e2e/sync/vitest.config.ts e2e/sync/round2/wave1b-planner
 */
const env = Object.fromEntries(
  readFileSync(path.resolve(__dirname, '../../../.env.local'), 'utf8').split(/\r?\n/).filter((l) => /^[A-Z_]+=/.test(l))
    .map((l) => [l.slice(0, l.indexOf('=')), l.slice(l.indexOf('=') + 1).replace(/^"|"$/g, '')]),
)
const service = createClient(SUPABASE_URL, env.SUPABASE_SECRET_KEY, { auth: { persistSession: false, autoRefreshToken: false } })
const anon = createClient(SUPABASE_URL, PUBLISHABLE_KEY, { auth: { persistSession: false, autoRefreshToken: false } })
const PW = `${randomUUID()}Aa1!`
const made: string[] = []

async function user(tag: string): Promise<{ c: SupabaseClient; id: string }> {
  const email = `qa-e2e-w1b-${tag}-${Date.now().toString(36)}@buddget-qa.test`
  const { data, error } = await service.auth.admin.createUser({ email, password: PW, email_confirm: true })
  if (error || !data.user) throw new Error(`create ${tag}: ${error?.message}`)
  made.push(data.user.id)
  const c = createClient(SUPABASE_URL, PUBLISHABLE_KEY, { auth: { persistSession: false, autoRefreshToken: false } })
  const s = await c.auth.signInWithPassword({ email, password: PW })
  if (s.error) throw new Error(`sign-in ${tag}: ${s.error.message}`)
  return { c, id: data.user.id }
}
const answer = (userId: string, q = 'income') => ({ id: randomUUID(), user_id: userId, q, body: { values: { qa: 1 } }, answered_at: new Date().toISOString() })

let A: Awaited<ReturnType<typeof user>>
let B: Awaited<ReturnType<typeof user>>
beforeAll(async () => { A = await user('a'); B = await user('b') }, 60_000)
afterAll(async () => {
  for (const id of made) await service.auth.admin.deleteUser(id)
  const left = await Promise.all(made.map((id) => service.auth.admin.getUserById(id)))
  expect(left.filter((r) => r.data.user).length).toBe(0)
}, 60_000)

describe('planner_answers row security (0385)', () => {
  it('authenticated inserts and reads its own rows', async () => {
    const row = answer(A.id)
    const ins = await A.c.from('planner_answers').insert(row)
    expect(ins.error).toBeNull()
    const sel = await A.c.from('planner_answers').select('id, user_id').eq('id', row.id)
    expect(sel.data).toEqual([{ id: row.id, user_id: A.id }])
  })

  it('cannot insert a row for another user', async () => {
    const r = await A.c.from('planner_answers').insert(answer(B.id))
    expect(r.error?.code).toBe('42501')
  })

  it("cannot read or update another user's row", async () => {
    const bRow = answer(B.id)
    expect((await service.from('planner_answers').insert(bRow)).error).toBeNull()
    expect((await A.c.from('planner_answers').select('id').eq('id', bRow.id)).data).toEqual([])
    expect((await A.c.from('planner_answers').select('id')).data?.some((r) => r.id === bRow.id)).toBe(false)
    const up = await A.c.from('planner_answers').update({ q: 'hijack' }).eq('id', bRow.id).select('id')
    expect(up.data ?? []).toEqual([])
    const still = await service.from('planner_answers').select('q').eq('id', bRow.id).single()
    expect(still.data?.q).toBe('income')
  })

  it('has no DELETE for authenticated (tombstones only); the row stays', async () => {
    const row = answer(A.id, 'prefs')
    expect((await A.c.from('planner_answers').insert(row)).error).toBeNull()
    const del = await A.c.from('planner_answers').delete().eq('id', row.id)
    expect(del.error?.code).toBe('42501')
    expect((await service.from('planner_answers').select('id').eq('id', row.id)).data).toHaveLength(1)
    // The tombstone path works instead.
    const tomb = await A.c.from('planner_answers').update({ deleted_at: new Date().toISOString(), edited_at: new Date().toISOString() }).eq('id', row.id).select('deleted_at')
    expect(tomb.error).toBeNull()
    expect(tomb.data?.[0]?.deleted_at).toBeTruthy()
  })

  it('anon can neither read nor insert', async () => {
    const sel = await anon.from('planner_answers').select('id').limit(1)
    expect(sel.error?.code).toBe('42501')
    const ins = await anon.from('planner_answers').insert(answer(A.id))
    expect(ins.error?.code).toBe('42501')
  })
})

describe('income_events.status stale-write guard (0382)', () => {
  it('a client write with an older server_rev cannot put a server-confirmed status back', async () => {
    const id = randomUUID()
    const ins = await A.c.from('income_events').insert({ id, user_id: A.id, name: 'QA w1b salary', amount: 1000, currency: 'EGP', received_date: '2026-12-01', status: 'missed' })
    expect(ins.error).toBeNull()
    const r0 = (await A.c.from('income_events').select('server_rev, edited_at').eq('id', id).single()).data!
    // A server-side adoption (service role, edited_at untouched), as createSmsExpense does.
    expect((await service.from('income_events').update({ status: 'confirmed' }).eq('id', id)).error).toBeNull()
    const r1 = (await service.from('income_events').select('server_rev, status').eq('id', id).single()).data!
    expect(r1.status).toBe('confirmed')
    expect(r1.server_rev).toBe((r0.server_rev ?? 0) + 1)
    // The stale device still holds 'missed' at the old server_rev and edits the row (newer edited_at).
    const stale = await A.c.from('income_events').update({ status: 'missed', notes: 'stale edit', server_rev: r0.server_rev, edited_at: new Date().toISOString() }).eq('id', id)
    expect(stale.error).toBeNull()
    const after = (await service.from('income_events').select('status, notes, server_rev').eq('id', id).single()).data!
    expect(after.status).toBe('confirmed')
    expect(after.notes).toBe('stale edit')
    // Control: a device at the current server_rev may change the status.
    const fresh = await A.c.from('income_events').update({ status: 'late', server_rev: after.server_rev, edited_at: new Date(Date.now() + 1000).toISOString() }).eq('id', id)
    expect(fresh.error).toBeNull()
    expect((await service.from('income_events').select('status').eq('id', id).single()).data?.status).toBe('late')
  })
})

describe('sync pull carries planner_answers (0385)', () => {
  it('a full pull lists the live rows; a delta pull after a tombstone lists it as deleted', async () => {
    const row = answer(A.id, 'record:qa')
    expect((await A.c.from('planner_answers').insert(row)).error).toBeNull()
    const raw = await A.c.rpc('sync_pull_v2', {})
    expect(raw.error).toBeNull()
    const lists = (raw.data as { lists: Record<string, Array<{ id: string; user_id: string }>> }).lists
    expect(Array.isArray(lists.planner_answers)).toBe(true)
    expect(lists.planner_answers.map((r) => r.id)).toContain(row.id)
    expect(lists.planner_answers.every((r) => r.user_id === A.id)).toBe(true)

    const full = await pullDelta(A.c as never, null)
    expect(full?.plannerAnswers.upserts.map((a) => a.id)).toContain(row.id)
    const cursor = full!.cursor
    await new Promise((r) => setTimeout(r, 1100))
    const tomb = await A.c.from('planner_answers').update({ deleted_at: new Date().toISOString(), edited_at: new Date().toISOString() }).eq('id', row.id)
    expect(tomb.error).toBeNull()
    const delta = await pullDelta(A.c as never, cursor)
    expect(delta?.plannerAnswers.deletedIds).toContain(row.id)
    expect(delta?.plannerAnswers.upserts.map((a) => a.id)).not.toContain(row.id)
    // B's pull never carries A's rows.
    const bPull = await B.c.rpc('sync_pull_v2', {})
    const bLists = (bPull.data as { lists?: Record<string, Array<{ id: string }>> } | null)?.lists
    expect((bLists?.planner_answers ?? []).some((r) => r.id === row.id)).toBe(false)
  })
})
