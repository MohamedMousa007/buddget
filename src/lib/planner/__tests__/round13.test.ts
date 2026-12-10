// iOS rounds 13 and 13b: suggestion chips that repeat an answer or name a car the person does not have.
import { describe, expect, test } from 'vitest'
import { specOf } from '../engine/fields'
import type { Loose } from '../types'

const suggestOf = (qid: string, profile: Loose): string[] => specOf({ id: qid }, { planCur: 'EGP', ...profile }).fields.find((f: Loose) => f.kind === 'list').suggest

describe('bills.other (13b finding 7): bills already answered are not offered again', () => {
  test('Electricity and Water answered: the other small bills offer only the rest', () => {
    const spend = [{ id: 's1', cat: 'utilities.electricity', label: 'Electricity' }, { id: 's2', cat: 'utilities.water', label: 'Water' }]
    expect(suggestOf('bills.other', { country: 'EG', spend })).toEqual(['Gas', 'Internet', 'Mobile'])
  })
  test('the first bills question still offers every bill', () => {
    expect(suggestOf('utilities.bills', { country: 'EG', spend: [] })).toEqual(['Electricity', 'Water', 'Gas', 'Internet', 'Mobile'])
  })
})

describe('irregular.any (13 finding 9, 13b finding 8): no car suggestion without a car or after its costs are entered', () => {
  test('no car: "Car tax and insurance" is not offered', () => {
    expect(suggestOf('irregular.any', { car: { owned: false } })).toEqual(['School fees', 'Holidays'])
    expect(suggestOf('irregular.any', { country: 'EG', car: { owned: false } })).toEqual(['School fees', 'Eid'])
  })
  test('a car whose licence and insurance were already asked: not offered again', () => {
    const spend = [{ id: 's1', cat: 'transport.car_insurance', value: { amt: 6000, cur: 'EGP' } }]
    expect(suggestOf('irregular.any', { car: { owned: true }, spend })).toEqual(['School fees', 'Holidays'])
  })
  test('a car with nothing entered for it yet: still offered', () => {
    expect(suggestOf('irregular.any', { car: { owned: true } })).toEqual(['School fees', 'Car tax and insurance', 'Holidays'])
  })
})

describe('savings.rate (13b finding 13): "I don\'t save" is a None tile', () => {
  test('the savings-rate question has a None answer, worded "I don\'t save"', async () => {
    const { noneTile } = await import('../flow/queue')
    const { makePlannerWords } = await import('@/lib/i18n/planner/plannerWords')
    const q = { id: 'savings.rate', ...specOf({ id: 'savings.rate' }, { planCur: 'EGP', country: 'EG' }) }
    expect(noneTile(q)).toBe(true)
    expect(makePlannerWords('en').t('none.savings.rate' as 'none.debts.any')).toBe("I don't save")
  })
})

describe('savings.rate None through the write path', () => {
  test('"I don\'t save" closes the question and changes no figure', async () => {
    const { S1, memory, deps, AT } = await import('./support/device')
    const { saveNone } = await import('../flow/answers')
    const app = { ...S1, debts: S1.debts.map((d: Loose) => (d.id === 'd.qnb' ? { ...d, apr: 30, rateType: 'reducing' } : d)) }
    const { buildPlan } = await import('../engine/plan')
    const { fromStore } = await import('../profile/fromStore')
    const { SNAPSHOT } = await import('../__fixtures__/snapshot')
    const s = memory()
    const plan = () => buildPlan(fromStore(app as never, { at: AT, builder: { answers: s.plannerAnswers.map((a) => ({ q: a.q, ...(a.body as object) })) } }).profile, SNAPSHOT, { asOf: AT })
    const before = plan()
    const q = before.questions.find((x: Loose) => x.id === 'savings.rate')
    expect(q, 'savings.rate is asked').toBeTruthy()
    expect(saveNone(s, fromStore(app as never, { at: AT }).profile, q, AT, deps)).toMatchObject({ ok: true })
    const after = plan()
    expect(after.questions.some((x: Loose) => x.id === 'savings.rate')).toBe(false)
    expect(after.alloc.lines).toEqual(before.alloc.lines)
    expect(after.status).toBe(before.status)
  })
})
