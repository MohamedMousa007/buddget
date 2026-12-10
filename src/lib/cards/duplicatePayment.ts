import type { DebtPayment } from '@/lib/store/types'

const WINDOW_MS = 3 * 86_400_000
const dayMs = (p: Pick<DebtPayment, 'date'>) => new Date(`${p.date.slice(0, 10)}T12:00:00`).getTime()

/**
 * CARD-AUDIT-1 council: a card in credit may hold a payment booked twice (a second bank message, a second tap). Returns the ids
 * of payments to `cardDebtId` that share their amount with another payment to it within 3 days; empty when the card holds no
 * credit, so an ordinary pair of equal payments is never flagged. Card credits that are not payments (D47 labels) are left out.
 */
export function possibleDuplicatePayments(cardDebtId: string, payments: readonly DebtPayment[], credit: number): string[] {
  if (!(credit > 0)) return []
  const own = payments.filter((p) => p.debtId === cardDebtId && !p.creditLabel)
  const hits = new Set<string>()
  for (const a of own) {
    for (const b of own) {
      if (a.id >= b.id || Math.abs(a.amountPaid - b.amountPaid) > 0.005) continue
      if (Math.abs(dayMs(a) - dayMs(b)) <= WINDOW_MS) { hits.add(a.id); hits.add(b.id) }
    }
  }
  return [...hits]
}
