import type { AccountAdjustment, Debt, Expense, PaymentMethod } from '@/lib/store/types'
import { instantOf } from './balance'
import { DEFAULT_CASH_ID, isTracked } from './kinds'
import { cashAccountId, resolveAccountId } from './resolve'

type Ledger = { paymentMethods: readonly PaymentMethod[]; expenses: readonly Expense[]; debts: readonly Debt[]; accountAdjustments: readonly AccountAdjustment[] }

/**
 * Money moved into an untracked Cash (a card cash advance, an ATM withdrawal, money borrowed into it) starts tracking it, so the credit is
 * counted and net worth does not move (D46; council verdict in docs/qa/prelaunch/council-cash-advance-untracked.md).
 * The opening is 0 just before the earliest such row: the rows stay ordinary ledger legs (an edit or delete corrects
 * itself) and cash spent before them stays inside the opening. While that opening is still the automatic zero (no
 * balance set since), a row dated earlier moves it back. Returns the Cash patch, or null when nothing changes.
 */
export function cashOpeningPatch({ paymentMethods, expenses, debts, accountAdjustments }: Ledger): { id: string; patch: Pick<PaymentMethod, 'openingBalance' | 'openingAt'> } | null {
  const id = cashAccountId(paymentMethods)
  const cash = paymentMethods.find((m) => m.id === id)
  if (!id || id === DEFAULT_CASH_ID || !cash || cash.closedAt) return null
  let first = Infinity
  for (const e of expenses) {
    if (!e.toPaymentMethodId || resolveAccountId(e.toPaymentMethodId, paymentMethods) !== id || resolveAccountId(e.paymentMethodId, paymentMethods) === id) continue
    first = Math.min(first, instantOf(e.occurredAt, e.date))
  }
  for (const d of debts) {
    if (d.direction === 'they_owe' || d.isGold || !d.principalPaymentMethodId || !d.principalAt || !d.principalAmount || resolveAccountId(d.principalPaymentMethodId, paymentMethods) !== id) continue
    first = Math.min(first, new Date(d.principalAt).getTime())
  }
  if (!Number.isFinite(first)) return null
  const openingAt = new Date(first - 1).toISOString()
  if (!isTracked(cash)) return { id, patch: { openingBalance: 0, openingAt } }
  const automatic = cash.openingBalance === 0 && !accountAdjustments.some((j) => j.paymentMethodId === id && j.anchorBalance != null)
  return automatic && first <= new Date(cash.openingAt as string).getTime() ? { id, patch: { openingBalance: 0, openingAt } } : null
}
