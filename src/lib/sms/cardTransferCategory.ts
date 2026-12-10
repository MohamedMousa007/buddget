import type { ServiceClient } from '@/lib/supabase/service'
import { cardMoveCategory, isCreditSourceType } from '@/lib/accounts/transferTarget'

/**
 * The category a server write that means "Transfer" must use (ui-1210 T-1): Transfer, unless the money left a credit card
 * or BNPL plan, which makes it a D46 cash advance (Cash out into Cash, else Top up). `review` asks the user to check a
 * cash advance into a bank or an unknown account. One read of at most two accounts, by id.
 */
/** The row's flags plus `card_cash_advance` when the move asks for review; undefined when nothing changes. */
export function withCashAdvanceFlag(flags: readonly string[] | null | undefined, review: boolean): string[] | undefined {
  if (!review || flags?.includes('card_cash_advance')) return undefined
  return [...(flags ?? []), 'card_cash_advance']
}

export async function transferCategoryFor(
  service: ServiceClient,
  userId: string,
  fromId: string | null,
  toId: string | null,
): Promise<{ category: 'Transfer' | 'ATM Cash Withdrawal' | 'Top up'; review: boolean }> {
  if (!fromId) return { category: 'Transfer', review: false }
  const { data } = await service.from('payment_methods').select('id, type').eq('user_id', userId).in('id', toId ? [fromId, toId] : [fromId])
  const typeOf = (id: string | null) => data?.find((m) => m.id === id)?.type ?? null
  return isCreditSourceType(typeOf(fromId)) ? cardMoveCategory(typeOf(toId)) : { category: 'Transfer', review: false }
}
