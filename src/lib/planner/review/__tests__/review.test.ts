// S8: the review's moves and summaries, over real engine plans (not hand-made objects). The rank case is built like the
// engine's own A5 regression: two debts that together take more than the income leaves.
import { describe, expect, test } from 'vitest'
import { SNAPSHOT } from '../../__fixtures__/snapshot'
import { buildPlan } from '../../engine/plan'
import { PERSONAS, stages } from '../../__fixtures__/personas'
import type { Loose } from '../../types'
import { canApprove, chosenTrims, moveInOrder, movesOf, offeredTrims, rankMatters, rankOrder, whatIfsOf, withoutTrim, withTrim } from '../choices'
import { leftOf, mustOf, shareOf, stepParts, stepTotal } from '../steps'
import { planWithTrim } from '../whatIfTrim'

const E = (amt: number): Loose => ({ amt, cur: 'EGP' })
const conf = { source: 'question', status: 'confirmed', at: '2026-12-01' }
const person = (income: number, prefs: Loose = {}): Loose => ({
  id: 'x', country: 'EG', planCur: 'EGP', household: { adults: 1 }, housing: { status: 'family' }, car: { owned: false },
  incomes: [{ id: 'inc', label: 'Salary', value: E(income), cadence: { type: 'monthly', day: 27 }, net: true, stability: 'fixed', prov: conf }],
  accounts: [{ id: 'acc', label: 'Bank', role: 'spending', balance: E(5000), prov: conf }],
  answered: ['debts.any', 'subs.any', 'savings.any', 'irregular.any', 'goals.any', 'lifestyle', 'support.family', 'gameya.any', 'food.groceries', 'transport.any', 'personal.any', 'bills.other', 'health.any', 'savings.rate'],
  spend: [], goals: [], irregular: [], prefs,
  debts: [
    { id: 'a', label: 'Trader', creditor: 'T', kind: 'other', value: E(30000), payment: E(2500), consequence: 'legal', cadence: { type: 'monthly', day: 10 }, prov: conf },
    { id: 'b', label: 'Card', creditor: 'V', kind: 'credit_card', value: E(20000), payment: E(2000), apr: 30, consequence: 'standard', cadence: { type: 'monthly', day: 5 }, prov: conf },
  ],
})
const build = (p: Loose) => buildPlan(p, SNAPSHOT, { asOf: '2026-12-01', sensitivity: true, options: false })

describe('ranking (D44)', () => {
  const short = build(person(3000))
  test('money short for what is owed holds it back and asks for an order', () => {
    expect(short.alloc.rankNeeded).toBe(true)
    expect(short.alloc.undistributed).toBeGreaterThan(0)
    expect(rankMatters(short)).toBe(true)
    expect(canApprove(short)).toBe(false)
  })

  test('with no order of its own the proposed one stands in, legal risk first', () => {
    expect(rankOrder(short, null)[0]).toBe('a')
    expect(rankOrder(short, [])).toEqual(rankOrder(short, null))
  })

  test('the person order wins, ignores ids that are gone, and keeps whatever they left out', () => {
    expect(rankOrder(short, ['b'])).toEqual(['b', 'a'])
    expect(rankOrder(short, ['zzz', 'b', 'a'])).toEqual(['b', 'a'])
  })

  test('applying the order funds that debt first and lifts the hold, which unblocks approval', () => {
    const ranked = build(person(3000, { debtOrder: ['b', 'a'] }))
    expect(ranked.alloc.undistributed).toBe(0)
    expect(ranked.alloc.rankNeeded).toBe(false)
    expect(rankMatters(ranked)).toBe(true)
    expect(ranked.alloc.lines.find((l: Loose) => l.id === 'b#min')?.funded).toBe(200000)
    expect(canApprove(ranked)).toBe(true)
  })

  test('when the money covers everything the order does not matter', () => {
    const rich = build(person(9000))
    expect(rankMatters(rich)).toBe(false)
    expect(canApprove(rich)).toBe(true)
  })

  test('moving a row is a no-op at the ends and for unknown ids', () => {
    expect(moveInOrder(['a', 'b', 'c'], 'b', 1)).toEqual(['a', 'c', 'b'])
    expect(moveInOrder(['a', 'b', 'c'], 'a', -1)).toEqual(['a', 'b', 'c'])
    expect(moveInOrder(['a', 'b', 'c'], 'c', 1)).toEqual(['a', 'b', 'c'])
    expect(moveInOrder(['a', 'b'], 'x', 1)).toEqual(['a', 'b'])
  })
})

describe('approval gate', () => {
  test('no income means no approval, and nothing divides by zero', () => {
    const noDebts = { ...person(0), debts: [] }
    const none = build(noDebts)
    expect(none.verdict.empty).toBe(true)
    expect(canApprove(none)).toBe(false)
    expect(canApprove(build(person(0)))).toBe(false)
    expect(shareOf(500, none.alloc.income)).toBe(0)
    expect(stepParts(none).every((x) => Number.isFinite(x.share))).toBe(true)
  })
})

describe('steps and shares', () => {
  const rich = build(person(9000))
  test('step totals add up to what the lines fund, held and free included, and the share of zero is 0', () => {
    const steps = stepParts(rich).reduce((t, x) => t + x.amount, 0)
    expect(steps + stepTotal(rich, 'held') + stepTotal(rich, 'free')).toBe(rich.alloc.income)
    expect(shareOf(0, rich.alloc.income)).toBe(0)
  })

  test('left is income less what must be paid, and goes negative in a shortfall', () => {
    expect(leftOf(rich)).toBe(rich.alloc.income - mustOf(rich))
    expect(leftOf(build(person(3000)))).toBeLessThan(0)
  })

  test('a step with nothing funded is not drawn, even when it asked for money', () => {
    const short = build(person(3000))
    const asked = short.alloc.lines.filter((l: Loose) => l.want > 0 && l.funded === 0).map((l: Loose) => l.tier)
    for (const tier of new Set(asked)) if (stepTotal(short, tier as string) === 0) expect(stepParts(short).some((x) => x.tier === tier)).toBe(false)
  })
})

describe('trims', () => {
  const plan = (() => {
    for (const persona of PERSONAS) {
      const p = build(stages(persona).s2)
      if (p.suggestions.length) return p
    }
    throw new Error('no persona offers a trim')
  })()
  const first = plan.suggestions[0]

  test('an offered trim is accepted at the engine amount and then no longer offered', () => {
    expect(offeredTrims(plan, [], {}).some((x) => x.lineId === first.lineId)).toBe(true)
    const chosen = withTrim(plan, {}, first.lineId)
    expect(chosen[first.lineId]).toBe(first.by)
    expect(offeredTrims(plan, [], chosen).some((x) => x.lineId === first.lineId)).toBe(false)
    expect(chosenTrims(plan, chosen)).toEqual([{ id: first.lineId, by: first.by, label: expect.any(String) }])
  })

  test('declining removes the offer without choosing it; undoing a choice returns it', () => {
    expect(offeredTrims(plan, [first.lineId], {}).some((x) => x.lineId === first.lineId)).toBe(false)
    const chosen = withTrim(plan, {}, first.lineId)
    expect(withoutTrim(chosen, first.lineId)).toEqual({})
  })

  test('a trim of zero, or for a line with no suggestion, is never chosen', () => {
    expect(withTrim(plan, {}, 'no-such-line')).toEqual({})
    expect(chosenTrims(plan, { [first.lineId]: 0 })).toEqual([])
    expect(offeredTrims(plan, [], { [first.lineId]: 0 }).some((x) => x.lineId === first.lineId)).toBe(true)
  })

  test('seeing a trim is the engine run again with it, never an estimate: the line funds less and the month holds together', () => {
    const profile = structuredClone(stages(PERSONAS.find((x) => build(stages(x).s2).suggestions.length)!).s2)
    const base = build(profile)
    const tx = base.suggestions[0]
    const after = planWithTrim({ profile, market: SNAPSHOT }, base, tx)
    const was = base.alloc.lines.find((l: Loose) => l.id === tx.lineId)
    const now = after.alloc.lines.find((l: Loose) => l.id === tx.lineId)
    expect(now!.funded).toBeLessThanOrEqual(was!.funded)
    const funded = after.alloc.lines.reduce((t: number, l: Loose) => t + l.funded, 0)
    expect(funded + after.alloc.undistributed + after.alloc.free).toBe(after.alloc.income)
    expect(profile.prefs?.trims?.[tx.lineId]).toBeUndefined()
  })
})

describe('moves and what-ifs', () => {
  test('the next moves are at most three, dated in order, each with an amount', () => {
    for (const persona of PERSONAS) {
      const moves = movesOf(build(stages(persona).s2))
      expect(moves.length).toBeLessThanOrEqual(3)
      expect(moves.every((m) => m.amount > 0)).toBe(true)
      expect([...moves].sort((a, b) => (a.date < b.date ? -1 : 1))).toEqual(moves)
    }
  })

  // Android round 2: "9 Dec ... On pay day" for a move dated today. A move is on a pay day only when pay lands that day.
  test('a move says "on pay day" only on a day pay comes in', () => {
    let seen = 0
    for (const persona of PERSONAS) {
      const plan = build(stages(persona).s2)
      const periods = plan.cashflow.periods as Loose[]
      for (const m of movesOf(plan).filter((x) => x.kind === 'move')) {
        seen++
        expect(m.onPayday).toBe((periods.find((p) => p.start === m.date)?.income ?? 0) > 0)
      }
    }
    expect(seen).toBeGreaterThan(0)
  })

  test('what-ifs read a missing shortfall or reduced list as zero and empty, never undefined', () => {
    for (const persona of PERSONAS) {
      for (const w of whatIfsOf(build(stages(persona).s2))) {
        expect(Number.isFinite(w.shortfall)).toBe(true)
        expect(Array.isArray(w.reduced)).toBe(true)
        expect(Number.isFinite(w.debtChange)).toBe(true)
      }
    }
  })
})
