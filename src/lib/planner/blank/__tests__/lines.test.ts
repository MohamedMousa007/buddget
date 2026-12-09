// S9: Build it yourself on engine v3, against the real engine and the real answer log. A line is one answer; the plan, the
// saved draft and a reload read it back; 0 is never an amount; the figures are exact in 0, 2 and 3 decimal currencies.
import { describe, expect, test } from 'vitest'
import type { PlannerAnswer } from '@/lib/store/types'
import { AT, STARTS } from '../../__fixtures__/appRecords'
import { buildOn } from '../../__tests__/support/plans'
import { saveTold } from '../../flow/answers'
import { fromStore, type BuilderAnswer } from '../../profile/fromStore'
import type { AnswerStore } from '../../profile/confirmAnswer'
import { toMinor } from '../../money'
import { savePlannerPlan } from '../../savePlan'
import { uuid } from '../../__tests__/support/plans'
import type { Loose } from '../../types'
import { useFinanceStore } from '@/lib/store/useFinanceStore'
import { addBlankLine, amountOf, blankLinesOf, customCatOf, editBlankLine, editHeldLine, heldLinesOf, libraryOf, removeBlankLine, type BlankLine } from '../lines'

const ids = (() => { let n = 0; return () => `00000000-0000-4000-8000-${String(++n).padStart(12, '0')}` })()
let tick = 0
const deps = { newId: ids, now: () => new Date(Date.UTC(2026, 11, 1, 0, 0, ++tick)) }

function memory(): AnswerStore {
  const store: AnswerStore = {
    plannerAnswers: [],
    writePlannerAnswer: (a: PlannerAnswer, supersede) => { store.plannerAnswers = [...store.plannerAnswers.filter((x) => !supersede.includes(x.id)), a] },
  }
  return store
}
const answersOf = (s: AnswerStore): BuilderAnswer[] => s.plannerAnswers.map((a) => ({ q: a.q, ...(a.body as object) }))
function read(id: keyof typeof STARTS, store: AnswerStore) {
  const { profile } = fromStore(STARTS[id], { at: AT, builder: { planner: STARTS[id].builder?.planner, answers: answersOf(store) } })
  return { profile, ...buildOn(profile) }
}
const appIds = (id: keyof typeof STARTS) => new Set(((fromStore(STARTS[id], { at: AT }).profile.spend ?? []) as Loose[]).map((r) => r.id as string))
const lineOf = (store: AnswerStore, id: keyof typeof STARTS, cat: string): BlankLine => {
  const l = blankLinesOf(read(id, store).profile).find((x) => x.cat === cat)
  if (!l) throw new Error(`no blank line for ${cat}`)
  return l
}

describe('the library', () => {
  test('every group has lines of its own; subscriptions and the yearly cost are not monthly lines', () => {
    const lib = libraryOf()
    expect(lib.map((x) => x.g)).not.toContain('subscriptions')
    expect(lib.flatMap((x) => x.cats.map((c) => c.cat))).not.toContain('household.yearly')
    expect(lib.every((x) => x.cats.every((c) => c.cat.startsWith(`${x.g}.`)))).toBe(true)
    expect(customCatOf('food')).toBe('food.groceries')
    expect(customCatOf('nope')).toBeNull()
  })
})

describe('amountOf', () => {
  test('zero is no amount, in every spelling', () => {
    for (const z of ['0', '0.00', '.0', '0.', '', '  ', '-5', 'abc', '1e3', '0,000']) expect(amountOf(z, 'EGP'), z).toBeNull()
  })
  test('a small figure is an amount; thousands separators and a leading point are read', () => {
    expect(amountOf('0.01', 'EGP')).toBe(0.01)
    expect(amountOf('1,250.5', 'EGP')).toBe(1250.5)
    expect(amountOf('.5', 'EGP')).toBe(0.5)
  })
  test('rounds to the currency own decimals; a figure that rounds to nothing is no amount', () => {
    expect(amountOf('12.3456', 'KWD')).toBe(12.346)
    expect(amountOf('1200.4', 'JPY')).toBe(1200)
    expect(amountOf('0.4', 'JPY')).toBeNull()
    expect(amountOf('0.004', 'EGP')).toBeNull()
  })
})

describe('adding, changing and removing a line (the engine reads each back)', () => {
  test('a library line enters the plan with its exact amount, in minor units', () => {
    const store = memory()
    const before = read('omar', store).plan
    expect(addBlankLine(store, { cat: 'food.groceries', amount: 5000 }, 'EGP', deps)).toEqual({ ok: true })
    const { plan, profile } = read('omar', store)
    const l = lineOf(store, 'omar', 'food.groceries')
    expect(l).toMatchObject({ amt: 5000, cur: 'EGP', label: null })
    expect(l.id).toBe(`spend.${l.q}.0`)
    expect(plan.alloc.lines.find((x: Loose) => x.want === toMinor(5000, 'EGP'))).toBeTruthy()
    expect(plan.alloc.lines.length).toBe(before.alloc.lines.length + 1)
    expect(heldLinesOf(profile, appIds('omar'))).toHaveLength(0)
  })

  test('a line named by the person keeps its name and sits in its group', () => {
    const store = memory()
    addBlankLine(store, { cat: customCatOf('transport') as string, label: '  Bus pass ', amount: 300 }, 'EGP', deps)
    const l = blankLinesOf(read('omar', store).profile)[0]
    expect(l).toMatchObject({ label: 'Bus pass', cat: 'transport.fuel', amt: 300 })
    expect(read('omar', store).plan.alloc.lines.some((x: Loose) => JSON.stringify(x.label).includes('Bus pass'))).toBe(true)
  })

  test('two lines of one group and two of the same kind are two lines', () => {
    const store = memory()
    addBlankLine(store, { cat: 'food.groceries', amount: 4000 }, 'EGP', deps)
    addBlankLine(store, { cat: 'food.eating_out', amount: 900 }, 'EGP', deps)
    addBlankLine(store, { cat: 'food.groceries', label: 'Bakery', amount: 150 }, 'EGP', deps)
    const lines = blankLinesOf(read('omar', store).profile)
    expect(lines.map((x) => x.amt).sort((a, b) => a - b)).toEqual([150, 900, 4000])
  })

  test('a line of the same kind as a cost already told stays its own line; neither is merged away', () => {
    const store = memory()
    saveTold(store, [{ quote: 'groceries 900', amount: 900, cat: 'food.groceries' }], 'EGP', AT, deps)
    addBlankLine(store, { cat: 'food.groceries', amount: 905 }, 'EGP', deps)
    const { profile } = read('mohamed', store)
    expect(blankLinesOf(profile).map((x) => x.amt)).toEqual([905])
    expect(heldLinesOf(profile, appIds('mohamed')).filter((x) => x.cat === 'food.groceries').map((x) => x.amt)).toEqual([900])
  })

  test('changing an amount replaces the old one; the line keeps its id', () => {
    const store = memory()
    addBlankLine(store, { cat: 'food.groceries', amount: 5000 }, 'EGP', deps)
    const l = lineOf(store, 'omar', 'food.groceries')
    expect(editBlankLine(store, l, 6200.5, deps)).toEqual({ ok: true })
    const after = lineOf(store, 'omar', 'food.groceries')
    expect(after).toMatchObject({ id: l.id, amt: 6200.5 })
    expect(blankLinesOf(read('omar', store).profile)).toHaveLength(1)
    expect(store.plannerAnswers.filter((a) => a.q === l.q)).toHaveLength(1)
  })

  test('removing a line takes it out of the plan', () => {
    const store = memory()
    const before = read('omar', store).plan.alloc.lines.length
    addBlankLine(store, { cat: 'food.groceries', amount: 5000 }, 'EGP', deps)
    expect(removeBlankLine(store, lineOf(store, 'omar', 'food.groceries'), deps)).toEqual({ ok: true })
    expect(blankLinesOf(read('omar', store).profile)).toHaveLength(0)
    expect(read('omar', store).plan.alloc.lines.length).toBe(before)
  })

  test('two devices that both wrote one line leave one line, and removing it removes it', () => {
    const store = memory()
    addBlankLine(store, { cat: 'food.groceries', amount: 5000 }, 'EGP', deps)
    const l = lineOf(store, 'omar', 'food.groceries')
    const stale = store.plannerAnswers[0]
    editBlankLine(store, l, 6000, deps)
    store.plannerAnswers = [stale, ...store.plannerAnswers]
    expect(blankLinesOf(read('omar', store).profile).map((x) => x.amt)).toEqual([6000])
    removeBlankLine(store, l, deps)
    store.plannerAnswers = [stale, ...store.plannerAnswers]
    expect(blankLinesOf(read('omar', store).profile)).toHaveLength(0)
  })

  test('0, a negative figure, NaN or an unknown category write nothing', () => {
    const store = memory()
    for (const amount of [0, -1, Number.NaN, Number.POSITIVE_INFINITY]) expect(addBlankLine(store, { cat: 'food.groceries', amount }, 'EGP', deps)).toEqual({ ok: false, reason: 'amount' })
    expect(addBlankLine(store, { cat: 'food.made_up', amount: 5 }, 'EGP', deps)).toEqual({ ok: false, reason: 'unknown' })
    expect(addBlankLine(store, { cat: 'food.groceries', label: 'x'.repeat(41), amount: 5 }, 'EGP', deps)).toEqual({ ok: false, reason: 'name' })
    expect(store.plannerAnswers).toHaveLength(0)
  })

  test('changing a line to 0 is refused and keeps the amount it had', () => {
    const store = memory()
    addBlankLine(store, { cat: 'food.groceries', amount: 5000 }, 'EGP', deps)
    const l = lineOf(store, 'omar', 'food.groceries')
    expect(editBlankLine(store, l, 0, deps)).toEqual({ ok: false, reason: 'amount' })
    expect(lineOf(store, 'omar', 'food.groceries').amt).toBe(5000)
  })

  test('a reload (the same log replayed) gives the same plan', () => {
    const store = memory()
    addBlankLine(store, { cat: 'food.groceries', amount: 5000 }, 'EGP', deps)
    addBlankLine(store, { cat: 'housing.rent', amount: 7000 }, 'EGP', deps)
    const a = read('omar', store).plan.meta.inputHash
    const copy: AnswerStore = { plannerAnswers: [...store.plannerAnswers].reverse(), writePlannerAnswer: store.writePlannerAnswer }
    expect(read('omar', copy).plan.meta.inputHash).toBe(a)
  })
})

describe('what is already in the plan', () => {
  test('a cost the person told is listed and can be changed; an app subscription is listed and cannot', () => {
    const store = memory()
    saveTold(store, [{ quote: 'groceries 900', amount: 900, cat: 'food.groceries' }], 'EGP', AT, deps)
    const { profile } = read('mohamed', store)
    const held = heldLinesOf(profile, appIds('mohamed'))
    const told = held.find((x) => x.cat === 'food.groceries')
    const sub = held.find((x) => x.cat === 'subscriptions.item')
    expect(told).toMatchObject({ amt: 900, editable: true })
    expect(sub).toMatchObject({ amt: 165, editable: false })
    expect(editHeldLine(store, sub!, 200, deps)).toEqual({ ok: false, reason: 'unknown' })
    expect(editHeldLine(store, told!, 0, deps)).toEqual({ ok: false, reason: 'amount' })
    expect(editHeldLine(store, told!, 1100, deps)).toEqual({ ok: true })
    const after = heldLinesOf(read('mohamed', store).profile, appIds('mohamed'))
    expect(after.find((x) => x.cat === 'food.groceries')).toMatchObject({ amt: 1100, label: told!.label })
    expect(after.filter((x) => x.cat === 'food.groceries')).toHaveLength(1)
    expect(after.find((x) => x.cat === 'subscriptions.item')?.amt).toBe(165)
  })
})

describe('a currency with its own decimals', () => {
  for (const [cur, typed, minor] of [['KWD', '12.345', 12345], ['JPY', '1200', 1200], ['EGP', '99.99', 9999]] as const) {
    test(`${cur} ${typed} is ${minor} minor units in the plan`, () => {
      const store = memory()
      const amt = amountOf(typed, cur) as number
      addBlankLine(store, { cat: 'food.groceries', amount: amt }, cur, deps)
      const profile = fromStore({ ...STARTS.omar, profile: { ...STARTS.omar.profile, currency: cur } }, { at: AT, builder: { answers: answersOf(store) } }).profile
      const l = blankLinesOf(profile)[0]
      expect(l.cur).toBe(cur)
      expect(toMinor(l.amt, cur)).toBe(minor)
    })
  }
})

describe('saved as a plan', () => {
  test('a Blank plan is a custom plan whose stored lines add up to what was funded', () => {
    const store = memory()
    addBlankLine(store, { cat: 'housing.rent', amount: 9000 }, 'EGP', deps)
    addBlankLine(store, { cat: 'food.groceries', amount: 4000.5 }, 'EGP', deps)
    const { plan, snapshot } = read('mohamed', store)
    useFinanceStore.setState({ budgetPlans: [], activeBudgetPlanId: null })
    const res = savePlannerPlan(useFinanceStore.getState(), plan, { newId: uuid, snapshot }, { name: 'My plan' })
    if (!res.ok) throw new Error('save failed')
    const stored = useFinanceStore.getState().budgetPlans.find((p) => p.id === res.planId)!
    expect(stored.intent).toBe('custom')
    expect(stored.status).toBe('draft')
    const funded = plan.alloc.parts.reduce((t: number, p: Loose) => t + p.funded, 0)
    expect(stored.categories.reduce((t, c) => t + toMinor(c.amount, 'EGP'), 0)).toBe(funded)
    expect(stored.categories.some((c) => c.name === 'Rent' || c.amount === 9000)).toBe(true)
  })
})
