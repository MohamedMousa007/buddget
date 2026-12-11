// A skipped answer stays unknown. The engine makes no line for a question left open, so the stored plan's block totals 0;
// the plan has to say that 0 is "not given", and the Activate comparison and the plan card must not present it (or the
// savings rate and extra payoff it inflates) as a figure. Runs the production path: engine plan, `savePlannerPlan` into a
// store, the row round trip, then the summary the Activate sheet reads.
import { describe, expect, test } from 'vitest'
import { knownFloor, rowUnknown, summarizePlan } from '@/lib/budget/planSummary'
import { assembleBudgetPlan, budgetCategoryToRow, budgetPlanToRow } from '@/lib/supabase/remote/mappers/budgetPlanMapper'
import type { BudgetPlan } from '@/lib/store/types'
import { savePlannerPlan } from '../savePlan'
import { toBudgetPlan, type MapContext } from '../toBudgetPlan'
import { unknownBlocks, unknownBlocksOf } from '../review/unknown'
import type { Loose, Profile } from '../types'
import { buildOn, uuid } from './support/plans'

const E = (amt: number) => ({ amt, cur: 'EGP' })
const conf = { source: 'question', status: 'confirmed', at: '2026-12-01' }
/** Every question the everyday, bills, debts and subscriptions blocks wait on, answered; a test then re-opens the one it is about. */
const ANSWERED = ['debts.any', 'subs.any', 'savings.any', 'irregular.any', 'goals.any', 'support.family', 'gameya.any', 'bills.other', 'health.any', 'owed.to.you', 'events.coming', 'stock.any', 'food.groceries', 'transport.any', 'personal.any', 'lifestyle', 'car.fuel', 'utilities.bills']
const without = (...ids: string[]) => ANSWERED.filter((x) => !ids.includes(x))
const profile = (over: Loose = {}): Profile => ({
  id: 'x', country: 'EG', planCur: 'EGP', household: { adults: 1 }, housing: { status: 'family' }, car: { owned: false },
  incomes: [{ id: 'inc', label: 'Salary', value: E(20000), cadence: { type: 'monthly', day: 27 }, net: true, stability: 'fixed', prov: conf }],
  accounts: [{ id: 'acc', label: 'Bank', role: 'spending', balance: E(5000), prov: conf }],
  answered: ANSWERED, spend: [], debts: [], goals: [], irregular: [], ...over,
}) as Profile
const food = { id: 'sp.food', cat: 'food.groceries', value: E(6500), cadence: { type: 'monthly' }, prov: conf }

/** The production write path: the engine's plan saved into a store (a draft), read back as the stored plan. */
function saved(p: Profile): BudgetPlan {
  const { snapshot, plan } = buildOn(p)
  const rows: BudgetPlan[] = []
  const store = {
    get budgetPlans() { return rows },
    addBudgetPlan: (name: string, extra: Loose) => { rows.push({ id: 'p1', name, createdAt: '2026-12-01T00:00:00Z', categories: [], ...extra } as BudgetPlan); return 'p1' },
    updateBudgetPlan: (id: string, patch: Loose) => { const i = rows.findIndex((x) => x.id === id); rows[i] = { ...rows[i], ...patch } },
  }
  const res = savePlannerPlan(store as never, plan, { newId: uuid, snapshot: snapshot as MapContext['snapshot'] }, { name: 'P' })
  expect(res.ok).toBe(true)
  return rows[0]
}

describe('a skipped answer stays unknown through the stored plan and its summary', () => {
  test('everyday answers left open: the plan says everyday is unknown, and so does its summary', () => {
    const plan = saved(profile({ answered: without('food.groceries', 'transport.any', 'personal.any', 'lifestyle') }))
    expect(plan.planner?.unknownBlocks).toEqual(['everyday'])
    const s = summarizePlan(plan, 20000, 'EGP', {})
    expect(s.everyday).toBe(0)
    expect(knownFloor(s, 'everyday')).toBeNull()
    expect(s.unknownEveryday).toBe(true)
    expect(s.unknownAny).toBe(true)
  })

  test('one everyday question answered with an amount, another still open: the block is still partly unknown', () => {
    const plan = saved(profile({ answered: without('lifestyle'), spend: [food] }))
    const s = summarizePlan(plan, 20000, 'EGP', {})
    expect(s.everyday).toBeGreaterThan(0)
    expect(s.unknownEveryday).toBe(true)
    // Device round 5: the Activate sheet shows what it does know as a floor, not "Not known yet" on both sides.
    expect(knownFloor(s, 'everyday')).toBe(s.everyday)
    expect(knownFloor(s, 'savingsRate')).toBeNull()
    expect(knownFloor(s, 'extraPayoff')).toBeNull()
  })

  test('answered with an amount, or answered "none" (a real zero): known', () => {
    for (const p of [profile({ spend: [food] }), profile()]) {
      const plan = saved(p)
      expect(plan.planner?.unknownBlocks).toBeUndefined()
      const s = summarizePlan(plan, 20000, 'EGP', {})
      expect(s.unknownEveryday).toBe(false)
      expect(s.unknownAny).toBe(false)
    }
  })

  test('a block other than everyday left open makes the rate unknown but not the everyday figure', () => {
    const rent = { id: 'sp.rent', cat: 'housing.rent', value: E(5000), cadence: { type: 'monthly', day: 1 }, prov: conf }
    const s = summarizePlan(saved(profile({ housing: { status: 'rent' }, spend: [rent, food], answered: without('utilities.bills') })), 20000, 'EGP', {})
    expect(s.unknownEveryday).toBe(false)
    expect(s.unknownAny).toBe(true)
  })

  test('a plan changed after approval no longer stands on what the builder did not know', () => {
    const plan = saved(profile({ answered: without('food.groceries') }))
    expect(summarizePlan(plan, 20000, 'EGP', {}).unknownEveryday).toBe(true)
    const edited = { ...plan, planner: { ...plan.planner!, edited: true } }
    const s = summarizePlan(edited, 20000, 'EGP', {})
    expect(s.unknownEveryday).toBe(false)
    expect(s.unknownAny).toBe(false)
  })

  test('survives the write path and the sync read: the stored row carries the unknown block back', () => {
    const plan = saved(profile({ answered: without('food.groceries') }))
    const row = budgetPlanToRow(plan, 'u')
    const stamp = { created_at: '2026-12-01T00:00:00Z', updated_at: '2026-12-01T00:00:00Z', deleted_at: null }
    const back = assembleBudgetPlan({
      plan: JSON.parse(JSON.stringify({ ...row, ...stamp, household: null, buddgy_flow: null, buddgy_guided_complete: false })),
      categories: plan.categories.map((c, i) => ({ ...budgetCategoryToRow(c, 'p', 'u', i, 'EGP'), ...stamp })) as never,
      subcategories: [],
    })
    expect(back.planner?.unknownBlocks).toEqual(['everyday'])
    expect(summarizePlan(back, 20000, 'EGP', {}).unknownEveryday).toBe(true)
  })

  test('a plan the builder did not make (no planner meta) is never unknown', () => {
    const plan = saved(profile({ answered: without('food.groceries') }))
    const s = summarizePlan({ ...plan, planner: null }, 20000, 'EGP', {})
    expect(s.unknownEveryday).toBe(false)
    expect(s.unknownAny).toBe(false)
  })
})

describe('the Activate rows', () => {
  const known = { unknownEveryday: false, unknownAny: false }
  const everyday = { unknownEveryday: true, unknownAny: true }
  const bills = { unknownEveryday: false, unknownAny: true }
  test.each([
    ['everyday unknown: all three rows', everyday, ['savingsRate', 'everyday', 'extraPayoff']],
    ['bills unknown: the rate and the payoff, not everyday', bills, ['savingsRate', 'extraPayoff']],
    ['nothing unknown', known, []],
  ] as const)('%s', (_name, side, rows) => {
    expect((['savingsRate', 'everyday', 'extraPayoff'] as const).filter((r) => rowUnknown(side, r))).toEqual(rows)
  })
  test('no summary is not unknown', () => {
    expect(rowUnknown(null, 'everyday')).toBe(false)
  })
})

describe('unknownBlocks reads only questions whose answer is an amount in a block', () => {
  test.each([
    [[{ id: 'food.groceries' }], ['everyday']],
    [[{ id: 'transport.any' }, { id: 'lifestyle' }, { id: 'car.fuel' }], ['everyday']],
    [[{ id: 'utilities.bills' }, { id: 'housing.cost' }], ['bills']],
    [[{ id: 'debts.any' }, { id: 'subs.any' }, { id: 'food.groceries' }], ['debts', 'everyday', 'subscriptions'].sort()],
    [[{ id: 'plausible:spend.food' }, { id: 'estimate.confirm:x' }, { id: 'schedule.check:y' }, { id: 'due:x' }, { id: 'card:c1' }, { id: 'card.inFull:k' }, { id: 'card.due:k' }, { id: 'debt.apr:d' }, { id: 'goal.when:g' }, { id: 'goal.price:g' }, { id: 'income.slowTogether' }], []],
    [[{ id: 'mentioned:r1', domain: 'household' }, { id: 'schedule:s1', domain: 'income' }, { id: 'event.details:baby', domain: 'irregular' }], ['bills', 'everyday', 'income']],
    [[{ id: 'goals.any' }, { id: 'goal.details:g1' }], ['goals']],
    [[{ id: 'savings.any' }, { id: 'account.overdraft:a' }], ['safety']],
    [[{ id: 'income.net:i' }, { id: 'income.low:i' }], ['income']],
    [[{ id: 'debt.payment:d' }, { id: 'card.balance:k' }], ['debts']],
    [[], []],
  ])('%j', (qs, want) => {
    expect(unknownBlocks(qs as Loose[])).toEqual(want)
  })

  test('unknownBlocksOf: a plan with no planner meta, or an edited one, has none', () => {
    expect(unknownBlocksOf({ planner: null })).toEqual([])
    expect(unknownBlocksOf({})).toEqual([])
    expect(unknownBlocksOf({ planner: { unknownBlocks: ['bills'], edited: true } })).toEqual([])
    expect(unknownBlocksOf({ planner: { unknownBlocks: ['bills'] } })).toEqual(['bills'])
  })
})

describe('a plan typed by hand (Blank) has no skipped questions', () => {
  test('open questions are not gaps when typedByHand is set', () => {
    const { snapshot, plan } = buildOn(profile({ answered: without('food.groceries', 'lifestyle') }))
    const ctx = { newId: uuid, snapshot: snapshot as MapContext['snapshot'] }
    expect(toBudgetPlan(plan, ctx).fields.planner?.unknownBlocks).toEqual(['everyday'])
    expect(toBudgetPlan(plan, { ...ctx, typedByHand: true }).fields.planner?.unknownBlocks).toBeUndefined()
  })
})

describe('every kind of skippable answer stays unknown on the stored plan, its summary and the Activate rows', () => {
  const rent = { id: 'sp.rent', cat: 'housing.rent', value: E(5000), cadence: { type: 'monthly', day: 1 }, prov: conf }
  const kinds: [string, Loose, string][] = [
    ['income', { incomes: [] }, 'income'],
    ['income net', { incomes: [{ id: 'inc', label: 'Salary', value: E(20000), cadence: { type: 'monthly', day: 27 }, stability: 'fixed', prov: conf }] }, 'income'],
    ['debts', { answered: without('debts.any') }, 'debts'],
    ['subscriptions', { answered: without('subs.any') }, 'subscriptions'],
    ['savings', { answered: without('savings.any') }, 'safety'],
    ['accounts (overdraft limit)', { accounts: [{ id: 'acc', label: 'Bank', role: 'spending', balance: E(-200), prov: conf }] }, 'safety'],
    ['goals', { answered: without('goals.any') }, 'goals'],
    ['goal details', { goals: [{ id: 'g1', label: 'Trip', prov: conf }] }, 'goals'],
    ['bills', { housing: { status: 'rent' }, spend: [rent, food], answered: without('utilities.bills') }, 'bills'],
    ['family support', { answered: without('support.family') }, 'bills'],
    ['credit card details', { cards: [{ id: 'k1', type: 'credit', label: 'Visa', prov: conf }] }, 'debts'],
  ]
  test.each(kinds)('%s', (_name, over, block) => {
    const plan = saved(profile(over))
    expect(plan.planner?.unknownBlocks).toContain(block)
    const s = summarizePlan(plan, 20000, 'EGP', {})
    expect(s.unknownAny).toBe(true)
    expect(rowUnknown(s, 'savingsRate')).toBe(true)
    expect(rowUnknown(s, 'extraPayoff')).toBe(true)
    expect(rowUnknown(s, 'everyday')).toBe(block === 'everyday')
  })
})
