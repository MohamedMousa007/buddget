// Samsung final check and Android recheck: the Debts tab's add and edit sheets had no "For your plan" section. Every
// borrow and instalment sheet now shows it, prefilled from the debt (`planDraftOfDebt`) and saved in the same write (`debtPlanPatch`, then
// the store's updateDebt), as useAddDebtSheet does.
import { beforeEach, describe, expect, it } from 'vitest'
import { useFinanceStore } from '@/lib/store/useFinanceStore'
import { debtPlanPatch, personLender, planDraftOfDebt } from '../planFields'

const s = () => useFinanceStore.getState()

describe('the Debts tab edit sheet carries the plan fields', () => {
  beforeEach(() => s().reset())

  it('a borrow added on the Debts tab saves its plan fields in the same write', () => {
    const plan = debtPlanPatch('borrow', { apr: '', rateType: null, standing: 'relational', agreed: true, expectedBy: '', payment: '1000', dueDay: 1, paysInFull: null, statementDay: null }, { direction: 'i_owe', family: personLender('i_owe', false), payment: true })
    const id = s().addDebt({ name: '', person: 'Brother', personName: 'Brother', startingBalance: 12000, currency: 'EGP', isGold: false, debtType: 'personal', direction: 'i_owe', status: 'active', receivedVia: 'cash', ...plan } as never)
    expect(s().debts.find((d) => d.id === id)).toMatchObject({ standing: 'relational', repaymentAgreed: true, installmentAmount: 1000, paymentDueDay: 1 })
  })

  it('a borrow saved with no plan fields gets them from the edit sheet', () => {
    const id = s().addDebt({ name: '', person: 'Brother', personName: 'Brother', startingBalance: 12000, currency: 'EGP', isGold: false, debtType: 'personal', direction: 'i_owe', status: 'active', receivedVia: 'cash' } as never)
    const draft = { ...planDraftOfDebt(s().debts.find((d) => d.id === id)!), standing: 'relational' as const, agreed: true, payment: '1000', dueDay: 1 }
    s().updateDebt(id, debtPlanPatch('borrow', draft, { direction: 'i_owe', family: personLender('i_owe', false), payment: true }))
    expect(s().debts.find((d) => d.id === id)).toMatchObject({ standing: 'relational', repaymentAgreed: true, installmentAmount: 1000, paymentDueDay: 1 })
  })

  it('an instalment edited to Legal action keeps it; an untouched edit keeps what was there', () => {
    const id = s().addDebt({ name: 'Washer', person: 'Installment', startingBalance: 20000, currency: 'EGP', isGold: false, debtType: 'installment', installmentAmount: 2500, installmentCount: 8, paymentDueDay: 10, status: 'active', receivedVia: 'cash', apr: 12, rateType: 'flat' } as never)
    const d = s().debts.find((x) => x.id === id)!
    s().updateDebt(id, debtPlanPatch('installment', planDraftOfDebt(d)))
    expect(s().debts.find((x) => x.id === id)).toMatchObject({ apr: 12, rateType: 'flat', installmentAmount: 2500, paymentDueDay: 10 })
    s().updateDebt(id, debtPlanPatch('installment', { ...planDraftOfDebt(d), standing: 'legal' }))
    expect(s().debts.find((x) => x.id === id)?.standing).toBe('legal')
  })
})
