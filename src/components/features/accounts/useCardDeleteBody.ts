import { computeCreditCardCredit, computeCreditCardOutstanding } from '@/lib/debt/computeCreditCardBalance'
import { holdsSetAside } from '@/lib/accounts/removePaymentMethod'
import { useT } from '@/lib/i18n'
import { useFinanceStore } from '@/lib/store/useFinanceStore'
import { moneyFlex } from './accountDisplay'

/** Confirm body for deleting a card: the standard line, plus a note when the card's debt still owes money or holds a credit (either is removed with the card). */
export function useCardDeleteBody(): (paymentMethodId: string | null | undefined) => string {
  const copy = useT().paymentMethods
  return (paymentMethodId) => {
    const { debts, expenses, debtPayments, exchangeRates, savingsAccounts } = useFinanceStore.getState()
    if (!paymentMethodId || holdsSetAside(savingsAccounts, paymentMethodId)) return copy.deleteCardBody
    const debt = debts.find((d) => d.debtType === 'credit_card' && d.linkedPaymentMethodId === paymentMethodId)
    if (!debt) return copy.deleteCardBody
    const owed = computeCreditCardOutstanding(debt, expenses, debtPayments, exchangeRates, debts)
    if (owed > 0) return `${copy.deleteCardBody} ${copy.deleteCardOwedNote.replace('{amount}', moneyFlex(owed, String(debt.currency)))}`
    // CARD-AUDIT-1: a credit on the card is written off with it, never silently.
    const credit = computeCreditCardCredit(debt, expenses, debtPayments, exchangeRates, debts)
    if (!(credit > 0)) return copy.deleteCardBody
    return `${copy.deleteCardBody} ${copy.deleteCardCreditNote.replaceAll('{amount}', moneyFlex(credit, String(debt.currency)))}`
  }
}
