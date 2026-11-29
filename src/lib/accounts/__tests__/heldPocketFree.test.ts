import { beforeEach, describe, expect, it } from 'vitest'
import { useFinanceStore } from '@/lib/store/useFinanceStore'
import { computeBalances } from '@/lib/accounts/balance'
import { setAside } from '@/lib/accounts/actions'
import { ledgerOf } from '@/lib/savings/pocketHome'
import { coveredParts, shortOf, shortfallEpisodes } from '@/lib/savings/shortfall'
import type { PaymentMethod } from '@/lib/store/types'

/**
 * Council 2026-11-29: a pocket held in an account is Release-only (no spend or pay-debt from it), which retires e2e D3.
 * These pin what Free to spend does around it: (a) set aside, release, then spend; (b) the account drops below what is
 * held in it.
 */
const S = () => useFinanceStore.getState()
const HOUR = 3_600_000
const ago = (h: number) => new Date(Date.now() - h * HOUR)
const cib = { id: 'cib', name: 'CIB Current', type: 'bank_account', currency: 'EGP', isDefault: false, createdAt: '2026-01-01', openingBalance: 20_000, openingAt: ago(240).toISOString() } as PaymentMethod
const cibNow = () => computeBalances(ledgerOf(S())).get('cib')!
const pocket = () => S().savingsAccounts[0]
const spend = (amount: number, h: number) => S().addExpense({
  description: 'Rent', amount, currency: 'EGP', category: 'Housing', date: ago(h).toISOString().slice(0, 10), occurredAt: ago(h).toISOString(), paymentMethodId: 'cib',
} as never)

beforeEach(() => {
  useFinanceStore.setState({
    paymentMethods: [cib], savingsAccounts: [], savingsTransactions: [], incomeEvents: [], goals: [], expenses: [], debtPayments: [], debts: [], accountAdjustments: [],
    settings: { ...S().settings, baseCurrency: 'EGP' },
  })
  S().addSavingsAccount({ name: 'Rainy day', category: 'savings', type: 'bank', currency: 'EGP', heldInPaymentMethodId: 'cib' } as never)
  setAside('cib', pocket().id, 15_000, 'EGP', ago(3))
})

describe('held pocket and Free to spend', () => {
  it('15,000 held in CIB: the balance stays, Free to spend drops by what is held', () => {
    expect(cibNow()).toMatchObject({ balance: 20_000, held: 15_000, free: 5_000 })
  })

  it('(a) Release, then a 5,000 CIB expense: nothing held, Free to spend = balance = 15,000', () => {
    expect(S().releasePart(pocket().id, 15_000, { occurredAt: ago(2).toISOString() })).toBe(true)
    expect(cibNow()).toMatchObject({ balance: 20_000, held: 0, free: 20_000 })
    spend(5_000, 1)
    expect(cibNow()).toMatchObject({ balance: 15_000, held: 0, free: 15_000 })
    expect(shortOf(ledgerOf(S()), 'cib')).toBe(0)
  })

  it('(a) a partial release frees exactly that much', () => {
    S().releasePart(pocket().id, 6_000, { occurredAt: ago(2).toISOString() })
    spend(5_000, 1)
    expect(cibNow()).toMatchObject({ balance: 15_000, held: 9_000, free: 6_000 })
  })

  it('(b) the balance falls below what is held: the shortfall is named, the pocket counts only what is still there', () => {
    spend(8_000, 1)
    const b = cibNow()
    expect(b).toMatchObject({ balance: 12_000, held: 15_000 })
    // Free to spend is negative by exactly the shortfall: explained, never a stray number.
    expect(b.free).toBe(-3_000)
    expect(shortOf(ledgerOf(S()), 'cib')).toBe(3_000)
    // The drop opens a shortfall episode: the Accounts "CIB is short 3,000" prompt asks where the money went.
    expect(shortfallEpisodes(ledgerOf(S()))).toEqual([expect.objectContaining({ accountId: 'cib', short: 3_000 })])
    // Goal progress reads covered amounts: never more than the account still has.
    const covered = coveredParts(ledgerOf(S()), [])
    expect(covered.get(pocket().id)).toBe(12_000)
  })

  it('(b) more set aside than the account has free is refused, so held money cannot be invented', () => {
    expect(S().setAsideInPart(pocket().id, 5_001)).toBe(false)
    expect(cibNow().held).toBe(15_000)
  })
})
