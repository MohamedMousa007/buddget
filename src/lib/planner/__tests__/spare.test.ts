// D48: spare money under an intent. The device user of Android round 6 (s2: 30,000 a month, a card with no card on file,
// a phone instalment and money owed to family), read through `fromStore`, answers written through the flow's own path.
import { describe, expect, test } from 'vitest'
import type { Loose } from '../types'
import { S1, S2, answerIn, deficit, deps, memory, planFor, surplus as device } from './support/device'
import { setPrefs } from '../flow/answers'
import type { PlannerRecords } from '../profile/fromStore'
import { heldPrefs, saveSpare } from '../review/prefs'
import { spareWhyNot } from '../review/text'
import { makePlannerWords } from '@/lib/i18n/planner/plannerWords'

const EGP = 100
const floor50 = (x: number) => Math.floor(x / (50 * EGP)) * 50 * EGP
const lineOf = (plan: Loose, id: string) => (plan.alloc.lines as Loose[]).find((l) => l.id === id)
const fundedOf = (plan: Loose, id: string) => lineOf(plan, id)?.funded ?? 0
const mustOf = (plan: Loose) => (plan.alloc.parts as Loose[]).filter((p) => ['needs', 'known', 'owed'].includes(p.tier)).reduce((t, p) => t + p.want, 0)

// The card's rate, answered, so D48 can size it (council rule 4: an unknown rate gets no amount).
const rated = (intent: 'debt' | 'save') => { const s = device(intent); answerIn(S2, s, 'debt.apr:d.qnb', { rate: '36' }); return s }

describe('D48 the device case (Android round 6, income 30,000)', () => {
  test('council rule 4: with the rate unknown, the card gets no amount, only a row asking for its rate', () => {
    const sp = planFor(S2, device('debt')).spare
    expect(sp.rows.map((r: Loose) => [r.id, r.amount, r.needsRate])).toEqual([['d.qnb', 0, true]])
    expect(sp.left).toBe(sp.free)
  })

  test('Get out of debt: the card gets about 7,900, its net cap rounded down to 50; the instalment and the family debt are not targets', () => {
    const plan = planFor(S2, rated('debt'))
    expect(plan.status).toBe('ok')
    const sp = plan.spare
    expect(sp).toBeTruthy()
    expect(sp.months).toBe(1)
    expect(sp.cushion).toBe(mustOf(plan))
    expect(sp.spare).toBe(sp.free - sp.cushion)
    expect(sp.rows.map((r: Loose) => r.id)).toEqual(['d.qnb'])
    const card = sp.rows[0]
    const debt = (plan.n.debts as Loose[]).find((d) => d.id === 'd.qnb')
    // Balance + one month's interest at 36% - the minimum - the pace already planned.
    const cap = debt.balance + Math.round(debt.balance * debt.r) - fundedOf(plan, 'd.qnb#min') - fundedOf(plan, 'd.qnb#extra')
    expect(card.cap).toBe(cap)
    expect(card.amount).toBe(floor50(cap))
    expect(card.amount).toBeGreaterThanOrEqual(7700 * EGP)
    expect(card.amount).toBeLessThanOrEqual(8100 * EGP)
    expect(card.estimated).toBe(false)
    expect(card.inUse).toBe(true)
    expect(card.accepted).toBe(false)
    expect(sp.left).toBe(sp.free - card.amount)
  })

  test('nothing moves without Accept: the plan is the plan without a proposal', () => {
    const plan = planFor(S2, device('debt'))
    expect(plan.alloc.free).toBe(plan.spare.free)
    expect(fundedOf(plan, 'd.qnb#extra')).toBe(0)
  })

  test('Save more gives a different plan: the spare goes to the full reserve, with the card compared beside it', () => {
    const debt = planFor(S2, device('debt')).spare
    const save = planFor(S2, device('save')).spare
    expect(save.rows.map((r: Loose) => r.id)).toEqual(['reserve.full'])
    expect(save.rows[0].amount).toBe(floor50(Math.min(save.spare, save.rows[0].cap)))
    expect(save.rows[0].amount).not.toBe(debt.rows[0].amount)
    expect(save.compare).toEqual(expect.objectContaining({ id: 'd.qnb', rate: null }))
    expect(debt.compare).toBeNull()
  })
})

describe('D48 no proposal outside status ok with an intent', () => {
  test('a shortfall gives no proposal', () => {
    const plan = planFor(S1, deficit('debt'))
    expect(plan.status).toBe('shortfall')
    expect(plan.spare).toBeNull()
  })
  test('Blank (no intent) gives no proposal', () => {
    expect(planFor(S2, device(null)).spare).toBeNull()
  })
  test('an open critical question (needs_info) gives no proposal', () => {
    const s = memory()
    setPrefs(s, { intent: 'debt' }, deps)
    const plan = planFor(S2, s)
    expect(plan.status).toBe('needs_info')
    expect(plan.spare).toBeNull()
  })
  test('nothing that can take extra: no rows, and the reason', () => {
    const app = { ...S2, debts: S2.debts.filter((d) => d.id !== 'd.qnb') } as unknown as PlannerRecords
    const s = memory()
    setPrefs(s, { intent: 'debt' }, deps)
    answerIn(app, s, 'housing.cost', { amount: '5000', day: '1' })
    answerIn(app, s, 'food.groceries', { amount: '3000' })
    answerIn(app, s, 'debt.payment:d.phone', { amount: '1000', day: '10' })
    const plan = planFor(app, s)
    expect(plan.status).toBe('ok')
    expect(plan.spare.rows).toEqual([])
    expect(plan.spare.reason).toBe('no_target')
  })
})

describe('D48 caps, rounding, rows and cushion', () => {
  test('a known rate: the cap nets out one month of interest, the minimum and the pace already planned', () => {
    const app = { ...S2, incomeSources: [{ ...S2.incomeSources[0], amount: 60000 }], debts: S2.debts.map((d) => (d.id === 'd.qnb' ? { ...d, balance: 20000 } : d)) } as unknown as PlannerRecords
    const s = device('debt', app)
    answerIn(app, s, 'debt.apr:d.qnb', { rate: '36' })
    const plan = planFor(app, s)
    expect(plan.status).toBe('ok')
    const debt = (plan.n.debts as Loose[]).find((d) => d.id === 'd.qnb')
    const pace = fundedOf(plan, 'd.qnb#extra')
    expect(pace).toBeGreaterThan(0)
    expect(fundedOf(plan, 'd.qnb#min')).toBe(60000)
    const row = plan.spare.rows.find((r: Loose) => r.id === 'd.qnb')
    expect(row.cap).toBe(debt.balance + Math.round(debt.balance * debt.r) - 60000 - pace)
    expect(row.amount).toBe(floor50(row.cap))
    expect(row.estimated).toBe(false)
  })

  test('income that varies keeps two months of needs and payments free', () => {
    const app = { ...S2, incomeSources: [{ ...S2.incomeSources[0], amount: 40000, irregular: true }] } as unknown as PlannerRecords
    const s = device('debt', app)
    answerIn(app, s, 'income.low:inc.sal', { amount: '32000' })
    const plan = planFor(app, s)
    expect(plan.status).toBe('ok')
    expect(plan.spare.months).toBe(2)
    expect(plan.spare.cushion).toBe(2 * mustOf(plan))
    expect(plan.spare.spare).toBe(plan.spare.free - 2 * mustOf(plan))
  })

  test('at most three rows, each rounded down to 50, the rest left over', () => {
    const goals = [1, 2, 3].map((k) => ({ id: `g${k}`, name: `Goal ${k}`, targetAmount: 5000 + k * 333, targetDate: `2027-0${k + 2}-01`, currency: 'EGP' }))
    const app = { ...S2, incomeSources: [{ ...S2.incomeSources[0], amount: 200000 }], goals } as unknown as PlannerRecords
    const plan = planFor(app, device('save', app))
    expect(plan.status).toBe('ok')
    const sp = plan.spare
    expect(sp.rows.map((r: Loose) => r.id)).toEqual(['reserve.full', 'g1', 'g2'])
    for (const r of sp.rows) {
      expect(r.amount % (50 * EGP)).toBe(0)
      expect(r.amount).toBeLessThanOrEqual(r.cap)
      expect(r.amount).toBeGreaterThan(r.cap - 50 * EGP)
    }
    expect(sp.left).toBe(sp.free - sp.rows.reduce((t: number, r: Loose) => t + r.amount, 0))
    expect(planFor(app, device('save', app), { policy: { spareMaxRows: 1 } }).spare.rows).toHaveLength(1)
  })
})

describe('D48 accept and unaccept, through the answers', () => {
  test('accepting a row moves its amount each month; undoing it moves it back', () => {
    const s = rated('debt')
    const before = planFor(S2, s)
    const row = before.spare.rows[0]
    expect(saveSpare(s, { 'd.qnb': true })).toEqual({ ok: true })
    expect(heldPrefs(s.plannerAnswers).spare).toEqual({ 'd.qnb': true })
    const after = planFor(S2, s)
    expect(after.spare.rows[0]).toEqual(expect.objectContaining({ id: 'd.qnb', amount: row.amount, accepted: true }))
    expect(fundedOf(after, 'd.qnb#extra')).toBe(fundedOf(before, 'd.qnb#extra') + row.amount)
    expect(after.alloc.free).toBe(before.alloc.free - row.amount)
    expect(after.meta.inputHash).not.toBe(before.meta.inputHash)
    // The card clears sooner on the accepted plan.
    const when = (p: Loose) => (p.debts.perDebt as Loose[]).find((d) => d.id === 'd.qnb').date
    expect(when(after)).not.toBeNull()
    expect(when(before) === null || when(after) < when(before)).toBe(true)
    expect(saveSpare(s, {})).toEqual({ ok: true })
    expect(heldPrefs(s.plannerAnswers).spare).toEqual({})
    const undone = planFor(S2, s)
    expect(undone.alloc.free).toBe(before.alloc.free)
    expect(undone.meta.inputHash).toBe(before.meta.inputHash)
  })

  test('an acceptance for a target the intent does not propose moves nothing', () => {
    const s = device('save')
    const before = planFor(S2, s)
    saveSpare(s, { 'd.qnb': true })
    const after = planFor(S2, s)
    expect(after.alloc.free).toBe(before.alloc.free)
    expect(fundedOf(after, 'd.qnb#extra')).toBe(fundedOf(before, 'd.qnb#extra'))
  })

  test('accepting one row does not change the amount of another', () => {
    const goals = [1, 2].map((k) => ({ id: `g${k}`, name: `Goal ${k}`, targetAmount: 5000, targetDate: `2027-0${k + 2}-01`, currency: 'EGP' }))
    const app = { ...S2, incomeSources: [{ ...S2.incomeSources[0], amount: 200000 }], goals } as unknown as PlannerRecords
    const s = device('save', app)
    const rows = planFor(app, s).spare.rows
    saveSpare(s, { 'reserve.full': true })
    const after = planFor(app, s)
    expect(after.spare.rows.map((r: Loose) => [r.id, r.amount])).toEqual(rows.map((r: Loose) => [r.id, r.amount]))
    expect(fundedOf(after, 'g1')).toBe(fundedOf(planFor(app, device('save', app)), 'g1'))
    expect(fundedOf(after, 'reserve.full')).toBe(fundedOf(planFor(app, device('save', app)), 'reserve.full') + rows[0].amount)
  })
})

describe('D48 the gate holds for an acceptance too', () => {
  test('an accepted row moves nothing once the plan is no longer ok (a new debt with no payment)', () => {
    const s = rated('debt')
    saveSpare(s, { 'd.qnb': true })
    expect(fundedOf(planFor(S2, s), 'd.qnb#extra')).toBeGreaterThan(0)
    const app = { ...S2, debts: [...S2.debts, { id: 'd.bank', name: 'Bank debt', debtType: 'general', direction: 'i_owe', currency: 'EGP', balance: 50000 }] } as unknown as PlannerRecords
    const plan = planFor(app, s)
    expect(plan.status).not.toBe('ok')
    expect(plan.spare).toBeNull()
    expect((plan.alloc.lines as Loose[]).some((l) => l.spare)).toBe(false)
  })
})

describe('D48 Plan a big goal', () => {
  test('the chosen goal first, then the safety net', () => {
    const goals = [{ id: 'g.car', name: 'Car', targetAmount: 40000, targetDate: '2027-12-01', currency: 'EGP' }]
    const app = { ...S2, incomeSources: [{ ...S2.incomeSources[0], amount: 80000 }], goals } as unknown as PlannerRecords
    const plan = planFor(app, device('goal', app))
    expect(plan.status).toBe('ok')
    expect(plan.spare.rows.map((r: Loose) => r.id)).toEqual(['g.car', 'reserve.full'])
  })
})

// iOS round 9 (Get out of debt, 30,000 in, the card's monthly payment skipped): the card question stays open, so the plan
// needs an answer and no proposal is offered, while the card's pace line still shows. The review now says why in one line.
describe('why there is no proposal', () => {
  const en = makePlannerWords('en')
  const ar = makePlannerWords('ar')
  test('the card payment skipped: an open question, said in one line; answered, the proposal comes', () => {
    const s = memory()
    setPrefs(s, { intent: 'debt' }, deps)
    answerIn(S2, s, 'housing.cost', { amount: '5000', day: '1' })
    answerIn(S2, s, 'food.groceries', { amount: '3000' })
    answerIn(S2, s, 'debt.payment:d.phone', { amount: '1000', day: '10' })
    const open = planFor(S2, s)
    expect(open.status).toBe('needs_info')
    expect(open.spare ?? null).toBeNull()
    expect(spareWhyNot(en, open)).toBe('No suggestion for your spare money yet: answer the open question first.')
    expect(spareWhyNot(ar, open)).toMatch(/السؤال المفتوح/)
    answerIn(S2, s, 'debt.payment:d.qnb', { amount: '600', day: '5' })
    const done = planFor(S2, s)
    expect(done.status).toBe('ok')
    expect(done.spare.rows.map((r: Loose) => r.id)).toEqual(['d.qnb'])
    expect(spareWhyNot(en, done)).toBe('')
  })
  test('short month and Blank', () => {
    const short = planFor(S1, deficit('debt'))
    expect(short.spare ?? null).toBeNull()
    expect(short.status).toBe('shortfall')
    expect(spareWhyNot(en, short)).toBe('No suggestion for spare money: this month is short.')
    expect(spareWhyNot(en, planFor(S2, device(null)))).toBe('')
  })
  test('everything answered, but what is left is within the cushion', () => {
    const s = memory()
    setPrefs(s, { intent: 'debt' }, deps)
    answerIn(S2, s, 'housing.cost', { amount: '12000', day: '1' })
    answerIn(S2, s, 'food.groceries', { amount: '3000' })
    answerIn(S2, s, 'debt.payment:d.phone', { amount: '1000', day: '10' })
    answerIn(S2, s, 'debt.payment:d.qnb', { amount: '600', day: '5' })
    const p = planFor(S2, s)
    expect(p.status).toBe('ok')
    expect(p.alloc.free).toBeGreaterThan(0)
    expect(spareWhyNot(en, p)).toBe('No suggestion for spare money: what is left over stays as your cushion for surprises.')
  })
})
