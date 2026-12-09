import type { DebtPayment } from '@/lib/store/types'

const at = (p: DebtPayment) => p.occurredAt ?? p.date

/** D47: the card credits still waiting for an answer, at most one per learning key (the oldest). Derived, never queued or pushed. */
export function pendingCardQuestions(payments: readonly DebtPayment[]): DebtPayment[] {
  const seen = new Set<string>()
  return payments
    .filter((p) => p.creditKey && !p.creditAnsweredAt)
    .sort((a, b) => at(a).localeCompare(at(b)))
    .filter((p) => !seen.has(`${p.debtId}|${p.creditKey}`) && !!seen.add(`${p.debtId}|${p.creditKey}`))
}
