import { describe, expect, it } from 'vitest'
import type { ServiceClient } from '@/lib/supabase/service'
import { transferCategoryFor, withCashAdvanceFlag } from './cardTransferCategory'

/** ui-1210 T-1, server side: every SMS write that means Transfer asks this first. */
const methods = [
  { id: 'card', user_id: 'u1', type: 'credit_card' }, { id: 'bnpl', user_id: 'u1', type: 'bnpl' }, { id: 'cash', user_id: 'u1', type: 'cash' },
  { id: 'wallet', user_id: 'u1', type: 'wallet' }, { id: 'bank', user_id: 'u1', type: 'bank_account' }, { id: 'debit', user_id: 'u1', type: 'debit_card' },
]
function service(): ServiceClient {
  const from = () => {
    let ids: string[] = []
    const q = { select: () => q, eq: () => q, in: (_c: string, v: string[]) => { ids = v; return q }, then: (res: (v: unknown) => unknown) => res({ data: methods.filter((m) => ids.includes(m.id)), error: null }) }
    return q
  }
  return { from } as unknown as ServiceClient
}

describe('transferCategoryFor', () => {
  it('keeps Transfer for an account that holds money, including a debit card', async () => {
    expect(await transferCategoryFor(service(), 'u1', 'bank', 'wallet')).toEqual({ category: 'Transfer', review: false })
    expect(await transferCategoryFor(service(), 'u1', 'debit', 'bank')).toEqual({ category: 'Transfer', review: false })
    expect(await transferCategoryFor(service(), 'u1', null, 'bank')).toEqual({ category: 'Transfer', review: false })
  })
  it('a credit card or BNPL source is a cash advance: Cash out into Cash, Top up into a wallet, Top up to check otherwise', async () => {
    expect(await transferCategoryFor(service(), 'u1', 'card', 'cash')).toEqual({ category: 'ATM Cash Withdrawal', review: false })
    expect(await transferCategoryFor(service(), 'u1', 'card', 'wallet')).toEqual({ category: 'Top up', review: false })
    expect(await transferCategoryFor(service(), 'u1', 'bnpl', 'bank')).toEqual({ category: 'Top up', review: true })
    expect(await transferCategoryFor(service(), 'u1', 'card', null)).toEqual({ category: 'Top up', review: true })
  })
})

describe('withCashAdvanceFlag', () => {
  it('adds the flag once, only when review is asked', () => {
    expect(withCashAdvanceFlag(['date_unsure'], true)).toEqual(['date_unsure', 'card_cash_advance'])
    expect(withCashAdvanceFlag(null, true)).toEqual(['card_cash_advance'])
    expect(withCashAdvanceFlag(['card_cash_advance'], true)).toBeUndefined()
    expect(withCashAdvanceFlag(['date_unsure'], false)).toBeUndefined()
  })
})
