// S8: approval and editing through the real store. A plan edited by hand is marked, and a marked plan is never
// overwritten by a later save; the draft saved at approval equals the plan the person reviewed.
import { beforeEach, describe, expect, test } from 'vitest'
import { useFinanceStore } from '@/lib/store/useFinanceStore'
import { AT, STARTS } from '../../__fixtures__/appRecords'
import { fromStore } from '../../profile/fromStore'
import { savePlannerPlan } from '../../savePlan'
import type { Loose, Profile } from '../../types'
import { buildOn, uuid } from '../../__tests__/support/plans'
import { saveDebtOrder, saveTrims, heldPrefs } from '../prefs'

const store = () => useFinanceStore.getState()
const mohamed = () => fromStore(STARTS.mohamed, { at: AT }).profile as Profile
const planOf = (id: string) => store().budgetPlans.find((p) => p.id === id)!
const saveDraft = (planId?: string | null) => {
  const { snapshot, plan } = buildOn(mohamed())
  return { plan, result: savePlannerPlan(store(), plan, { newId: uuid, snapshot }, { name: 'My plan', planId }) }
}

beforeEach(() => useFinanceStore.setState({ budgetPlans: [], activeBudgetPlanId: null }))

describe('approval re-save', () => {
  test('the draft saved at approval holds the figures that were reviewed', () => {
    const first = saveDraft()
    if (!first.result.ok) throw new Error('save failed')
    const again = saveDraft(first.result.planId)
    expect(again.result).toMatchObject({ ok: true, wrote: false })
    const stored = planOf(first.result.planId)
    expect(stored.planner?.inputHash).toBe(again.plan.meta.inputHash)
    expect(stored.status).toBe('draft')
  })

  test('once approved (ready) the plan is not overwritten by a late save', () => {
    const first = saveDraft()
    if (!first.result.ok) throw new Error('save failed')
    store().updateBudgetPlan(first.result.planId, { status: 'ready' })
    expect(saveDraft(first.result.planId).result).toMatchObject({ ok: false, reason: 'blocked' })
  })
})

describe('editing a plan by hand marks it, through the store actions every edit uses', () => {
  const edits: [string, (planId: string, catId: string) => void][] = [
    ['updatePlanCategory', (id, c) => store().updatePlanCategory(id, c, { amount: 1 })],
    ['deletePlanCategory', (id, c) => store().deletePlanCategory(id, c)],
    ['addPlanCategory', (id) => void store().addPlanCategory(id, { name: 'Extra', icon: 'x', amount: 5 })],
    ['addPlanSubcategory', (id, c) => void store().addPlanSubcategory(id, c, { name: 'Sub', amount: 1 })],
    ['replaceBudgetPlanCategories', (id) => store().replaceBudgetPlanCategories(id, planOf(id).categories.slice(1))],
  ]
  for (const [name, edit] of edits) {
    test(`${name} marks it, and a later planner save is blocked`, () => {
      const first = saveDraft()
      if (!first.result.ok) throw new Error('save failed')
      const id = first.result.planId
      expect(planOf(id).planner?.edited).not.toBe(true)
      edit(id, planOf(id).categories[0].id)
      expect(planOf(id).planner?.edited).toBe(true)
      expect(saveDraft(id).result).toMatchObject({ ok: false, reason: 'blocked' })
    })
  }

  test('the planner own saves never mark it, however many times it re-saves', () => {
    const first = saveDraft()
    if (!first.result.ok) throw new Error('save failed')
    saveDraft(first.result.planId)
    saveDraft(first.result.planId)
    expect(planOf(first.result.planId).planner?.edited).not.toBe(true)
  })

  test('a plan that was never a planner plan is left alone', () => {
    const id = store().addBudgetPlan('Mine', { status: 'ready', origin: 'manual' })
    store().addPlanCategory(id, { name: 'Rent', icon: 'x', amount: 5 })
    expect(planOf(id).planner).toBeFalsy()
  })
})

describe('choices are held in the answers, one preferences row', () => {
  test('an order and trims survive each other, and an empty set removes the trims', () => {
    expect(saveDebtOrder(store(), ['b', 'a']).ok).toBe(true)
    expect(saveTrims(store(), { l1: 500 }).ok).toBe(true)
    const held = heldPrefs(store().plannerAnswers)
    expect(held.debtOrder).toEqual(['b', 'a'])
    expect(held.trims).toEqual({ l1: 500 })
    saveTrims(store(), {})
    const after = heldPrefs(store().plannerAnswers)
    expect(after.trims).toEqual({})
    expect(after.debtOrder).toEqual(['b', 'a'])
  })

  test('a trim of zero or a non-number is not held', () => {
    saveTrims(store(), { z: 0, n: 300 } as Loose)
    expect(heldPrefs(store().plannerAnswers).trims).toEqual({ n: 300 })
  })
})
