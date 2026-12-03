import { apiFetchAuth } from '@/lib/apiBase'
import { deviceIdHeader } from '@/lib/native/deviceId'
import type { CardCreditLabel } from '@/lib/cards/creditLadder'

export type FlagActionBody =
  | { action: 'refund_match'; expenseId: string; targetExpenseId: string }
  | { action: 'deposit_income'; expenseId: string }
  | { action: 'wallet_own'; incomeId: string }
  | { action: 'topup_undo'; expenseId: string }
  | { action: 'card_credit'; paymentId: string; label: CardCreditLabel; applyToEarlier: boolean }

/** Sends a flag answer that changes server-owned columns to /api/sms/flag-action. Resolves false on any failure. */
export async function answerFlagAction(body: FlagActionBody): Promise<boolean> {
  return !!(await postFlagAction(body))?.ok
}

async function postFlagAction(body: FlagActionBody): Promise<Response | null> {
  try {
    const res = await apiFetchAuth('/api/sms/flag-action', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json', ...(await deviceIdHeader()) },
      body: JSON.stringify(body),
    })
    return res
  } catch {
    return null
  }
}

export const matchRefundToPurchase = (expenseId: string, targetExpenseId: string) => answerFlagAction({ action: 'refund_match', expenseId, targetExpenseId })
export const markDepositIncome = (expenseId: string) => answerFlagAction({ action: 'deposit_income', expenseId })
export const markWalletOwn = (incomeId: string) => answerFlagAction({ action: 'wallet_own', incomeId })
export const undoTopupRepair = (expenseId: string) => answerFlagAction({ action: 'topup_undo', expenseId })

/** Answers or changes what a card credit was (D47). `earlier` counts other automatic rows a change has not touched yet. */
export async function answerCardCreditAction(paymentId: string, label: CardCreditLabel, applyToEarlier: boolean): Promise<{ ok: boolean; earlier: number }> {
  const res = await postFlagAction({ action: 'card_credit', paymentId, label, applyToEarlier })
  if (!res?.ok) return { ok: false, earlier: 0 }
  const json = (await res.json().catch(() => null)) as { earlier?: number } | null
  return { ok: true, earlier: json?.earlier ?? 0 }
}
