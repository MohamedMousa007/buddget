import type { Debt, DebtPayment, IncomeEvent } from '@/lib/store/types'
import { useFinanceStore } from '@/lib/store/useFinanceStore'
import { isBorrowedMoney } from '@/lib/income/borrowed'
import { overpaysDebt } from './overpaysDebt'
import { isOwedToUser } from './debtDirection'

const RECEIVED = new Set(['confirmed', 'late', 'partial'])
const norm = (s: string) => s.toLocaleLowerCase().normalize('NFKC')

/** What is still owed to the user on a receivable, in its own unit. A repayment never exceeds it. */
const stillOwed = (d: Debt, payments: readonly DebtPayment[]) =>
  d.startingBalance - payments.reduce((s, p) => (p.debtId === d.id ? s + p.amountPaid : s), 0)

/**
 * Open receivables an incoming payment could be repaying (D43): the person's name is in the payment text, or the amount
 * is exactly what is still owed. Only a suggestion for the user to accept; nothing is linked here.
 */
export function repaymentSuggestions(income: IncomeEvent, debts: readonly Debt[], payments: readonly DebtPayment[]): Debt[] {
  if (!RECEIVED.has(income.status) || income.templateId || isBorrowedMoney(income) || income.linkedSavingsAccountId || income.linkedDebtId) return []
  const text = norm(`${income.name} ${income.notes ?? ''}`)
  return debts.filter((d) => {
    if (!isOwedToUser(d) || d.status === 'cleared' || d.isGold || String(d.currency) !== String(income.currency)) return false
    const left = stillOwed(d, payments)
    if (left <= 0.005 || income.amount > left + 0.005) return false
    const who = norm((d.personName || d.person || '').trim())
    // ponytail: name-token match; a transliterated match (Arabic vs Latin names) can come later.
    const named = who.split(/\s+/).some((w) => w.length >= 2 && text.includes(w))
    return named || Math.abs(income.amount - left) <= 0.005
  })
}

/**
 * The user accepted a suggestion: the incoming payment becomes the repayment. The income row goes (it was never
 * earned income) and one debt payment takes its place on the same account, day and time, so the account is credited
 * once. Refused when it would repay more than is owed.
 */
export function recordRepaymentFromIncome(incomeId: string, debtId: string): boolean {
  const s = useFinanceStore.getState()
  const income = s.incomeEvents.find((i) => i.id === incomeId)
  const debt = s.debts.find((d) => d.id === debtId)
  if (!income || !debt || !isOwedToUser(debt) || debt.isGold || String(debt.currency) !== String(income.currency)) return false
  if (overpaysDebt(s, { debtId, amountPaid: income.amount })) return false
  s.addDebtPayment({
    debtId,
    date: income.receivedDate.slice(0, 10),
    occurredAt: income.occurredAt,
    amountPaid: income.amount,
    originalAmount: income.amount,
    paymentCurrency: String(income.currency),
    paymentMethodId: income.paymentMethodId,
    notes: income.notes,
  })
  s.deleteIncomeEvent(income.id)
  return true
}
