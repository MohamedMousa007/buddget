// Android round 5 (dev 11c606eb), the Budget Builder's logic findings, on the device user's own shape (support/device).
import { describe, expect, test } from 'vitest'
import { makePlannerWords } from '@/lib/i18n/planner/plannerWords'
import { budgetPageCopyAr, budgetPageCopyEn } from '@/lib/i18n/budgetPage/pageCopy'
import type { Loose } from '../types'
import { rankOrder } from '../review/choices'
import { debtOrderOf } from '../review/help'
import { heldPrefs, saveDebtOrder } from '../review/prefs'
import { cheerBody } from '../review/text'
import { AT, S1, answer, deficit, deps, memory, planOf } from './support/device'
import { setPrefs } from '../flow/answers'
import { fromStore, type PlannerRecords } from '../profile/fromStore'
import { loadGolden } from '../__fixtures__/golden'
import { SNAPSHOT } from '../__fixtures__/snapshot'
import { buildPlan } from '../engine/plan'

const en = makePlannerWords('en')
const ar = makePlannerWords('ar')

describe('P2 "When each debt is cleared" follows the order the person chose', () => {
  test('the confirmed ranking comes first, in its order; the rest keep the proposed order', () => {
    const s = deficit()
    answer(s, 'debt.payment:d.phone', { amount: '500', day: '10' })
    const before = planOf(s)
    const chosen = [...rankOrder(before, null)].reverse()
    expect(chosen.length).toBeGreaterThanOrEqual(2)
    expect(saveDebtOrder(s, chosen)).toEqual({ ok: true })
    const held = heldPrefs(s.plannerAnswers).debtOrder
    expect(held).toEqual(chosen)
    const plan = planOf(s)
    const shown = debtOrderOf(plan, held).map((d) => d.id)
    const ranked = chosen.filter((id) => shown.includes(id))
    expect(ranked.length).toBeGreaterThanOrEqual(2)
    expect(shown.slice(0, ranked.length)).toEqual(ranked)
    const rest = shown.slice(ranked.length)
    const proposed = (plan.debts.proposedOrder as string[]).filter((id) => rest.includes(id))
    expect(rest.filter((id) => proposed.includes(id))).toEqual(proposed)
  })
})

describe('P2 the first-plan cheer follows the real shortfall', () => {
  test('a plan short this month never says it covers everything (en and ar)', () => {
    const plan = planOf(deficit())
    expect(plan.status).toBe('shortfall')
    const amount = en.money(plan.alloc.shortfall, plan.cur)
    const body = cheerBody(en, plan)
    expect(body).not.toMatch(/covers everything/i)
    expect(body).toContain(amount)
    const bodyAr = cheerBody(ar, plan)
    expect(bodyAr).not.toBe(ar.t('cheer.body'))
    expect(bodyAr).toContain(ar.money(plan.alloc.shortfall, plan.cur))
  })
})

describe('P2 builder amounts read number then code, like the rest of the app', () => {
  test('the review figures', () => {
    expect(en.money(550000, 'EGP')).toBe('5,500 EGP')
    expect(en.money(-130000, 'EGP')).toBe('-1,300 EGP')
    expect(ar.money(550000, 'EGP')).toContain('5,500 EGP')
  })
  test('an engine sentence keeps its words and turns only its amounts (en and ar)', () => {
    const said: Loose[] = []
    const walk = (x: unknown): void => {
      if (!x || typeof x !== 'object') return
      const o = x as Loose
      if (typeof o.template === 'string' && o.params && Object.values(o.params).some((v) => /^[A-Z]{3} \d/.test(String(v)))) said.push(o)
      Object.values(o).forEach(walk)
    }
    // The golden personas' plans: the engine's own sentences, as it writes them.
    for (const c of loadGolden().cases.slice(0, 40)) walk(buildPlan(structuredClone(c.profile), SNAPSHOT, c.opts))
    expect(said.length).toBeGreaterThan(0)
    for (const k of said) for (const w of [en, ar]) expect(w.eng(k)).not.toMatch(/\b(?:EGP|USD) \d/)
    const k = { key: 'k', template: 'You pay {pa} a month on {pb}.', params: { pa: 'EGP 1,500', pb: 'QNB 4521' } }
    expect(en.eng(k)).toBe('You pay 1,500 EGP a month on QNB 4521.')
    // In Arabic the turned amount is isolated left to right, or the sentence would lay it out code first again.
    expect(ar.eng(k)).toContain('\u20661,500 EGP\u2069')
    expect(ar.eng(k)).not.toContain('\u2066QNB')
  })
})

describe('P2 a template draft is named like a finished plan, never "New budget"', () => {
  test('en and ar', () => {
    expect(budgetPageCopyEn.planNames.built('template', '2026-12-09')).toBe('Template · December 2026')
    expect(budgetPageCopyAr.planNames.built('template', '2026-12-09')).toBe('قالب · ديسمبر 2026')
    const all = (['save', 'goal', 'debt', 'template', null] as const).map((x) => budgetPageCopyEn.planNames.built(x, '2026-12-09'))
    expect(new Set(all).size).toBe(5)
    expect(all).not.toContain(budgetPageCopyEn.planNames.fresh)
  })
})

describe('iOS round 7: a credit card debt with no card on file is still in the plan', () => {
  test('the unlinked card debt is owed, with its balance', () => {
    const app = { ...S1, paymentMethods: S1.paymentMethods.filter((x) => x.id !== 'pm.qnb'), debts: S1.debts.map((d) => (d.id === 'd.qnb' ? { ...d, linkedPaymentMethodId: undefined, balance: 18000 } : d)) } as unknown as PlannerRecords
    const plan = buildPlan(fromStore(app, { at: AT }).profile, SNAPSHOT, { asOf: AT })
    const owed = plan.debts.perDebt as Loose[]
    const card = owed.find((d) => d.id === 'd.qnb')
    expect(card?.kind).toBe('credit_card')
    expect(card?.balance).toBe(1800000)
    expect(owed.filter((d) => ['d.qnb', 'd.rent', 'd.phone'].includes(d.id))).toHaveLength(3)
  })

  // The iOS user c: salary 8,000, a card owing 18,000 (no card on file), a car instalment 3,200 a month, 3,000 to family.
  const C = {
    ...S1,
    paymentMethods: S1.paymentMethods.filter((x) => x.id !== 'pm.qnb'),
    incomeSources: [{ ...S1.incomeSources[0], amount: 8000 }],
    debts: [
      { id: 'd.qnb', name: 'QNB', debtType: 'credit_card', direction: 'i_owe', currency: 'EGP', balance: 18000 },
      { id: 'd.car', name: 'Car loan', debtType: 'installment', direction: 'i_owe', currency: 'EGP', balance: 60000, installmentAmount: 3200, installmentFrequency: 'monthly' },
      { id: 'd.ahmed', name: 'Ahmed', debtType: 'personal', direction: 'i_owe', personName: 'Ahmed', currency: 'EGP', balance: 3000 },
    ],
  } as unknown as PlannerRecords
  const planFor = (intent: 'save' | 'debt') => {
    const s = memory()
    setPrefs(s, { intent }, deps)
    const answers = s.plannerAnswers.map((a) => ({ q: a.q, ...(a.body as object) }))
    return buildPlan(fromStore(C, { at: AT, builder: { answers } }).profile, SNAPSHOT, { asOf: AT })
  }
  test('the card is a costly debt, so "Get out of debt" shares money to it before the safety net and "Save more" after (document 24, 5.3)', () => {
    const at = (p: Loose, id: string) => (p.alloc.lines as Loose[]).findIndex((l) => l.id === id)
    const debt = planFor('debt')
    const save = planFor('save')
    expect(at(debt, 'd.qnb#extra')).toBeGreaterThanOrEqual(0)
    expect(at(debt, 'd.qnb#extra')).toBeLessThan(at(debt, 'reserve.full'))
    expect(at(save, 'reserve.full')).toBeGreaterThanOrEqual(0)
    expect(at(save, 'd.qnb#extra')).toBeGreaterThan(at(save, 'reserve.full'))
  })
})
