import { describe, expect, it } from 'vitest'
import type { PlannerAnswer } from '@/lib/store/types'
import { confirmAnswer, currentAnswers, estimateJsonbBytes, replayAnswers, type AnswerStore } from './confirmAnswer'

function fakeStore(initial: PlannerAnswer[] = []) {
  const store = {
    plannerAnswers: initial,
    writes: 0,
    writePlannerAnswer(answer: PlannerAnswer, supersedeIds: readonly string[]) {
      store.writes++
      store.plannerAnswers = [...store.plannerAnswers.filter((a) => !supersedeIds.includes(a.id)), answer]
    },
  }
  return store satisfies AnswerStore
}

let n = 0
const deps = (at: string) => ({ now: () => new Date(at), newId: () => `00000000-0000-4000-8000-${String(++n).padStart(12, '0')}` })

describe('confirmAnswer', () => {
  it('adds the first answer to a question', () => {
    const s = fakeStore()
    const a = confirmAnswer(s, 'housing', { values: { rent: 5000 } }, deps('2026-12-09T10:00:00.000Z'))
    expect(s.plannerAnswers).toEqual([a])
    expect(a).toMatchObject({ q: 'housing', answeredAt: '2026-12-09T10:00:00.000Z', v: 1, body: { values: { rent: 5000 } } })
  })

  it('writes nothing when the answer is the one already in force', () => {
    const s = fakeStore()
    const first = confirmAnswer(s, 'housing', { values: { rent: 5000 } }, deps('2026-12-09T10:00:00.000Z'))
    const again = confirmAnswer(s, 'housing', { values: { rent: 5000 } }, deps('2026-12-09T11:00:00.000Z'))
    expect(again).toBe(first)
    expect(s.writes).toBe(1)
  })

  it('a changed answer replaces the old row (one row per question stays live)', () => {
    const s = fakeStore()
    const first = confirmAnswer(s, 'housing', { values: { rent: 5000 } }, deps('2026-12-09T10:00:00.000Z'))
    const second = confirmAnswer(s, 'housing', { values: { rent: 6000 } }, deps('2026-12-09T11:00:00.000Z'))
    expect(second.id).not.toBe(first.id)
    expect(s.plannerAnswers).toEqual([second])
  })

  it('a device whose clock is behind still sorts after the answer it replaces', () => {
    const s = fakeStore()
    const first = confirmAnswer(s, 'q', { values: { a: 1 } }, deps('2026-12-09T10:00:00.000Z'))
    const second = confirmAnswer(s, 'q', { values: { a: 2 } }, deps('2026-12-09T09:00:00.000Z'))
    expect(Date.parse(second.answeredAt)).toBeGreaterThan(Date.parse(first.answeredAt))
  })

  it('clears every row of a question that two devices both answered', () => {
    const a1: PlannerAnswer = { id: 'a1', q: 'q', body: { v: 1 }, answeredAt: '2026-12-09T10:00:00.000Z', v: 1, createdAt: 'x', updatedAt: 'x' }
    const a2: PlannerAnswer = { id: 'a2', q: 'q', body: { v: 2 }, answeredAt: '2026-12-09T10:00:05.000Z', v: 1, createdAt: 'x', updatedAt: 'x' }
    const s = fakeStore([a1, a2])
    const next = confirmAnswer(s, 'q', { v: 3 }, deps('2026-12-09T12:00:00.000Z'))
    expect(s.plannerAnswers).toEqual([next])
  })

  it('leaves other questions alone', () => {
    const s = fakeStore()
    const a = confirmAnswer(s, 'housing', { values: { rent: 1 } }, deps('2026-12-09T10:00:00.000Z'))
    confirmAnswer(s, 'everyday', { values: { food: 2 } }, deps('2026-12-09T10:01:00.000Z'))
    expect(s.plannerAnswers.map((x) => x.q)).toEqual(['housing', 'everyday'])
    expect(s.plannerAnswers[0]).toBe(a)
  })

  it('refuses what the server would reject', () => {
    const s = fakeStore()
    expect(() => confirmAnswer(s, '', {})).toThrow(RangeError)
    expect(() => confirmAnswer(s, 'x'.repeat(121), {})).toThrow(RangeError)
    expect(() => confirmAnswer(s, 'q', { text: 'x'.repeat(5000) })).toThrow(RangeError)
    expect(() => confirmAnswer(s, 'q', [] as never)).toThrow(TypeError)
    expect(s.writes).toBe(0)
  })
})

describe('replay', () => {
  const row = (id: string, q: string, answeredAt: string): PlannerAnswer => ({ id, q, body: {}, answeredAt, v: 1, createdAt: answeredAt, updatedAt: answeredAt })

  it('orders by answer time, then id', () => {
    const rows = [row('b', 'q2', '2026-12-09T10:00:00.000Z'), row('c', 'q3', '2026-12-09T09:00:00.000Z'), row('a', 'q1', '2026-12-09T10:00:00.000Z')]
    expect(replayAnswers(rows).map((r) => r.id)).toEqual(['c', 'a', 'b'])
  })

  it('the answer in force is the last in replay order, per question', () => {
    const rows = [row('z', 'q', '2026-12-09T10:00:00.000Z'), row('a', 'q', '2026-12-09T11:00:00.000Z'), row('m', 'other', '2026-12-09T08:00:00.000Z')]
    expect(currentAnswers(rows).get('q')?.id).toBe('a')
    expect([...currentAnswers(rows).keys()].sort()).toEqual(['other', 'q'])
  })
})

describe('size limit matches the server jsonb check', () => {
  it('refuses a body whose jsonb could pass 4096 bytes even when its JSON text is smaller', () => {
    const many = { values: Object.fromEntries(Array.from({ length: 300 }, (_, i) => [`k${i}`, i])) }
    expect(new TextEncoder().encode(JSON.stringify(many)).length).toBeLessThan(4096)
    expect(estimateJsonbBytes(many)).toBeGreaterThan(4096)
    expect(() => confirmAnswer(fakeStore(), 'q', many)).toThrow(RangeError)
  })

  it('accepts a body just under the limit', () => {
    const body = { text: 'x'.repeat(3900) }
    expect(estimateJsonbBytes(body)).toBeLessThanOrEqual(4096)
    expect(() => confirmAnswer(fakeStore(), 'q', body)).not.toThrow()
  })
})
