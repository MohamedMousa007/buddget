import { randomUUID } from 'node:crypto'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import type { PoolClient } from 'pg'
import { adminPool, closePools, pgEnabled } from '@/lib/server/admin/__tests__/harness/pgSupabase'
import { makeUser, resetWorld, type TestUser } from '@/lib/server/admin/__tests__/harness/world'

/**
 * RLS, triggers, grants and sync registration of migrations 0383 to 0385 (Budget Builder S3).
 * Runs only when the database has them (`PLANNER_S3_APPLIED=1`). The QA schema snapshot has them since Dec 11, and CI sets
 * the flag; set it locally once your QA database is rebuilt from that snapshot.
 */
const applied = pgEnabled && process.env.PLANNER_S3_APPLIED === '1'

/** Runs `fn` in one transaction as `role`, signed in as `user`; always rolled back. */
async function as<T>(role: 'authenticated' | 'anon', user: TestUser | null, fn: (c: PoolClient) => Promise<T>): Promise<T> {
  const c = await adminPool().connect()
  try {
    await c.query('begin')
    await c.query(`set local role ${role}`)
    if (user) {
      await c.query(`select set_config('request.jwt.claim.sub', $1, true), set_config('request.jwt.claims', $2, true)`, [user.id, JSON.stringify({ sub: user.id, role })])
    }
    return await fn(c)
  } finally {
    await c.query('rollback')
    c.release()
  }
}

const answer = (user: TestUser, q = 'housing') => ({ id: randomUUID(), user_id: user.id, q, body: JSON.stringify({ values: { rent: 5000 } }), answered_at: '2026-12-09T10:00:00Z' })
const insert = (c: PoolClient, a: ReturnType<typeof answer>) =>
  c.query('insert into public.planner_answers (id, user_id, q, body, answered_at) values ($1, $2, $3, $4::jsonb, $5)', [a.id, a.user_id, a.q, a.body, a.answered_at])

describe.skipIf(!applied)('planner_answers (migration 0385)', () => {
  let ann: TestUser
  let ben: TestUser
  beforeAll(async () => {
    await resetWorld()
    ann = await makeUser('qa-e2e-ann@example.test')
    ben = await makeUser('qa-e2e-ben@example.test')
  })
  afterAll(async () => { await closePools() })

  it('the owner inserts, reads and updates their own row', async () => {
    await as('authenticated', ann, async (c) => {
      const a = answer(ann)
      await insert(c, a)
      expect((await c.query('select q from public.planner_answers where id = $1', [a.id])).rows).toEqual([{ q: 'housing' }])
      await c.query(`update public.planner_answers set body = '{"values":{"rent":6000}}' where id = $1`, [a.id])
    })
  })

  it('another user sees none of it and cannot write as the owner', async () => {
    const a = answer(ann)
    await adminPool().query('insert into public.planner_answers (id, user_id, q, body, answered_at) values ($1, $2, $3, $4::jsonb, $5)', [a.id, a.user_id, a.q, a.body, a.answered_at])
    await as('authenticated', ben, async (c) => {
      expect((await c.query('select id from public.planner_answers where id = $1', [a.id])).rowCount).toBe(0)
      // A failed statement aborts the transaction; the savepoint lets the update below still run.
      await c.query('savepoint s1')
      await expect(insert(c, answer(ann))).rejects.toMatchObject({ code: '42501' })
      await c.query('rollback to savepoint s1')
      expect((await c.query(`update public.planner_answers set q = 'x' where id = $1`, [a.id])).rowCount).toBe(0)
    })
    await adminPool().query('delete from public.planner_answers where id = $1', [a.id])
  })

  it('has no delete for the app role and nothing at all for anon', async () => {
    await as('authenticated', ann, async (c) => {
      await expect(c.query('delete from public.planner_answers')).rejects.toMatchObject({ code: '42501' })
    })
    await as('anon', null, async (c) => {
      await expect(c.query('select 1 from public.planner_answers')).rejects.toMatchObject({ code: '42501' })
    })
  })

  it('refuses a body over 4096 bytes, a non-object body and an empty question', async () => {
    await as('authenticated', ann, async (c) => {
      await c.query('savepoint s1')
      await expect(insert(c, { ...answer(ann), body: JSON.stringify({ text: 'x'.repeat(5000) }) })).rejects.toMatchObject({ code: '23514' })
      await c.query('rollback to savepoint s1')
      await expect(insert(c, { ...answer(ann), body: JSON.stringify([1]) })).rejects.toMatchObject({ code: '23514' })
      await c.query('rollback to savepoint s1')
      await expect(insert(c, answer(ann, ''))).rejects.toMatchObject({ code: '23514' })
    })
  })

  it('a tombstone moves updated_at, so the delta pull sees it', async () => {
    // now() is fixed for a whole transaction, so the insert and the tombstone run in two, as they do in the app.
    const a = answer(ann)
    await adminPool().query('insert into public.planner_answers (id, user_id, q, body, answered_at) values ($1, $2, $3, $4::jsonb, $5)', [a.id, a.user_id, a.q, a.body, a.answered_at])
    const before = (await adminPool().query('select updated_at from public.planner_answers where id = $1', [a.id])).rows[0].updated_at
    await as('authenticated', ann, async (c) => {
      await c.query(`update public.planner_answers set deleted_at = now(), edited_at = now() + interval '1 second' where id = $1`, [a.id])
      const after = (await c.query('select updated_at from public.planner_answers where id = $1', [a.id])).rows[0].updated_at
      expect(Date.parse(after)).toBeGreaterThan(Date.parse(before))
    })
    await adminPool().query('delete from public.planner_answers where id = $1', [a.id])
  })

  it('sync_pull lists the table (live rows with no cursor) and sync_changed_since probes it', async () => {
    await as('authenticated', ann, async (c) => {
      const a = answer(ann)
      await insert(c, a)
      const pulled = (await c.query('select public.sync_pull(null) as p')).rows[0].p
      expect(pulled.lists.planner_answers.map((r: { id: string }) => r.id)).toContain(a.id)
      const changed = (await c.query(`select public.sync_changed_since(now() - interval '1 minute') as c`)).rows[0].c
      expect(changed).toBe(true)
    })
  })

  it('housekeeping purges tombstones older than 90 days and keeps newer ones', async () => {
    const old = answer(ann, 'old')
    const fresh = answer(ann, 'fresh')
    const db = adminPool()
    for (const [a, days] of [[old, 100], [fresh, 10]] as const) {
      await db.query(`insert into public.planner_answers (id, user_id, q, body, answered_at, deleted_at) values ($1, $2, $3, $4::jsonb, $5, now() - make_interval(days => $6))`, [a.id, a.user_id, a.q, a.body, a.answered_at, days])
    }
    await db.query('select public.housekeeping()')
    const left = (await db.query('select q from public.planner_answers where id = any($1)', [[old.id, fresh.id]])).rows
    expect(left).toEqual([{ q: 'fresh' }])
  })

  it('deleting the account removes the answers', async () => {
    const carl = await makeUser('qa-e2e-carl@example.test')
    const a = answer(carl)
    await adminPool().query('insert into public.planner_answers (id, user_id, q, body, answered_at) values ($1, $2, $3, $4::jsonb, $5)', [a.id, a.user_id, a.q, a.body, a.answered_at])
    await adminPool().query('delete from auth.users where id = $1', [carl.id])
    expect((await adminPool().query('select 1 from public.planner_answers where id = $1', [a.id])).rowCount).toBe(0)
  })
})

describe.skipIf(!applied)('debts planner columns (migration 0383)', () => {
  let ann: TestUser
  beforeAll(async () => {
    await resetWorld()
    ann = await makeUser('qa-e2e-debt@example.test')
  })
  afterAll(async () => { await closePools() })

  it('an older build upserting a column list without the new keys leaves them untouched', async () => {
    const id = randomUUID()
    const db = adminPool()
    await db.query(`insert into public.debts (id, user_id, name, amount, currency, apr, standing, statement_day) values ($1, $2, 'Visa', 100, 'EGP', 36.5, 'legal', 20)`, [id, ann.id])
    await db.query(`insert into public.debts (id, user_id, name, amount, currency) values ($1, $2, 'Visa renamed', 100, 'EGP')
      on conflict (id) do update set name = excluded.name, amount = excluded.amount, currency = excluded.currency`, [id, ann.id])
    const row = (await db.query('select name, apr, standing, statement_day from public.debts where id = $1', [id])).rows[0]
    expect(row).toEqual({ name: 'Visa renamed', apr: 36.5, standing: 'legal', statement_day: 20 })
  })

  it('refuses values the planner cannot read', async () => {
    const db = adminPool()
    for (const set of [`apr = 201`, `apr = -1`, `rate_type = 'compound'`, `standing = 'whatever'`, `pays_in_full = 'maybe'`, `statement_day = 32`, `card_payment = -5`]) {
      await expect(db.query(`insert into public.debts (id, user_id, name, amount, currency) values (gen_random_uuid(), $1, 'x', 1, 'EGP')`, [ann.id]).then(() => db.query(`update public.debts set ${set} where user_id = $1`, [ann.id]))).rejects.toMatchObject({ code: '23514' })
    }
  })
})
