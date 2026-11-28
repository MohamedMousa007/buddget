import type { Expense, PaymentMethod } from '@/lib/store/types'
import { resolvePaymentBrandKey } from '@/lib/payment/paymentMethodDefaults'
import { answersTo } from './identity/accountRef'
import { instantOf } from './balance'

/** The facts of a held "money loaded" message the top-up sheet reads. */
export interface HeldTopUp {
  amount: number | null
  currency: string | null
  account_last4: string | null
  bank_name: string | null
  sender: string | null
  received_at: string
  raw_body: string | null
}

const STORED_VALUE = new Set(['wallet', 'prepaid_card'])
const PAYROLL = /salary|payroll|راتب|مرتب|رواتب/i
/** How far apart the funding debit and the load may be and still read as one top-up. */
const FUNDING_WINDOW_MS = 24 * 3_600_000

/** The wallet or prepaid card the money landed on: its digits, else its provider. */
export function topUpCard(methods: readonly PaymentMethod[], held: Pick<HeldTopUp, 'account_last4' | 'bank_name' | 'sender'>): PaymentMethod | undefined {
  const open = methods.filter((m) => STORED_VALUE.has(m.type) && !m.closedAt)
  if (held.account_last4) return open.find((m) => answersTo(m, held.account_last4 as string))
  const brand = resolvePaymentBrandKey(held.bank_name ?? '') ?? resolvePaymentBrandKey(held.sender ?? '')
  const byBrand = brand ? open.filter((m) => resolvePaymentBrandKey(m.name) === brand) : []
  return byBrand.length === 1 ? byBrand[0] : undefined
}

/**
 * The funding account's own debit, posted as a transfer that never found its destination: same amount, within a day.
 * Answering "My account" with that account completes it rather than taking the money out a second time.
 */
export function fundingTransfer(expenses: readonly Expense[], held: HeldTopUp, cardId: string): Expense | undefined {
  const at = Date.parse(held.received_at)
  return expenses.find((e) => !!e.smsLogId && !!e.paymentMethodId && e.paymentMethodId !== cardId && !e.toPaymentMethodId && !e.refundedAt
    && (e.category === 'Transfer' || e.category === 'Top up') && e.amount === held.amount
    && Math.abs(instantOf(e.occurredAt, e.date) - at) <= FUNDING_WINDOW_MS)
}

export type TopUpGuess =
  | { choice: 'account'; accountId: string; fundingExpenseId?: string }
  | { choice: 'income' }
  | null

/** The likely answer, preselected: an account that just sent the money, income for a payroll text, else the card's last source. */
export function guessTopUp(expenses: readonly Expense[], held: HeldTopUp, cardId: string | undefined): TopUpGuess {
  const funding = cardId ? fundingTransfer(expenses, held, cardId) : undefined
  if (funding?.paymentMethodId) return { choice: 'account', accountId: funding.paymentMethodId, fundingExpenseId: funding.id }
  if (PAYROLL.test(held.raw_body ?? '')) return { choice: 'income' }
  if (!cardId) return null
  const last = expenses
    .filter((e) => e.category === 'Top up' && e.toPaymentMethodId === cardId && !!e.paymentMethodId)
    .sort((a, b) => instantOf(b.occurredAt, b.date) - instantOf(a.occurredAt, a.date))[0]
  return last?.paymentMethodId ? { choice: 'account', accountId: last.paymentMethodId } : null
}
