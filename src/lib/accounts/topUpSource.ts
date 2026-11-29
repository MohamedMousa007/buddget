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

/** What the default source pick reads of each account: its currency and its free money, null while untracked. */
export interface SourceOption { id: string; currency: string; free: number | null }

/**
 * The account "My account" starts on: the one that just sent this money (from the message) when it is in the card's
 * currency; else the account with a known balance and the most free money, the card's currency first; an account with
 * an unknown balance only when none has one. Undefined with no accounts.
 */
export function defaultTopUpSource(options: readonly SourceOption[], currency: string, sentMoneyId?: string): string | undefined {
  const sent = options.find((o) => o.id === sentMoneyId && o.currency === currency)
  if (sent) return sent.id
  const rank = (o: SourceOption) => [o.free === null ? 1 : 0, o.currency === currency ? 0 : 1, -(o.free ?? 0)]
  return [...options].sort((a, b) => {
    const [x, y] = [rank(a), rank(b)]
    return x[0] - y[0] || x[1] - y[1] || x[2] - y[2]
  })[0]?.id
}
