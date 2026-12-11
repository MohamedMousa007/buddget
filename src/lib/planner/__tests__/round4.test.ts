// Android round 4 (dev b86715b3), the Budget Builder's money findings, on the shape the device user had: the app's own
// records (salary 5,500, a card, money owed to family, an instalment with no payment yet) read through `fromStore`,
// and answers written through the flow's own write path (`saveFields`, `setPrefs`), never hand-made plan objects.
import { describe, expect, test } from 'vitest'
import type { PlannerAnswer } from '@/lib/store/types'
import { makePlannerWords } from '@/lib/i18n/planner/plannerWords'
import { budgetPageCopyAr, budgetPageCopyEn } from '@/lib/i18n/budgetPage/pageCopy'
import { duplicatePlanExtras } from '@/lib/budget/duplicatePlan'
import { SNAPSHOT } from '../__fixtures__/snapshot'
import { buildPlan } from '../engine/plan'
import { fromStore, type BuilderAnswer, type PlannerRecords } from '../profile/fromStore'
import type { AnswerStore } from '../profile/confirmAnswer'
import { saveFields, setPrefs } from '../flow/answers'
import { initialDraft, skipQuestion, stepDone } from '../flow/draft'
import { freshOf } from '../flow/queue'
import { heldLinesOf } from '../blank/lines'
import { holdOf, movesOf } from '../review/choices'
import { debtOrderOf, helpOf } from '../review/help'
import { headlineOf } from '../review/text'
import { toBudgetPlan } from '../toBudgetPlan'
import type { Loose } from '../types'

const AT = '2026-12-09'
const S1 = {
  id: 's1',
  profile: { country: 'EG', currency: 'EGP', financialProfile: { housing: 'rent' } },
  paymentMethods: [
    { id: 'pm.bank', name: 'Bank', type: 'bank_account', currency: 'EGP', balance: 12000 },
    { id: 'pm.qnb', name: 'QNB card', type: 'credit_card', currency: 'EGP' },
  ],
  incomeSources: [{ id: 'inc.sal', name: 'Salary', amount: 5500, currency: 'EGP', recurringFrequency: 'monthly', dayOfMonth: 25, nextPayday: '2026-12-25', paymentMethodId: 'pm.bank' }],
  subscriptions: [], savingsAccounts: [], holdings: [],
  debts: [
    { id: 'd.qnb', name: 'QNB credit card', debtType: 'credit_card', direction: 'i_owe', currency: 'EGP', balance: 8420, linkedPaymentMethodId: 'pm.qnb' },
    { id: 'd.rent', name: 'Rent help', debtType: 'personal', direction: 'i_owe', personName: 'Ali', currency: 'EGP', balance: 3000 },
    { id: 'd.phone', name: 'Phone installment', debtType: 'installment', direction: 'i_owe', installmentProviderName: 'valU', currency: 'EGP', balance: 9000 },
  ],
  goals: [],
} as unknown as PlannerRecords

const ids = (() => { let n = 0; return () => `00000000-0000-4000-8000-${String(++n).padStart(12, '0')}` })()
let tick = 0
const deps = { newId: ids, now: () => new Date(Date.UTC(2026, 11, 9, 0, 0, ++tick)) }
function memory(): AnswerStore {
  const store: AnswerStore = {
    plannerAnswers: [],
    writePlannerAnswer: (a: PlannerAnswer, supersede) => { store.plannerAnswers = [...store.plannerAnswers.filter((x) => !supersede.includes(x.id)), a] },
  }
  return store
}
const answersOf = (s: AnswerStore): BuilderAnswer[] => s.plannerAnswers.map((a) => ({ q: a.q, ...(a.body as object) }))
const read = (s: AnswerStore) => fromStore(S1, { at: AT, builder: { answers: answersOf(s) } })
const planOf = (s: AnswerStore): Loose => buildPlan(read(s).profile, SNAPSHOT, { asOf: AT })

/** Answers the open question `id` the way the question screen does: the question taken from the plan, typed values as strings. */
function answer(s: AnswerStore, id: string, form: Record<string, string>) {
  const q = planOf(s).questions.find((x: Loose) => x.id === id)
  expect(q, `${id} is open`).toBeTruthy()
  const out = saveFields(s, read(s).profile, q, form, AT, deps)
  expect(out).toEqual({ ok: true })
}

/** The device user in a deficit: rent 5,000, the card's 800 a month and food 3,000 against 5,500 coming in. */
function deficit(intent: 'save' | 'debt' | null = 'debt'): AnswerStore {
  const s = memory()
  if (intent) setPrefs(s, { intent }, deps)
  answer(s, 'housing.cost', { amount: '5000', day: '1' })
  answer(s, 'debt.payment:pm.qnb', { amount: '800', day: '5' })
  answer(s, 'food.groceries', { amount: '3000' })
  return s
}

const en = makePlannerWords('en')
const ar = makePlannerWords('ar')

describe('P1 move amounts are real monthly figures', () => {
  const plan = planOf(deficit())
  test('the deficit plan is short', () => expect(plan.status).toBe('shortfall'))
  test('no "keep back" is more than the next pay period is short, nor more than the cash there is', () => {
    const periods = plan.cashflow.periods as Loose[]
    for (const m of movesOf(plan).filter((x) => x.kind === 'hold')) {
      const i = periods.findIndex((p) => p.start === m.date)
      const next = periods[i + 1]
      const gap = next ? Math.max(0, next.dueTotal + next.spread - next.income - (next.repaid ?? 0)) : Infinity
      expect(m.amount).toBeLessThanOrEqual(gap)
      expect(m.amount).toBeLessThanOrEqual(Math.max(0, periods[i].endBalance))
      expect(m.amount).toBeLessThan(plan.alloc.income)
    }
  })
  test('the pay dates sheet reads the same bounded figure', () => {
    const periods = plan.cashflow.periods as Loose[]
    expect(periods.some((p) => p.holdForNext > plan.alloc.income)).toBe(true)
    periods.forEach((p, i) => expect(holdOf(periods, i, true)).toBeLessThan(plan.alloc.income))
  })
  test('a covered plan keeps its hold where it is already within bounds', () => {
    const periods = [{ start: 'a', holdForNext: 1000, endBalance: 5000 }, { start: 'b', dueTotal: 3000, spread: 500, income: 2000, repaid: 0, holdForNext: 0, endBalance: 0 }]
    expect(holdOf(periods, 0, false)).toBe(1000)
    expect(holdOf(periods, 1, false)).toBe(0)
  })
  test('a month that is not short keeps the whole chained hold: rent two pays away is still held from this one', () => {
    const periods = [
      { start: 'a', holdForNext: 1200000, endBalance: 1500000 },
      { start: 'b', dueTotal: 0, spread: 300000, income: 100000, holdForNext: 1000000, endBalance: 1000000 },
      { start: 'c', dueTotal: 800000, spread: 300000, income: 100000, holdForNext: 0, endBalance: 0 },
    ]
    expect(holdOf(periods, 0, false)).toBe(1200000)
    expect(holdOf(periods, 0, true)).toBe(200000)
  })
})

describe('P1 a deficit review promises only what it shows', () => {
  const plan = planOf(deficit())
  test('several debts with a balance are put in the proposed order (D44), with their dates', () => {
    const order = debtOrderOf(plan)
    expect(order.length).toBeGreaterThanOrEqual(2)
    expect(order.map((d) => d.id)).toEqual((plan.debts.proposedOrder as string[]).filter((id) => order.some((d) => d.id === id)))
  })
  test('the headline says "what would help" only when something below helps', () => {
    const h = helpOf(plan, [], {})
    const text = headlineOf(en, plan).text
    if (h.any) expect(text).toContain('what would help')
    else expect(text).not.toContain('what would help')
  })
  test('with one debt and nothing to trim or rank, the promise is not made (en and ar)', () => {
    const s = memory()
    answer(s, 'housing.cost', { amount: '5000', day: '1' })
    answer(s, 'debt.payment:pm.qnb', { amount: '800', day: '5' })
    answer(s, 'food.groceries', { amount: '3000' })
    const one: Loose = { ...S1, debts: [S1.debts[0]] }
    const p: Loose = buildPlan(fromStore(one, { at: AT, builder: { answers: answersOf(s) } }).profile, SNAPSHOT, { asOf: AT })
    expect(p.status).toBe('shortfall')
    expect(helpOf(p, [], {}).any).toBe(false)
    expect(headlineOf(en, p).text).not.toContain('what would help')
    expect(headlineOf(ar, p).text).not.toContain('ما قد يساعد')
  })
})

describe('P1 the food answer reaches the plan in both starts', () => {
  for (const intent of ['save', 'debt'] as const) {
    test(`${intent}: food 3,000 is a line, the short figure moves and the question closes`, () => {
      const s = memory()
      setPrefs(s, { intent }, deps)
      answer(s, 'housing.cost', { amount: '5000', day: '1' })
      answer(s, 'debt.payment:pm.qnb', { amount: '800', day: '5' })
      const before = planOf(s)
      answer(s, 'food.groceries', { amount: '3000' })
      const after = planOf(s)
      expect(read(s).results.every((r) => r.result === 'applied')).toBe(true)
      expect(after.alloc.lines.find((l: Loose) => String(l.id).startsWith('spend.food.groceries'))?.want).toBe(300000)
      expect(after.alloc.shortfall - before.alloc.shortfall).toBe(300000)
      expect(after.questions.some((q: Loose) => q.id === 'food.groceries')).toBe(false)
      expect(after.questions.length).toBe(before.questions.length - 1)
    })
  }
})

describe('P2 Blank: what is planned is what is listed', () => {
  test('the card payment counted in the total is listed too, and the list adds up to the total', () => {
    const s = deficit(null)
    const { profile } = read(s)
    const plan = planOf(s)
    const lines = heldLinesOf(profile, new Set(), plan)
    const planned = (plan.alloc.lines as Loose[]).filter((l) => ['spend', 'known', 'debt_min', 'commitment'].includes(l.kind)).reduce((t, l) => t + l.want, 0)
    expect(lines.some((l) => /QNB/.test(String(l.label)))).toBe(true)
    expect(Math.round(lines.reduce((t, l) => t + l.amt * 100, 0))).toBe(planned)
  })
})

describe('P2 a copied plan is measured against income now', () => {
  test('a plan the builder made keeps no income of its own when copied', () => {
    const plan = planOf(deficit())
    const mapped = toBudgetPlan(plan, { newId: ids, snapshot: SNAPSHOT, prior: null })
    expect(mapped.fields.incomeOverride).toBe(5500)
    const source = { ...mapped.fields, incomeOverride: 9000, household: null, categories: mapped.categories } as Loose
    expect(duplicatePlanExtras(source).incomeOverride ?? null).toBe(null)
  })
  test('a plan whose income the person set by hand keeps it', () => {
    expect(duplicatePlanExtras({ incomeOverride: 9000, household: null, rationale: null, planner: null } as Loose).incomeOverride).toBe(9000)
  })
})

describe('P2 a plan is named from its start and month', () => {
  test('en and ar, one per start', () => {
    expect(budgetPageCopyEn.planNames.built('save', '2026-12-09')).toBe('Save more · December 2026')
    expect(budgetPageCopyEn.planNames.built('debt', '2027-01-02')).toBe('Get out of debt · January 2027')
    expect(budgetPageCopyEn.planNames.built(null, '2026-12-09')).toBe('My own budget · December 2026')
    expect(budgetPageCopyAr.planNames.built('save', '2026-12-09')).toBe('ادخار أكثر · ديسمبر 2026')
    expect(new Set((['save', 'goal', 'debt', null] as const).map((x) => budgetPageCopyEn.planNames.built(x, '2026-12-09'))).size).toBe(4)
  })
})

describe('P2 everyday spending is asked once', () => {
  const plan = planOf(deficit())
  const twins = ['personal.any', 'lifestyle']
  test('both are open questions in the engine', () => {
    for (const id of twins) expect(plan.questions.some((q: Loose) => q.id === id)).toBe(true)
  })
  for (const how of ['skip', 'none'] as const) {
    test(`after one is ${how === 'skip' ? 'skipped' : 'answered none'}, the other is not asked in the same pass`, () => {
      const first = freshOf(plan.questions, {}).find((q) => twins.includes(q.id))!
      const d = how === 'skip' ? skipQuestion(initialDraft(null, 0), first.id, 'everyday') : stepDone(initialDraft(null, 0), { q: first.id, topic: 'everyday', how: 'none' })
      const other = twins.find((x) => x !== first.id)!
      expect(freshOf(plan.questions, d.skip, d.trail).some((q) => q.id === other)).toBe(false)
    })
  }
})
