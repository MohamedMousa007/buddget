import type { PaymentMethod, PaymentMethodType } from '@/lib/store/types'
import { decomposePaymentMethodName, resolvePaymentBrandKey } from '@/lib/payment/paymentMethodDefaults'
import { linkableAccounts, savedParentId } from './cardLink'

/** The add-card rules from the owner round (WS3 3a-3d): which account a new card hangs under, and what one save writes. */

export type NewPaymentMethod = Omit<PaymentMethod, 'id' | 'createdAt' | 'updatedAt'>

/** Confirmed accounts a debit card may spend from, keyed by catalogue brand (banks typed by name stay out of the counts). */
export function accountsByBrand(methods: readonly PaymentMethod[]): Map<string, PaymentMethod[]> {
  const out = new Map<string, PaymentMethod[]>()
  for (const a of linkableAccounts(methods)) {
    const key = resolvePaymentBrandKey(decomposePaymentMethodName(a.name, a.last4).provider)
    if (key) out.set(key, [...(out.get(key) ?? []), a])
  }
  return out
}

/**
 * The account link after the type changes in Add card. Opened from inside an account, Debit and Credit stay under it and
 * Prepaid never does (it is saved under the bank as its own card). Anywhere else a type change drops the pick.
 */
export const linkAfterTypeChange = (type: PaymentMethodType, parentAccountId: string | undefined): string | undefined =>
  parentAccountId && type !== 'prepaid_card' ? parentAccountId : undefined

/** An account greys out when the card's currency was already chosen and differs from it. */
export const currencyClash = (account: Pick<PaymentMethod, 'currency'>, cardCurrency: string, currencyChosen: boolean): boolean =>
  currencyChosen && String(account.currency) !== cardCurrency

/**
 * The card's currency after a bank is picked: the bank's own currency, unless the user chose one or it came from an
 * account picked earlier (a USD account, then Credit, then another bank keeps USD; nothing resets behind the user's back).
 */
export const currencyOnBankPick = (current: string, bankCurrency: string, kept: boolean): string => (kept ? current : bankCurrency)

/**
 * Banks whose SMS name the account number, so the new account's last 4 is worth asking (spec WS3 3c). A bank typed by
 * name (no catalogue brand) is asked too. ponytail: a hand list; derive it from the SMS templates once they tell account
 * numbers from card numbers.
 */
const ACCOUNT_NUMBER_IN_SMS = ['hsbc']
export const asksAccountTail = (brandId: string | null): boolean => !brandId || ACCOUNT_NUMBER_IN_SMS.some((b) => brandId.startsWith(b))

/**
 * The first-account guide's quiet net-worth line (council, owner round): with no account or holding tracked there is no
 * net worth to show (it would be a false negative), so a user who already owes something is told why, with no number.
 */
/**
 * Net worth is shown only once something the user owns is tracked: an account with a balance, or a holding (gold,
 * certificates, funds). Cards or debts alone would show minus what is owed, a false negative (council, owner round).
 */
export const showsNetWorth = (accounts: readonly { balance: unknown }[], holdings: number): boolean =>
  holdings > 0 || accounts.some((a) => a.balance != null)

export const showsNetWorthHint = (noAccounts: boolean, debts: readonly { direction?: 'i_owe' | 'they_owe'; status?: 'active' | 'cleared' }[]): boolean =>
  noAccounts && debts.some((d) => (d.direction ?? 'i_owe') === 'i_owe' && d.status !== 'cleared')

/** `payment_methods.label` holds 1-40 characters (migration 0373). */
export const LABEL_MAX = 40
/** A default Name worth storing: the words when they fit the label column, else none (the list then shows the bank). */
export const storableLabel = (words: string): string | undefined => {
  const w = words.trim()
  return w && w.length <= LABEL_MAX ? w : undefined
}

/** The Prepaid balance field: required, 0 allowed. Null while empty or not a number. */
export function prepaidOpening(text: string): number | null {
  if (text.trim() === '') return null
  const n = parseFloat(text)
  return Number.isFinite(n) && n >= 0 ? n : null
}

export interface NewCardPlan {
  parentId: string | undefined
  /** A debit card with no account: the next step adds one and both are saved together. */
  needsAccount: boolean
  /** A prepaid card's opening balance (never a transfer). */
  opening: number | null
}

/** What saving a new card writes. A debit card never saves alone; a prepaid card never gets an account parent. */
export function planNewCard(type: PaymentMethodType, linkedId: string | undefined, prepaidBalance: string): NewCardPlan {
  const parentId = savedParentId(type, linkedId)
  return {
    parentId,
    needsAccount: type === 'debit_card' && !parentId,
    opening: type === 'prepaid_card' ? prepaidOpening(prepaidBalance) : null,
  }
}

export interface CardWriteApi {
  addPaymentMethod: (method: NewPaymentMethod) => string
  setOpeningBalance: (id: string, amount: number) => void
}

/**
 * The one save of "Next: the account": the account, its balance when one was typed (none = "Set balance" later), then the
 * card under it, in one synchronous block. Nothing is written before this call, so leaving at any step saves nothing.
 */
export function writeAccountWithCard(api: CardWriteApi, account: NewPaymentMethod, opening: number | null, card: NewPaymentMethod): { accountId: string; cardId: string } {
  const accountId = api.addPaymentMethod(account)
  if (opening !== null) api.setOpeningBalance(accountId, opening)
  const cardId = api.addPaymentMethod({ ...card, parentId: accountId })
  return { accountId, cardId }
}
