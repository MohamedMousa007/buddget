import { describe, expect, it } from 'vitest'
import { flushDiff } from '@/lib/supabase/remote/sync'
import { applyDelta, pullDelta } from '@/lib/supabase/remote/delta'
import { emptySnapshot, type Snapshot } from '@/lib/supabase/remote/snapshot'
import { debtToRow, debtFromRow } from '@/lib/supabase/remote/mappers/debtMapper'
import { confirmAnswer, currentAnswers } from '@/lib/planner/profile/confirmAnswer'
import type { Debt, PlannerAnswer } from '@/lib/store/types'
import { pgTime } from './fakeEditTimeServer'

const USER = '11111111-2222-4333-8444-555555555555'

/** The `planner_answers` table as the server sees it: rows by id, a write time, tombstones kept. */
function fakeAnswerServer(clock: { now: number }) {
  const rows = new Map<string, Record<string, unknown> & { id: string }>()
  const client = {
    from: (table: string) => ({
      upsert: (batch: Array<Record<string, unknown> & { id: string }>) => {
        if (table === 'planner_answers') for (const r of batch) rows.set(r.id, { ...rows.get(r.id), ...r, updated_at: pgTime(clock.now) })
        return Promise.resolve({ error: null, count: batch.length })
      },
      update: (patch: { deleted_at: string }) => ({
        in: (_c: string, ids: string[]) => {
          if (table === 'planner_answers') for (const id of ids) { const r = rows.get(id); if (r) rows.set(id, { ...r, deleted_at: patch.deleted_at, updated_at: pgTime(clock.now) }) }
          return Promise.resolve({ error: null })
        },
      }),
    }),
  }
  /** What `sync_pull_v2` returns for the list: live rows with no cursor, everything changed (tombstones too) with one. */
  const rpc = (_fn: string, args: { p_since?: string }) => {
    const all = [...rows.values()]
    const list = args.p_since ? all : all.filter((r) => !r.deleted_at)
    const lists = { planner_answers: list.map((r) => ({ deleted_at: null, ...r })) }
    return Promise.resolve({ data: { cursor: pgTime(clock.now), has_profile: true, profile: null, settings: null, lists, budget_plans: [], budget_plans_deleted: [], budget_categories: [], budget_subcategories: [], budget_plan_activations: [] }, error: null })
  }
  return { rows, client, rpc }
}

/** One device: its snapshot and the baseline the server last confirmed. */
function device(clock: { now: number }, id: string) {
  let seq = 0
  const d = {
    snap: emptySnapshot(),
    delivered: emptySnapshot(),
    store: {
      get plannerAnswers() { return d.snap.plannerAnswers },
      writePlannerAnswer(answer: PlannerAnswer, supersede: readonly string[]) {
        d.snap = { ...d.snap, plannerAnswers: [...d.snap.plannerAnswers.filter((a) => !supersede.includes(a.id)), answer] }
      },
    },
    answer(q: string, body: Record<string, unknown>) {
      return confirmAnswer(d.store, q, body, { now: () => new Date(clock.now), newId: () => `${id.repeat(8)}-0000-4000-8000-${String(++seq).padStart(12, '0')}` })
    },
    async push(server: ReturnType<typeof fakeAnswerServer>) {
      const r = await flushDiff(server.client as never, USER, d.delivered, d.snap)
      expect(r.errors).toEqual([])
      d.delivered = d.snap
    },
    async pull(server: ReturnType<typeof fakeAnswerServer>, since: string | null) {
      const delta = await pullDelta({ rpc: server.rpc } as never, since)
      d.snap = applyDelta(d.snap, delta!, d.delivered)
      d.delivered = d.snap
    },
  }
  return d
}

describe('planner_answers sync tier', () => {
  it('drains after the profile row: a slow profile write still commits before a fast answer write', async () => {
    const committed: string[] = []
    const client = {
      from: (table: string) => ({
        upsert: () => new Promise((resolve) => setTimeout(() => { committed.push(table); resolve({ error: null, count: 1 }) }, table === 'profiles' ? 25 : 0)),
        update: () => ({ in: () => Promise.resolve({ error: null }) }),
      }),
    }
    const a: PlannerAnswer = { id: 'a1', q: 'housing', body: {}, answeredAt: '2026-12-09T10:00:00.000Z', v: 1, createdAt: '2026-12-09T10:00:00.000Z', updatedAt: '2026-12-09T10:00:00.000Z' }
    const next: Snapshot = { ...emptySnapshot(), profile: { ...emptySnapshot().profile, name: 'Changed' }, plannerAnswers: [a] }
    await flushDiff(client as never, USER, emptySnapshot(), next)
    expect(committed).toContain('profiles')
    expect(committed).toContain('planner_answers')
    expect(committed.indexOf('profiles')).toBeLessThan(committed.indexOf('planner_answers'))
  })
})

describe('two devices answering the planner', () => {
  it('different questions: both answers reach both devices and replay the same', async () => {
    const clock = { now: Date.parse('2026-12-09T10:00:00Z') }
    const server = fakeAnswerServer(clock)
    const phone = device(clock, 'a')
    const tablet = device(clock, 'b')
    phone.answer('housing', { values: { rent: 5000 } })
    clock.now += 1000
    tablet.answer('everyday', { values: { food: 3000 } })
    await phone.push(server)
    await tablet.push(server)
    await phone.pull(server, null)
    await tablet.pull(server, null)
    for (const d of [phone, tablet]) {
      expect([...currentAnswers(d.snap.plannerAnswers).keys()].sort()).toEqual(['everyday', 'housing'])
      expect(currentAnswers(d.snap.plannerAnswers).get('housing')?.body).toEqual({ values: { rent: 5000 } })
    }
    expect(phone.snap.plannerAnswers.map((a) => a.id).sort()).toEqual(tablet.snap.plannerAnswers.map((a) => a.id).sort())
  })

  it('a changed answer reaches the other device as a replacement, not as a second answer', async () => {
    const clock = { now: Date.parse('2026-12-09T10:00:00Z') }
    const server = fakeAnswerServer(clock)
    const phone = device(clock, 'a')
    const tablet = device(clock, 'b')
    phone.answer('housing', { values: { rent: 5000 } })
    await phone.push(server)
    await tablet.pull(server, null)
    clock.now += 60_000
    phone.answer('housing', { values: { rent: 6500 } })
    await phone.push(server)
    clock.now += 1000
    await tablet.pull(server, '2026-12-09T10:00:30.000Z')
    expect(tablet.snap.plannerAnswers).toHaveLength(1)
    expect(tablet.snap.plannerAnswers[0].body).toEqual({ values: { rent: 6500 } })
  })

  it('the same question on two devices: the later answer is the one in force on both', async () => {
    const clock = { now: Date.parse('2026-12-09T10:00:00Z') }
    const server = fakeAnswerServer(clock)
    const phone = device(clock, 'a')
    const tablet = device(clock, 'b')
    phone.answer('housing', { values: { rent: 5000 } })
    clock.now += 5000
    tablet.answer('housing', { values: { rent: 7000 } })
    await phone.push(server)
    await tablet.push(server)
    await phone.pull(server, null)
    await tablet.pull(server, null)
    expect(currentAnswers(phone.snap.plannerAnswers).get('housing')?.body).toEqual({ values: { rent: 7000 } })
    expect(currentAnswers(tablet.snap.plannerAnswers).get('housing')?.body).toEqual({ values: { rent: 7000 } })
  })
})

describe('debts: an older build never sends the planner columns', () => {
  /** PostgREST upsert: an existing row is updated with only the columns in the payload. */
  const upsert = (existing: Record<string, unknown>, payload: Record<string, unknown>) => ({ ...existing, ...payload })
  const NEW_KEYS = ['apr', 'rate_type', 'standing', 'repayment_agreed', 'expected_by', 'pays_in_full', 'card_payment', 'statement_day']
  const debt = { id: 'd', name: 'Visa', person: 'Bank', startingBalance: 5000, currency: 'EGP', createdAt: '2026-01-01T00:00:00.000Z', debtType: 'credit_card' } as unknown as Debt

  it('a payload without the keys leaves the stored values alone, including in a mixed batch with a new-build row', () => {
    const stored = { ...debtToRow({ ...debt, apr: 36, standing: 'legal', paysInFull: 'no', cardPayment: 400, statementDay: 20 }, 'u'), user_id: 'u' } as Record<string, unknown>
    const oldBuild = { ...debtToRow({ ...debt, name: 'Visa renamed' }, 'u') } as Record<string, unknown>
    for (const k of NEW_KEYS) delete oldBuild[k]
    const after = upsert(stored, oldBuild)
    expect(after.name).toBe('Visa renamed')
    expect(debtFromRow(after as never)).toMatchObject({ apr: 36, standing: 'legal', paysInFull: 'no', cardPayment: 400, statementDay: 20 })
  })

  it('a new-build edit carries the values it read, so editing the name does not drop them', () => {
    const stored = { ...debtToRow({ ...debt, apr: 36, standing: 'legal' }, 'u'), user_id: 'u' } as Record<string, unknown>
    const local = debtFromRow(stored as never)
    const after = upsert(stored, debtToRow({ ...local, name: 'Renamed' }, 'u') as Record<string, unknown>)
    expect(debtFromRow(after as never)).toMatchObject({ name: 'Renamed', apr: 36, standing: 'legal' })
  })
})
