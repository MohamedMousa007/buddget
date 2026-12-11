import { describe, expect, it } from 'vitest'
import type { Debt } from '@/lib/store/types'
import { debtFromRow, debtToRow } from '@/lib/supabase/remote/mappers/debtMapper'
import { EMPTY_PLAN_DRAFT, aprOutOfRange, debtPlanPatch, parseOptionalNumber, personLender, planDraftOfDebt, type DebtPlanDraft } from './planFields'

const draft = (o: Partial<DebtPlanDraft>): DebtPlanDraft => ({ ...EMPTY_PLAN_DRAFT, ...o })
const base = { id: 'd', name: 'Visa', person: 'Bank', startingBalance: 5000, currency: 'EGP', createdAt: '2026-01-01T00:00:00.000Z' } as unknown as Debt

describe('parseOptionalNumber', () => {
  it('keeps 0, nulls empty and unreadable', () => {
    expect(parseOptionalNumber('0')).toBe(0)
    expect(parseOptionalNumber('')).toBeNull()
    expect(parseOptionalNumber('  ')).toBeNull()
    expect(parseOptionalNumber('abc')).toBeNull()
    expect(parseOptionalNumber('1,250.5')).toBe(1250.5)
  })
})

describe('debtPlanPatch', () => {
  it('a typed 0% rate is 0, an empty one is null', () => {
    expect(debtPlanPatch('installment', draft({ apr: '0' })).apr).toBe(0)
    expect(debtPlanPatch('installment', draft({ apr: '' })).apr).toBeNull()
  })

  it('a rate outside 0 to 200 is never written (the column check would reject the row) and is flagged', () => {
    expect(aprOutOfRange('201')).toBe(true)
    expect(aprOutOfRange('-1')).toBe(true)
    expect(aprOutOfRange('200')).toBe(false)
    expect(aprOutOfRange('')).toBe(false)
    expect(debtPlanPatch('installment', draft({ apr: '201' })).apr).toBeNull()
  })

  it('the rate type needs a rate', () => {
    expect(debtPlanPatch('borrow', draft({ apr: '12', rateType: 'flat' }), { direction: 'i_owe' }).rateType).toBe('flat')
    expect(debtPlanPatch('borrow', draft({ apr: '', rateType: 'flat' }), { direction: 'i_owe' }).rateType).toBeNull()
  })

  it('borrow: one patch carries rate, standing, schedule, expected date, payment and due day', () => {
    const p = debtPlanPatch('borrow', draft({ apr: '18', rateType: 'reducing', standing: 'legal', agreed: true, expectedBy: '2027-05-01', payment: '1,500', dueDay: 5 }), { direction: 'i_owe', family: true })
    expect(p).toEqual({ apr: 18, rateType: 'reducing', standing: 'legal', repaymentAgreed: true, expectedBy: '2027-05-01', installmentAmount: 1500, paymentDueDay: 5 })
  })

  it('the lender is a person (the agreed schedule is asked) for the family tile too, not only after "Person" is picked (device round 4, P4)', () => {
    expect(personLender('i_owe', false)).toBe(true)
    expect(personLender('i_owe', true)).toBe(false)
    expect(personLender('they_owe', false)).toBe(false)
  })

  it('borrow: a bank lender is never "agreed"; money lent writes no payment or due day', () => {
    expect(debtPlanPatch('borrow', draft({ agreed: true }), { direction: 'i_owe', family: false }).repaymentAgreed).toBeNull()
    const lent = debtPlanPatch('borrow', draft({ payment: '900', dueDay: 3, expectedBy: '2027-01-01' }), { direction: 'they_owe' })
    expect(lent).not.toHaveProperty('installmentAmount')
    expect(lent).not.toHaveProperty('paymentDueDay')
    expect(lent.expectedBy).toBe('2027-01-01')
  })

  it('borrow: an empty or 0 payment and an empty due day clear the stored schedule (keys present, undefined)', () => {
    for (const payment of ['', '0']) {
      const p = debtPlanPatch('borrow', draft({ payment }), { direction: 'i_owe' })
      expect(p).toHaveProperty('installmentAmount', undefined)
      expect(p).toHaveProperty('paymentDueDay', undefined)
    }
  })

  it('borrow: a gold debt writes no payment or due day key', () => {
    const p = debtPlanPatch('borrow', draft({ payment: '5' }), { direction: 'i_owe', payment: false })
    expect(p).not.toHaveProperty('installmentAmount')
    expect(p).not.toHaveProperty('paymentDueDay')
  })

  it('installment: rate and standing only', () => {
    expect(Object.keys(debtPlanPatch('installment', draft({ apr: '5', standing: 'standard', payment: '10', dueDay: 3 }))).sort()).toEqual(['apr', 'rateType', 'standing'])
  })

  it('card: pays in full, payment, statement day and rate; 0 and null kept', () => {
    expect(debtPlanPatch('card', draft({ paysInFull: 'no', payment: '0', statementDay: 28, apr: '0' }))).toEqual({ apr: 0, paysInFull: 'no', cardPayment: 0, statementDay: 28 })
    expect(debtPlanPatch('card', draft({}))).toEqual({ apr: null, paysInFull: null, cardPayment: null, statementDay: null })
  })
})

describe('planDraftOfDebt', () => {
  it('a stored 0 shows as "0", a null as empty', () => {
    expect(planDraftOfDebt({ ...base, debtType: 'credit_card', apr: 0, cardPayment: 0, statementDay: null } as Debt)).toMatchObject({ apr: '0', payment: '0', statementDay: null })
    expect(planDraftOfDebt({ ...base, debtType: 'personal', apr: null } as Debt)).toMatchObject({ apr: '', payment: '', dueDay: null })
  })

  it('draft -> patch -> row -> debt -> draft is stable, 0 and null included', () => {
    for (const d of [draft({ apr: '0', paysInFull: 'yes', payment: '0', statementDay: 1 }), draft({})]) {
      const patch = debtPlanPatch('card', d)
      const stored = debtFromRow({ ...debtToRow({ ...base, debtType: 'credit_card', ...patch } as Debt, 'u'), user_id: 'u' } as never)
      expect(planDraftOfDebt(stored)).toMatchObject({ apr: d.apr, paysInFull: d.paysInFull, payment: d.payment, statementDay: d.statementDay })
    }
  })
})
