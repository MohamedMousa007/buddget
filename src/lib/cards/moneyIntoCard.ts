import { useFinanceStore } from '@/lib/store/useFinanceStore'
import type { DebtPayment, IncomeEvent, IncomeSourceType } from '@/lib/store/types'
import { tryConvertCurrency } from '@/lib/utils/currency'
import { defaultMethodId } from '@/lib/accounts/resolve'
import { receivingAccounts } from '@/lib/debts/receivingAccounts'

type MoneyIn = Omit<IncomeEvent, 'id' | 'createdAt' | 'updatedAt'>

/**
 * The card credit's label for a typed Money in (D47, the stored labels of `lib/sms/cardCredit.ts`). A refund with no purchase
 * picked stays neutral (`card_credit`): it lowers what is owed and counts as neither income nor a spending reduction.
 */
const LABEL: Partial<Record<IncomeSourceType, NonNullable<DebtPayment['creditLabel']>>> = { refund: 'card_credit', debt: 'person_repayment' }
const labelFor = (type: IncomeSourceType | undefined) => (type && LABEL[type]) ?? 'income'

/** True when Money in received in this method becomes a card credit rather than an income event. */
export const isCardMethod = (methods: readonly { id: string; type: string }[], id: string | undefined) =>
  !!id && methods.some((m) => m.id === id && m.type === 'credit_card')

/**
 * Where Money in starts: the default method, but never a credit card (a salary saved without a look would become a card credit
 * and leave Money in). A default card starts on the account it sits under, else the first account money can arrive in.
 */
export function moneyInDefaultMethodId(methods: Parameters<typeof receivingAccounts>[0]): string {
  const id = defaultMethodId(methods)
  if (!isCardMethod(methods, id)) return id
  const parent = methods.find((m) => m.id === id)?.parentId
  return (parent && receivingAccounts(methods).some((m) => m.id === parent) ? parent : receivingAccounts(methods)[0]?.id) ?? id
}

/**
 * Money in received in a credit card (D47): a card credit on its card debt, never an income event (a card holds no balance, so
 * an event there moved nothing). Null when the method is no card with a debt, or the amount has no rate to the card's currency.
 */
export function cardCreditForMoneyIn(
  event: MoneyIn,
  state: Pick<ReturnType<typeof useFinanceStore.getState>, 'paymentMethods' | 'debts' | 'exchangeRates'>,
): Omit<DebtPayment, 'id' | 'createdAt'> | null {
  if (!isCardMethod(state.paymentMethods, event.paymentMethodId)) return null
  const debt = state.debts.find((d) => d.debtType === 'credit_card' && d.linkedPaymentMethodId === event.paymentMethodId && !d.isGold)
  if (!debt) return null
  const amountPaid = tryConvertCurrency(event.amount, event.currency, String(debt.currency), state.exchangeRates)
  if (amountPaid == null) return null
  return {
    debtId: debt.id,
    date: event.receivedDate,
    occurredAt: event.occurredAt,
    amountPaid,
    originalAmount: event.amount,
    paymentCurrency: event.currency,
    notes: [event.name, event.notes].filter(Boolean).join(' · ') || undefined,
    creditLabel: labelFor(event.sourceType),
  }
}

/** Log money in: into a credit card it is a card credit, anywhere else an income event. Returns which one was written. */
export function logMoneyIn(event: MoneyIn): 'card' | 'income' {
  const st = useFinanceStore.getState()
  const credit = cardCreditForMoneyIn(event, st)
  if (credit) st.addDebtPayment(credit)
  else st.addIncomeEvent(event)
  return credit ? 'card' : 'income'
}
