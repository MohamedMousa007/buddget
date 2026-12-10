import { describe, expect, it } from 'vitest'
import { computeBalances } from '@/lib/accounts/balance'
import type { Debt, DebtPayment, Expense, PaymentMethod } from '@/lib/store/types'

const bank = (openingBalance: number) =>
  ({ id: 'bank', name: 'CIB', type: 'bank_account', currency: 'EGP', openingBalance, openingAt: '2026-10-01T00:00:00.000Z' }) as PaymentMethod
const debt = { id: 'd', name: 'Car', debtType: 'installment', currency: 'EGP', startingBalance: 1000, remainingBalance: 1000 } as unknown as Debt
const payment = { id: 'p', debtId: 'd', date: '2026-10-10', amountPaid: 300, paymentMethodId: 'bank', paymentCurrency: 'EGP' } as unknown as DebtPayment
/** The row `addDebtPaymentWithExpense` writes next to the payment (linkedDebtPaymentId is what stops a double count). */
const expense = {
  id: 'e', date: '2026-10-10', description: 'Car', category: 'Debt', amount: 300, currency: 'EGP', amountInBaseCurrency: 300,
  paymentMethodId: 'bank', isRecurring: false, isDebtPayment: true, linkedDebtId: 'd', linkedDebtPaymentId: 'p', createdAt: '', updatedAt: '',
} as Expense

const bal = (open: number, expenses: Expense[], debtPayments: DebtPayment[]) =>
  computeBalances({
    paymentMethods: [bank(open)], expenses, incomeEvents: [], debtPayments, debts: [debt], savingsTransactions: [], savingsAccounts: [], adjustments: [], convert: (a) => a,
  }).get('bank')?.balance

describe('a manual debt payment moves the paying account once', () => {
  it('expense-backed payment: 1,000 - 300 = 700, not 400', () => {
    expect(bal(1000, [expense], [payment])).toBe(700)
  })
  it('payment with no expense (card or money owed to you side) is counted from the payment alone', () => {
    expect(bal(1000, [], [payment])).toBe(700)
  })
  it('an account opened at 0 shows what the ledger says: -300 (the cause of "overdrawn" is the opening balance, not the payment)', () => {
    expect(bal(0, [expense], [payment])).toBe(-300)
  })
})
