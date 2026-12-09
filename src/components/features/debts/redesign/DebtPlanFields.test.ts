import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { seedHasDetails } from '@/hooks/useNewGoalForm'

const SRC = join(__dirname, '../../../..')
const read = (rel: string) => readFileSync(join(SRC, rel), 'utf8')

describe('defaults render unchanged: the plan group and lender row show only when asked', () => {
  it('the borrow, installment and card forms render the group only behind the planFields flag', () => {
    expect(read('components/features/debts/redesign/AddBorrowForm.tsx')).toContain('{d.planFields ? (\n        <DebtPlanFields')
    expect(read('components/features/debts/redesign/AddInstallmentForm.tsx')).toContain('{d.planFields ? <DebtPlanFields')
    expect(read('components/features/payments/PaymentMethodSetupSheet.tsx')).toContain("type === 'credit_card' && planFields ? (")
  })

  it('the lender row shows only behind lenderRow, and the card sheet takes planFields as an opt-in prop', () => {
    expect(read('components/features/debts/redesign/AddBorrowForm.tsx')).toContain('{d.lenderRow && owe ? (')
    expect(read('components/features/payments/PaymentMethodSetupSheet.tsx')).toContain('planFields = false,')
  })

  it('the hook writes the plan group only when the flag is on, in the same payload as the record', () => {
    const hook = read('hooks/useAddDebtSheet.ts')
    expect(hook).toContain("if (planFields && (debtType === 'personal' || debtType === 'installment')) {\n      Object.assign(payload, debtPlanPatch(")
    expect(hook).toContain("const lenderIsCompany = lenderRow && debtType === 'personal' && direction === 'i_owe' && lenderCompany")
  })
})

describe('goal seed', () => {
  it('a 0 target counts as a seeded detail (no falsy-zero), an empty seed does not', () => {
    expect(seedHasDetails(null)).toBe(false)
    expect(seedHasDetails({})).toBe(false)
    expect(seedHasDetails({ category: 'travel' as never })).toBe(false)
    expect(seedHasDetails({ targetAmount: 0 })).toBe(true)
    expect(seedHasDetails({ name: 'Car' })).toBe(true)
    expect(seedHasDetails({ targetDate: '2027-06-01' })).toBe(true)
    expect(seedHasDetails({ targetAmount: Number.NaN })).toBe(false)
  })
})
