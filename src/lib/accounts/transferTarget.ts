import type { Currency, Expense, PaymentMethod } from '@/lib/store/types'
import { isOpenAccount } from './kinds'
import { resolveAccountId } from './resolve'

export const TRANSFER_CATEGORY = 'Transfer'

/** Account types that lend rather than hold money: never the source of a Transfer (ui-1210 T-1). */
const CARD_TOP_UP = 'Top up'

const CREDIT_SOURCE_TYPES: ReadonlySet<string> = new Set(['credit_card', 'bnpl'])

/** True when the account is a credit card or BNPL plan. Debit and prepaid cards hold money and stay allowed. */
export function isCreditSourceType(type: string | null | undefined): boolean {
  return !!type && CREDIT_SOURCE_TYPES.has(type)
}

/**
 * T-1: a Transfer cannot leave a credit card or BNPL plan, as in real life. Money taken from a card is a cash advance
 * (D46): Cash out to Cash, Top up to a wallet. True when this category and source must not be saved.
 */
export function cardTransferBlocked(category: string, fromId: string, methods: readonly PaymentMethod[]): boolean {
  return category === TRANSFER_CATEGORY && isCreditSourceType(methods.find((m) => m.id === fromId)?.type)
}

/**
 * The category an SMS-booked move takes when its source is a credit card (ui-1210 T-1): a cash advance per D46. Cash out when the
 * money landed in Cash, else Top up. `review` is true when the destination is not Cash, a wallet or a prepaid card (a bank,
 * or not known): the economics hold (owed on the card, destination credited) but the user is asked to check it.
 */
export function cardMoveCategory(destType: string | null | undefined): { category: 'ATM Cash Withdrawal' | 'Top up'; review: boolean } {
  if (destType === 'cash') return { category: 'ATM Cash Withdrawal', review: false }
  return { category: 'Top up', review: destType !== 'wallet' && destType !== 'prepaid_card' }
}

/**
 * Accounts a manual Transfer may land in (L-08): open balance holders in the transfer's currency, minus the account the
 * money leaves (a debit card resolves to its parent). Cards are no destination: paying one off is its own category. A
 * source that holds no balance (credit card, BNPL) offers none: a Transfer on a card is an open owner decision, saved as before.
 */
export function transferDestinations(methods: readonly PaymentMethod[], fromId: string, currency: Currency, category: string = TRANSFER_CATEGORY): PaymentMethod[] {
  if (category === CARD_TOP_UP) {
    if (!isCreditSourceType(methods.find((m) => m.id === fromId)?.type)) return []
    return methods.filter((m) => isOpenAccount(m) && m.currency === currency && (m.type === 'wallet' || m.type === 'prepaid_card'))
  }
  const from = resolveAccountId(fromId, methods)
  if (!from) return []
  return methods.filter((m) => isOpenAccount(m) && m.currency === currency && m.id !== from)
}

/** The category a client write that means "Transfer" uses (T-1): Transfer, or the D46 cash advance when it left a card. */
export function transferCategoryOn(fromId: string | null | undefined, toId: string | null | undefined, methods: readonly PaymentMethod[]): string {
  if (!isCreditSourceType(methods.find((m) => m.id === fromId)?.type)) return TRANSFER_CATEGORY
  return cardMoveCategory(methods.find((m) => m.id === toId)?.type).category
}

/**
 * Whether the sheet asks where the money landed: a Transfer, and a Top up made with a credit card or BNPL plan (the cash
 * advance T-1 steers to: D46 credits the wallet, so without a destination the money would leave the books).
 */
export function asksDestination(category: string, fromId: string, methods: readonly PaymentMethod[]): boolean {
  return category === TRANSFER_CATEGORY || (category === CARD_TOP_UP && isCreditSourceType(methods.find((m) => m.id === fromId)?.type))
}

/** The destination to store, or undefined: only where the sheet asks for one, and never the account the money left. */
export function transferTarget(category: string, fromId: string, toId: string | null | undefined, methods: readonly PaymentMethod[], currency: Currency): string | undefined {
  if (!toId || !asksDestination(category, fromId, methods)) return undefined
  return transferDestinations(methods, fromId, currency, category).some((m) => m.id === toId) ? toId : undefined
}

/**
 * The edit's destination patch. A row that asks for a destination (a Transfer, a card Top up) stores the pick (or none),
 * keeping a saved destination the add list would not offer (an SMS move into another currency) unless the source now is
 * that account; leaving such a category clears it; any other row (Cash out, a Top up from a bank) keeps the destination
 * it has, so the field is left out of the patch.
 */
export function editedTransferPatch(
  saved: Pick<Expense, 'category' | 'toPaymentMethodId'> & { paymentMethodId?: string },
  next: { category: string; fromId: string; toId: string | null | undefined; currency: Currency },
  methods: readonly PaymentMethod[],
): Pick<Expense, 'toPaymentMethodId'> | Record<string, never> {
  if (asksDestination(next.category, next.fromId, methods)) {
    const kept = !!next.toId && next.toId === saved.toPaymentMethodId && resolveAccountId(next.toId, methods) !== resolveAccountId(next.fromId, methods)
    return { toPaymentMethodId: kept ? next.toId! : transferTarget(next.category, next.fromId, next.toId, methods, next.currency) }
  }
  return saved.category !== next.category && asksDestination(saved.category, saved.paymentMethodId ?? '', methods) ? { toPaymentMethodId: undefined } : {}
}
