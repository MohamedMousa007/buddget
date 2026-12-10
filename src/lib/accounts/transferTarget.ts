import type { Currency, Expense, PaymentMethod } from '@/lib/store/types'
import { isOpenAccount } from './kinds'
import { resolveAccountId } from './resolve'

export const TRANSFER_CATEGORY = 'Transfer'

/**
 * Accounts a manual Transfer may land in (L-08): open balance holders in the transfer's currency, minus the account the
 * money leaves (a debit card resolves to its parent). Cards are no destination: paying one off is its own category. A
 * source that holds no balance (credit card, BNPL) offers none: a Transfer on a card is an open owner decision, saved as before.
 */
export function transferDestinations(methods: readonly PaymentMethod[], fromId: string, currency: Currency): PaymentMethod[] {
  const from = resolveAccountId(fromId, methods)
  if (!from) return []
  return methods.filter((m) => isOpenAccount(m) && m.currency === currency && m.id !== from)
}

/** The destination to store, or undefined: only for a Transfer, and never the account the money left. */
export function transferTarget(category: string, fromId: string, toId: string | null | undefined, methods: readonly PaymentMethod[], currency: Currency): string | undefined {
  if (category !== TRANSFER_CATEGORY || !toId) return undefined
  return transferDestinations(methods, fromId, currency).some((m) => m.id === toId) ? toId : undefined
}

/**
 * The edit's destination patch. A Transfer stores the pick (or none), keeping a saved destination the add list would not
 * offer (an SMS move into another currency) unless the source now is that account; leaving Transfer clears it; any other
 * row (Cash out, Top up) keeps the destination it has, so the field is left out of the patch.
 */
export function editedTransferPatch(
  saved: Pick<Expense, 'category' | 'toPaymentMethodId'>,
  next: { category: string; fromId: string; toId: string | null | undefined; currency: Currency },
  methods: readonly PaymentMethod[],
): Pick<Expense, 'toPaymentMethodId'> | Record<string, never> {
  if (next.category === TRANSFER_CATEGORY) {
    const kept = !!next.toId && next.toId === saved.toPaymentMethodId && resolveAccountId(next.toId, methods) !== resolveAccountId(next.fromId, methods)
    return { toPaymentMethodId: kept ? next.toId! : transferTarget(next.category, next.fromId, next.toId, methods, next.currency) }
  }
  return saved.category === TRANSFER_CATEGORY ? { toPaymentMethodId: undefined } : {}
}
