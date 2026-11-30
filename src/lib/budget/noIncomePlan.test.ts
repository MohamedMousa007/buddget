import { describe, expect, it } from 'vitest'
import type { BudgetFacts } from '@/lib/budget/facts'
import type { BudgetPlan } from '@/lib/store/types'
import { applyAnswers } from '@/lib/budget/flow/toFacts'
import { engineDraft } from '@/lib/budget/studioPreview'
import { draftIncomeOverride, draftToCategories } from '@/lib/budget/draftToPlan'
import { BUDGET_BLOCKS, planIncome, planTotal } from '@/lib/budget/blocks'
import { buildPlanView, type PlanViewInput } from '@/lib/budget/planView'
import { canActivate, flaggedBlocks } from '@/lib/budget/reviewState'

const FACTS: BudgetFacts = {
  baseCurrency: 'EGP' as BudgetFacts['baseCurrency'], country: 'Egypt', monthlyIncome: 0, incomeStability: 'fixed', incomeFloor: null, household: 'solo', dependents: 0,
  supportsOthers: false, housing: null, rent: null, rentIncludesUtilities: false, lifestyle: 'balanced', foodFrequency: null, transportMode: null, hasCar: false,
  bills: [], subscriptionsMonthly: 0, subscriptionCount: 0, debts: [], goals: [], liquidSavings: 0, essentialsMonthly: null, emergencyTargetMonths: 3,
  zakatMonthly: 0, averages: {}, priorities: [], securityLean: 50, investInterest: false,
}

let n = 0
const newId = () => `l${++n}`

/** The plan the Studio saves from these answers, as the Review page sees it with no projected income. */
function saved(answers: Record<string, string | number | boolean | string[]>, projectedIncome = 0, withOverride = true) {
  const draft = engineDraft(applyAnswers(FACTS, answers, 'mixed'))
  const override = withOverride ? draftIncomeOverride(draft) : undefined
  const plan: BudgetPlan = {
    id: 'p', name: 'Plan', createdAt: '', categories: draftToCategories(draft, newId, 'EGP'),
    ...(override !== undefined ? { incomeOverride: override } : {}),
  }
  const input: PlanViewInput = {
    plan, mode: 'plan', base: 'EGP', rates: {}, now: new Date(2026, 10, 30), projectedIncome,
    cycle: { start: new Date(2026, 10, 1), dayOfCycle: 30, daysInCycle: 30 }, paydayDay: 1,
    spentByLine: {}, averageByLine: {}, monthsOverCapByLine: {}, unassignedSpend: 0,
    subscriptions: { extras: { items: [], next: null, charged: 0, total: 0, left: [], yearlySetAside: 0 }, monthly: 0 },
    debts: [], goals: [], safety: { liquid: 0, essentialsMonthly: 0, targetMonths: 3 },
  }
  return { draft, plan, view: buildPlanView(input) }
}

const allReviewed = { reviewed: new Set(BUDGET_BLOCKS), skipped: new Set<never>(), flagEmpty: false }

// ENG-21 path B: a spend-based plan (no income) must be measured against what it was sized on, so it can be activated.
describe('a plan built with no income', () => {
  const { draft, plan, view } = saved({ income: 0, housing: 'rent', rent: 3000, household: 'solo' })

  it('is sized on spending and carries that as its income', () => {
    expect(draft.basis).toBe('spend')
    expect(plan.incomeOverride).toBe(draft.income)
    expect(planIncome(plan, 0)).toBeGreaterThan(0)
    expect(Math.abs(planIncome(plan, 0) - planTotal(view.totals))).toBeLessThanOrEqual(1)
  })

  it('can be activated once its flags are cleared', () => {
    expect(canActivate(view, flaggedBlocks(plan, allReviewed))).toBe(true)
  })

  it('saved without that income it reads as over income and can never be activated (the bug)', () => {
    const bare = saved({ income: 0, housing: 'rent', rent: 3000, household: 'solo' }, 0, false)
    expect(canActivate(bare.view, flaggedBlocks(bare.plan, allReviewed))).toBe(false)
  })
})

describe('a plan built on income', () => {
  it('keeps no override and follows the projected income', () => {
    const { draft, plan } = saved({ income: 12000, incomeType: 'salary', housing: 'rent', rent: 3000, household: 'solo' }, 12000)
    expect(draft.basis).toBe('income')
    expect(draftIncomeOverride(draft)).toBeUndefined()
    expect(plan.incomeOverride).toBeUndefined()
  })
})
