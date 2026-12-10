import type { Expense } from '@/lib/store/types'

/**
 * A Cash out (account → Cash on hand): the one own-account move Flow still lists, as an uncounted transfer row, so the money
 * leaving the account is visible where the user looks for it (live QA round 2, W2). Other moves (transfers, top-ups,
 * exchanges) stay hidden from Flow (bug 14).
 */
export function isCashOut(e: Pick<Expense, 'category' | 'toPaymentMethodId' | 'refundKind'>): boolean {
  return e.category === 'ATM Cash Withdrawal' && Boolean(e.toPaymentMethodId) && !e.refundKind
}

export const CASH_OUT_CATEGORY = 'ATM Cash Withdrawal'

/**
 * The destination an added row stores (D46): a Cash out lands in Cash, from any account or card but Cash itself; any other
 * category keeps the Transfer pick it was given. Without it the row moved no money in and Flow never listed it.
 */
export function cashOutDestination(category: string, fromId: string, transferTo: string | undefined, cashId: string): string | undefined {
  if (category !== CASH_OUT_CATEGORY) return transferTo
  return fromId === cashId ? undefined : cashId
}

/**
 * The edit's Cash out patch, applied after the Transfer patch: a row that is (or becomes) a Cash out with no destination gets
 * Cash; a Cash out changed to a category that asks no destination (`asks`: a Transfer, a card Top up) stops crediting Cash.
 * Other rows are left alone.
 */
export function cashOutEditPatch(
  saved: Pick<Expense, 'category' | 'toPaymentMethodId'>,
  next: { category: string; fromId: string; asks?: boolean },
  cashId: string,
): Pick<Expense, 'toPaymentMethodId'> | Record<string, never> {
  if (next.category === CASH_OUT_CATEGORY) {
    if (next.fromId === cashId) return saved.toPaymentMethodId ? { toPaymentMethodId: undefined } : {}
    return saved.toPaymentMethodId && saved.category === CASH_OUT_CATEGORY ? {} : { toPaymentMethodId: cashId }
  }
  return saved.category === CASH_OUT_CATEGORY && !next.asks && saved.toPaymentMethodId ? { toPaymentMethodId: undefined } : {}
}
