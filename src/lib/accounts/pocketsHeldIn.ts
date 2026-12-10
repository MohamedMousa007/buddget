import type { SavingsAccount } from '@/lib/store/types'

/** The pockets (and goal savings) that hold money inside one account, by display name: where its set-aside money is. */
export function pocketsHeldIn(
  savings: readonly SavingsAccount[],
  accountId: string,
  nameOf: (s: SavingsAccount) => string,
): string[] {
  return savings.filter((s) => s.heldInPaymentMethodId === accountId && s.currentBalance > 0).map(nameOf)
}
