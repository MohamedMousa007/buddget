import { useFinanceStore } from '@/lib/store/useFinanceStore'
import { holdsSetAside } from './removePaymentMethod'
import type { Expense, IncomeEvent, PaymentMethod, SavingsAccount } from '@/lib/store/types'
import { PAYMENT_BRANDS, composePaymentMethodName, decomposePaymentMethodName, resolvePaymentBrandKey } from '@/lib/payment/paymentMethodDefaults'
import { withAlias } from '@/lib/accounts/identity/accountRef'
import { mergeCandidatesFor } from '@/lib/accounts/identity/tailClash'
import type { DetectedAccount } from '@/hooks/usePaymentMethodDetector'

/**
 * Provisional accounts: created by the server from a bank message that gave bank, digits and currency
 * (src/lib/sms/accountPlacement.ts). They carry history at once but no balance, and wait here for one of three
 * answers: keep (confirm), merge into an account the user already has, or not mine.
 */

/** Provider part of a bank-less provisional account's name. Same value as BANKLESS_PROVIDER in src/lib/sms/accountPlacement.ts (a server module this client file must not import). */
const BANKLESS_PROVIDER = 'Account'

type Ledger = { expenses: readonly Expense[]; incomeEvents: readonly IncomeEvent[]; savingsAccounts?: readonly SavingsAccount[] }

const PREFIX = 'prov:'
export const provisionalKey = (id: string): string => `${PREFIX}${id}`
export const provisionalIdOf = (key: string): string | null => (key.startsWith(PREFIX) ? key.slice(PREFIX.length) : null)

/** Ledger rows that sit on this account. */
export function rowsOn(ledger: Ledger, id: string): { expenseIds: string[]; toExpenseIds: string[]; incomeIds: string[] } {
  return {
    expenseIds: ledger.expenses.filter((e) => e.paymentMethodId === id).map((e) => e.id),
    toExpenseIds: ledger.expenses.filter((e) => e.toPaymentMethodId === id).map((e) => e.id),
    incomeIds: ledger.incomeEvents.filter((e) => e.paymentMethodId === id).map((e) => e.id),
  }
}

/** Provisional accounts in the shape the detected-accounts sheet lists, so they share its row, count and surfaces. */
export function provisionalAsDetected(methods: readonly PaymentMethod[], ledger: Ledger): DetectedAccount[] {
  return methods
    .filter((m) => m.provisional && !m.closedAt && m.last4)
    .map((m) => {
      const rows = rowsOn(ledger, m.id)
      return {
        key: provisionalKey(m.id),
        currency: String(m.currency),
        provider: decomposePaymentMethodName(m.name, m.last4).provider || null,
        last4: m.last4 as string,
        type: m.type,
        count: rows.expenseIds.length + rows.toExpenseIds.length + rows.incomeIds.length,
      }
    })
}

export interface MergePlan {
  rows: ReturnType<typeof rowsOn>
  /** What the target learns: the provisional account's digits become its number or an alias. Empty when it already answers to them. */
  targetPatch: Partial<Pick<PaymentMethod, 'last4' | 'last4Aliases'>>
  /** The target's number fields before the merge, for Undo. */
  targetBefore: Pick<PaymentMethod, 'last4' | 'last4Aliases'>
  /** The provisional account as it was, for Undo. */
  removed: PaymentMethod
}

/** Pure plan for "this is the same account as that one": every row moves to the target and nothing is lost. */
export function planMerge(methods: readonly PaymentMethod[], ledger: Ledger, id: string, targetId: string): MergePlan | null {
  const removed = methods.find((m) => m.id === id)
  const target = methods.find((m) => m.id === targetId)
  if (!removed?.provisional || !target || target.id === id || target.provisional) return null
  // Its delete would be refused (I-14) after the rows had moved: never half-merge.
  if (holdsSetAside(ledger.savingsAccounts ?? [], id)) return null
  return {
    rows: rowsOn(ledger, id),
    targetPatch: removed.last4 ? withAlias(target, removed.last4) : {},
    targetBefore: { last4: target.last4, last4Aliases: target.last4Aliases },
    removed,
  }
}

const store = () => useFinanceStore.getState()

function repoint(rows: MergePlan['rows'], to: string): void {
  const s = store()
  for (const id of rows.expenseIds) s.updateExpense(id, { paymentMethodId: to })
  for (const id of rows.toExpenseIds) s.updateExpense(id, { toPaymentMethodId: to })
  for (const id of rows.incomeIds) s.updateIncomeEvent(id, { paymentMethodId: to })
}

/** Keep: the account becomes an ordinary one (the user can then rename it and set its balance). Returns Undo. */
export function confirmProvisional(id: string): () => void {
  const undoDebt = trackNewDebts()
  store().updatePaymentMethod(id, { provisional: false })
  const created = undoDebt()
  return () => {
    store().updatePaymentMethod(id, { provisional: true })
    created()
  }
}

/** Confirming a credit card creates its card debt (`updatePaymentMethod`); Undo removes that debt once the card is provisional again. */
function trackNewDebts(): () => () => void {
  const before = new Set(store().debts.map((d) => d.id))
  return () => {
    const added = store().debts.filter((d) => !before.has(d.id)).map((d) => d.id)
    return () => added.forEach((d) => store().deleteDebt(d))
  }
}

/** True when the account's provider is the bank-less placeholder or names no catalogue brand. */
export function isBankless(method: Pick<PaymentMethod, 'name' | 'last4'>): boolean {
  const provider = decomposePaymentMethodName(method.name, method.last4).provider.trim()
  return provider === BANKLESS_PROVIDER || !resolvePaymentBrandKey(provider)
}

/** Keep, with the bank the user picked: renames and recolours the account, then confirms it. Returns Undo; null when it cannot be done. */
export function confirmProvisionalWithBank(id: string, brandKey: string): (() => void) | null {
  const account = store().paymentMethods.find((m) => m.id === id)
  const brand = PAYMENT_BRANDS[brandKey]
  if (!account?.provisional || !brand) return null
  const before = { name: account.name, color: account.color, type: account.type }
  const undoDebt = trackNewDebts()
  store().updatePaymentMethod(id, {
    name: composePaymentMethodName(brand.name, { last4: account.last4 }),
    color: brand.colors[0],
    provisional: false,
    ...(brand.type === 'wallet' ? { type: 'wallet' as const } : {}),
  })
  const created = undoDebt()
  return () => {
    store().updatePaymentMethod(id, { ...before, provisional: true })
    created()
  }
}

/**
 * Not mine: it stays as a closed, excluded account. Closed keeps it off the Accounts list; the row still answers to its
 * digits on the server (only closed provisional rows are skipped), so its messages land on it, stop counting, and no new
 * provisional account is created. Returns Undo.
 */
export function rejectProvisional(id: string): () => void {
  store().updatePaymentMethod(id, { provisional: false, excluded: true, isDefault: false, closedAt: new Date().toISOString() })
  return () => store().updatePaymentMethod(id, { provisional: true, excluded: false, closedAt: undefined })
}

/**
 * Merge into `targetId`: history is re-pointed, the target learns the digits (so future messages land on it) and the
 * provisional account is closed, the same end state the server's delete guard gives a row with history. Undo reopens
 * that SAME row (same id, digits and name) before moving the rows back, so every write it syncs is one the server
 * accepts: a re-created row would collide with the closed one on the provisional identity index, and the expenses'
 * move back would then fail its foreign key. Null when the pair cannot be merged.
 */
export function mergeProvisional(id: string, targetId: string): (() => void) | null {
  const s = store()
  const plan = planMerge(s.paymentMethods, s, id, targetId)
  if (!plan) return null
  const learns = Object.keys(plan.targetPatch).length > 0
  repoint(plan.rows, targetId)
  if (learns) s.updatePaymentMethod(targetId, plan.targetPatch)
  s.updatePaymentMethod(id, { closedAt: new Date().toISOString(), isDefault: false })
  return () => {
    store().updatePaymentMethod(id, { closedAt: plan.removed.closedAt, isDefault: plan.removed.isDefault })
    if (learns) store().updatePaymentMethod(targetId, plan.targetBefore)
    repoint(plan.rows, id)
  }
}

/**
 * The merge prompt's Yes, re-checked at tap time: merges only while `targetId` is still one of the accounts the
 * provisional one may be (mergeCandidatesFor). Returns Undo; null when the candidate went stale and nothing moved.
 */
export function mergeIntoCandidate(id: string, targetId: string): (() => void) | null {
  if (!mergeCandidatesFor(store().paymentMethods, id).some((m) => m.id === targetId)) return null
  return mergeProvisional(id, targetId)
}
