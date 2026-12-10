import type { Debt, PaymentMethod } from '@/lib/store/types'
import { defaultMethodId, resolveAccountId } from '@/lib/accounts/resolve'
import { paysFrom } from '@/lib/accounts/cardHold'
import type { LedgerInput } from '@/lib/accounts/balance'

type CardLedger = Pick<LedgerInput, 'paymentMethods' | 'debtPayments'>

/**
 * The method a card payment comes from when none was picked (D45: paying the card is cash out). A method that moves no
 * account (the card itself, another card, BNPL) would lower what is owed with no money leaving, so the card's paying
 * account is used instead. Any other debt, or a method that moves an account, is returned as it is.
 */
export function cardPaySource(debt: Partial<Debt> | undefined, pmId: string, ledger: CardLedger): string {
  if (debt?.debtType !== 'credit_card' || resolveAccountId(pmId, ledger.paymentMethods)) return pmId
  return paysFrom(debt as Debt, ledger) ?? pmId
}

/**
 * The method a payment toward `debt` starts on: the plan's own default card while it is still open, else the app-wide
 * default. A deleted or closed default (the server nulls a deleted one; the local store may still hold the id) falls back.
 * With `ledger`, a card debt never starts on a method that moves no account ({@link cardPaySource}).
 */
export function debtPayMethodId(
  debt: (Pick<Debt, 'defaultPaymentMethodId'> & Partial<Debt>) | undefined,
  methods: readonly PaymentMethod[],
  ledger?: Pick<LedgerInput, 'debtPayments'>,
): string {
  const own = debt?.defaultPaymentMethodId
  if (own && methods.some((m) => m.id === own && !m.closedAt)) return own
  const pick = defaultMethodId(methods)
  return ledger ? cardPaySource(debt, pick, { paymentMethods: methods, debtPayments: ledger.debtPayments }) : pick
}
