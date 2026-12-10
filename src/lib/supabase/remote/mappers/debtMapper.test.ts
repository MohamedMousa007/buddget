import { describe, expect, it } from 'vitest'
import { debtFromRow, debtToRow } from '@/lib/supabase/remote/mappers/debtMapper'
import type { Debt } from '@/lib/store/types'

describe('debt mapper', () => {
  it('keeps the payoff goal and emoji across a sync round trip', () => {
    const goal = { targetDate: '2027-01-31', paymentFrequency: 'monthly' as const, calculatedAmount: 250 }
    const debt = { id: 'd', name: 'Car', person: 'Bank', startingBalance: 3000, currency: 'EGP', createdAt: '2026-01-01T00:00:00.000Z', goal, emoji: '🚗' } as unknown as Debt
    const back = debtFromRow({ ...debtToRow(debt, 'u'), user_id: 'u' } as never)
    expect(back.goal).toEqual(goal)
    expect(back.emoji).toBe('🚗')
  })

  it('keeps an installment default card across a round trip, and sends Cash or none as NULL', () => {
    const base = { id: 'd', name: 'iPhone', person: 'Installment', startingBalance: 30000, currency: 'EGP', createdAt: '2026-01-01T00:00:00.000Z', debtType: 'installment' } as unknown as Debt
    const pm = '0b8f2c1e-1111-4222-8333-944455556666'
    const row = debtToRow({ ...base, defaultPaymentMethodId: pm }, 'u')
    expect(row.default_payment_method_id).toBe(pm)
    expect(debtFromRow({ ...row, user_id: 'u' } as never).defaultPaymentMethodId).toBe(pm)
    expect(debtToRow(base, 'u').default_payment_method_id).toBeNull()
    expect(debtFromRow({ ...debtToRow(base, 'u'), user_id: 'u' } as never).defaultPaymentMethodId).toBeUndefined()
  })

  it('keeps an installment item type and its own icon across a round trip; an unknown type reads as unset', () => {
    const base = { id: 'd', name: 'Sofa', person: 'valU', startingBalance: 12000, currency: 'EGP', createdAt: '2026-01-01T00:00:00.000Z', debtType: 'installment' } as unknown as Debt
    const row = debtToRow({ ...base, installmentItemType: 'other', installmentItemIcon: 'gem' }, 'u')
    expect(row).toMatchObject({ installment_item_type: 'other', installment_item_icon: 'gem' })
    expect(debtFromRow({ ...row, user_id: 'u' } as never)).toMatchObject({ installmentItemType: 'other', installmentItemIcon: 'gem' })
    expect(debtFromRow({ ...debtToRow(base, 'u'), installment_item_type: 'boat', user_id: 'u' } as never).installmentItemType).toBeUndefined()
  })

  describe('Budget Builder fields (0383)', () => {
    const base = { id: 'd', name: 'Visa', person: 'Bank', startingBalance: 5000, currency: 'EGP', createdAt: '2026-01-01T00:00:00.000Z', debtType: 'credit_card' } as unknown as Debt
    const NEW_KEYS = ['apr', 'rate_type', 'standing', 'repayment_agreed', 'expected_by', 'pays_in_full', 'card_payment', 'statement_day']

    it('round trips every field', () => {
      const d: Debt = { ...base, apr: 36.5, rateType: 'reducing', standing: 'legal', repaymentAgreed: true, expectedBy: '2027-03-01', paysInFull: 'not_sure', cardPayment: 750, statementDay: 28 }
      const row = debtToRow(d, 'u')
      expect(row).toMatchObject({ apr: 36.5, rate_type: 'reducing', standing: 'legal', repayment_agreed: true, expected_by: '2027-03-01', pays_in_full: 'not_sure', card_payment: 750, statement_day: 28 })
      expect(debtFromRow({ ...row, user_id: 'u' } as never)).toMatchObject({ apr: 36.5, rateType: 'reducing', standing: 'legal', repaymentAgreed: true, expectedBy: '2027-03-01', paysInFull: 'not_sure', cardPayment: 750, statementDay: 28 })
    })

    it('keeps zero and false: a 0% rate and "no agreed schedule" are answers, not gaps', () => {
      const row = debtToRow({ ...base, apr: 0, repaymentAgreed: false, cardPayment: 0 }, 'u')
      expect([row.apr, row.repayment_agreed, row.card_payment]).toEqual([0, false, 0])
      expect(debtFromRow({ ...row, user_id: 'u' } as never)).toMatchObject({ apr: 0, repaymentAgreed: false, cardPayment: 0 })
    })

    it('keeps null as null on the way in, and a debt without the fields writes null (not known)', () => {
      const back = debtFromRow({ ...debtToRow(base, 'u'), user_id: 'u' } as never)
      for (const k of ['apr', 'rateType', 'standing', 'repaymentAgreed', 'expectedBy', 'paysInFull', 'cardPayment', 'statementDay'] as const) expect(back[k]).toBeNull()
      const row = debtToRow(base, 'u') as Record<string, unknown>
      for (const k of NEW_KEYS) expect(row[k]).toBeNull()
    })

    it('reads a row from before the migration (keys absent) as not known', () => {
      const legacy = { ...debtToRow(base, 'u'), user_id: 'u' } as Record<string, unknown>
      for (const k of NEW_KEYS) delete legacy[k]
      expect(debtFromRow(legacy as never)).toMatchObject({ apr: null, standing: null, statementDay: null })
    })

    it('every debt row has the same keys, so a bulk upsert never nulls a column for the debts that set it', () => {
      const withAll = debtToRow({ ...base, apr: 12, standing: 'priority' }, 'u')
      const bare = debtToRow(base, 'u')
      expect(Object.keys(bare).sort()).toEqual(Object.keys(withAll).sort())
    })
  })
})
