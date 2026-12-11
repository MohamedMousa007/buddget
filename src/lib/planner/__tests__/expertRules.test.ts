// The expert-review rules decided before launch (docs/product/financial-planner-discovery/DECISIONS-expert-review.md):
// (c) an unanswered plan-currency goal at least 7 whole months from its start rises with prices by default, labelled;
// (e) a varying income adds 3 reserve months, not 2. Records read through `fromStore`, answers written by the flow.
import { describe, expect, test } from 'vitest'
import { makePlannerWords } from '@/lib/i18n/planner/plannerWords'
import type { PlannerRecords } from '../profile/fromStore'
import { POLICY, reserveMonths } from '../policy'
import { whyOf } from '../review/text'
import type { Loose } from '../types'
import { buildPlan } from '../engine/plan'
import { SNAPSHOT } from '../__fixtures__/snapshot'
import { AT, answerIn, memory, planFor, readFor } from './support/device'

const EGP = 100
// The plan's day is 2026-12-09 (support/device AT).
const recordsWith = (goal: Loose, country = 'EG'): PlannerRecords => ({
  profile: { country, currency: 'EGP', financialProfile: { housing: 'rent' } },
  paymentMethods: [{ id: 'pm.bank', name: 'Current', type: 'bank_account', currency: 'EGP', balance: 8000 }],
  incomeSources: [{ id: 'inc.sal', name: 'Salary', amount: 45000, currency: 'EGP', recurringFrequency: 'monthly', dayOfMonth: 28, nextPayday: '2026-12-28', paymentMethodId: 'pm.bank' }],
  subscriptions: [], holdings: [], debts: [], savingsAccounts: [],
  goals: [{ id: 'g.1', name: 'Wedding', currency: 'EGP', targetAmount: 300000, ...goal }],
}) as unknown as PlannerRecords

const planOf = (goal: Loose, answers: Record<string, string> | null = null, country = 'EG') => {
  const app = recordsWith(goal, country)
  const s = memory()
  if (answers) answerIn(app, s, 'goal.indexed:g.1', answers)
  return planFor(app, s)
}
const g0 = (plan: Loose) => plan.n.goals[0]
const FIXED = { choice: 'The price is fixed' }
const RISES = { choice: 'It rises with prices' }

describe('(c) a goal rises with prices by default', () => {
  test('policy p0.5 holds the rule', () => {
    expect(POLICY.version).toBe('p0.5')
    expect(POLICY.indexDefaultMonths).toBe(7)
  })

  test('7 whole months away: planned rising at the base rate with its range, labelled as assumed, the question still open', () => {
    const plan = planOf({ targetDate: '2027-07-09' })
    expect(g0(plan)).toMatchObject({ months: 7, indexed: true, indexedBy: 'default', targetToday: 300000 * EGP })
    expect(g0(plan).target).toBeGreaterThan(300000 * EGP)
    expect(g0(plan).targetRange.low).toBeLessThan(g0(plan).target)
    expect(g0(plan).targetRange.high).toBeGreaterThan(g0(plan).target)
    const q = (plan.questions as Loose[]).find((x) => x.id === 'goal.indexed:g.1')
    expect(q).toBeTruthy()
    expect(q.critical).toBeFalsy()
  })

  test('6 whole months (the day before) stays at the typed price', () => {
    expect(g0(planOf({ targetDate: '2027-07-08' }))).toMatchObject({ months: 6, indexed: false, indexedBy: null, target: 300000 * EGP })
  })

  test('counted from the goal\'s start, so the default does not switch off as the deadline nears', () => {
    expect(g0(planOf({ targetDate: '2027-03-09', createdAt: '2026-01-15T09:00:00.000Z' }))).toMatchObject({ indexed: true, indexedBy: 'default' })
    // A start date after the plan's day is not trusted: counted from the plan's day.
    expect(g0(planOf({ targetDate: '2027-03-09', createdAt: '2027-01-15T09:00:00.000Z' }))).toMatchObject({ indexed: false })
  })

  test('the person\'s answer wins: fixed turns it off; rises keeps it, with no assumed label, even inside 7 months', () => {
    expect(g0(planOf({ targetDate: '2027-12-09' }, FIXED))).toMatchObject({ indexed: false, indexedBy: null, target: 300000 * EGP })
    expect(g0(planOf({ targetDate: '2027-03-09' }, RISES))).toMatchObject({ indexed: true, indexedBy: 'answer' })
    const def = g0(planOf({ targetDate: '2027-12-09' }))
    expect(g0(planOf({ targetDate: '2027-12-09' }, RISES))).toMatchObject({ indexedBy: 'answer', target: def.target })
  })

  test('a goal in another currency, a past deadline, or a plan currency that is not the country\'s own: no default', () => {
    expect(g0(planOf({ targetDate: '2028-01-09', currency: 'USD', targetAmount: 3000 }))).toMatchObject({ indexed: false })
    expect(planOf({ targetDate: '2026-11-01' }).n.goals[0]?.indexed ?? false).toBe(false)
    expect(g0(planOf({ targetDate: '2028-01-09' }, null, 'SA'))).toMatchObject({ indexed: false, indexedBy: null })
  })

  test('saved money above the risen target leaves nothing to pace', () => {
    expect(g0(planOf({ targetDate: '2027-12-09', manualCurrentAmount: 400000 }))).toMatchObject({ indexed: true, remaining: 0, pace: 0 })
  })

  test('saved between today\'s price and the risen target: only the gap is paced', () => {
    const g = g0(planOf({ targetDate: '2027-12-09', manualCurrentAmount: 320000 }))
    expect(g.indexedBy).toBe('default')
    expect(g.remaining).toBe(g.target - 320000 * EGP)
    expect(g.remaining).toBeGreaterThan(0)
  })

  test('no inflation in the snapshot: the typed price, no assumed label', () => {
    const app = recordsWith({ targetDate: '2027-12-09' })
    const plan = buildPlan(readFor(app, memory()).profile, { ...SNAPSHOT, inflation: null }, { asOf: AT }) as Loose
    expect(g0(plan)).toMatchObject({ indexed: false, indexedBy: null, target: 300000 * EGP })
  })

  test('deterministic: the same inputs and snapshot give the same plan', () => {
    const a = planOf({ targetDate: '2027-12-09' })
    const b = planOf({ targetDate: '2027-12-09' })
    expect(a.n.goals).toEqual(b.n.goals)
    expect(a.alloc.lines).toEqual(b.alloc.lines)
    expect(a.meta.policy).toBe('p0.5')
    expect(a.meta.inputHash).toBe(b.meta.inputHash)
  })

  test('the goal line gives today\'s price and says it is assumed until answered, in English and Arabic', () => {
    const why = (plan: Loose, lang: 'en' | 'ar') => whyOf(makePlannerWords(lang), (plan.alloc.lines as Loose[]).find((l) => l.kind === 'goal'), plan, plan.n.inflationRange)
    const plan = planOf({ targetDate: '2027-12-09' })
    expect(why(plan, 'en')).toContain("300,000 EGP in today's prices")
    expect(why(plan, 'en')).toContain('Assumed until you answer')
    expect(why(plan, 'ar')).toContain('بأسعار اليوم')
    expect(why(plan, 'ar')).toContain('تقدير حتى تجيب')
    expect(why(planOf({ targetDate: '2027-12-09' }, RISES), 'en')).not.toContain('Assumed until you answer')
  })
})

describe('(e) a varying income aims for 3 + 3 months', () => {
  test('varying income alone: 6; with a dependant and one earner: 8, under the cap of 9', () => {
    expect(reserveMonths({ incomes: [{ stability: 'variable' }] }, POLICY).months).toBe(6)
    expect(reserveMonths({ incomes: [{ stability: 'variable' }], household: { adults: 2, children: [{}] } }, POLICY).months).toBe(8)
  })
})
