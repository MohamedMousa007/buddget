import { beforeEach, describe, expect, it } from 'vitest'
import { useFinanceStore } from '@/lib/store/useFinanceStore'
import { computeBalances } from '@/lib/accounts/balance'
import { accountsBasisFor } from '@/lib/accounts/netWorthBasis'
import { setOpeningBalance } from '@/lib/accounts/actions'
import { computeNetWorth } from '@/lib/savings/netWorth'
import { computeMonthlyStats } from '@/lib/utils/monthlyStats'
import { cycleKeyFor } from '@/lib/settings/payCycle'
import { localTodayISO } from '@/lib/utils/localDate'
import { debtFromRow, debtToRow } from '@/lib/supabase/remote/mappers/debtMapper'
import { debtPaidByDebt, liveDebts } from '@/lib/budget/liveLinks'
import { owedDebtOverdue } from '@/lib/debts/debtSchedule'
import type { DebtRow } from '@/lib/supabase/remote/types'
import type { Debt, DebtCurrency } from '@/lib/store/types'
import { principalAccount, principalLegFields } from '../principalLeg'
import { recordRepaymentFromIncome, repaymentSuggestions } from '../receivables'

/** D43: money owed to the user is a receivable. Lending and repayment move cash and the receivable, never income, spending or net worth. */
const DAY = 86_400_000
const START = 20_000
const s = () => useFinanceStore.getState()
const base = () => s().settings.baseCurrency
const ago = (days: number) => new Date(Date.now() - days * DAY)
const ledger = () => ({
  paymentMethods: s().paymentMethods, expenses: s().expenses, incomeEvents: s().incomeEvents, debts: s().debts, debtPayments: s().debtPayments,
  savingsTransactions: s().savingsTransactions, savingsAccounts: s().savingsAccounts, adjustments: s().accountAdjustments,
  convert: (a: number, f: string, t: string) => (f === t ? a : null),
})
const stats = (monthFilter = cycleKeyFor(new Date(), s().settings.monthStartDay)) => {
  const st = s()
  return computeMonthlyStats({
    expenses: st.expenses, incomeSources: st.incomeSources, incomeEvents: st.incomeEvents, budgetCategories: st.budgetCategories,
    budgetPlans: st.budgetPlans, budgetPlanActivations: st.budgetPlanActivations, activeBudgetPlanId: st.activeBudgetPlanId,
    savingsHoldings: st.savingsHoldings, savingsAccounts: st.savingsAccounts, savingsTransactions: st.savingsTransactions,
    debts: st.debts, debtPayments: st.debtPayments, settings: st.settings, exchangeRates: st.exchangeRates,
    goldPricePerGram: 0, goldPriceAvailable: false, monthFilter, trustLocalFinance: true,
  })
}
const flow = (monthFilter?: string) => {
  const m = stats(monthFilter)
  return { income: m.totalIncome, spent: m.totalSpent, spend: m.totalSpentExcludingSavings, cashOutflow: m.cashOutflow }
}
const netWorth = () => {
  const st = s()
  const m = stats()
  return computeNetWorth({
    ...accountsBasisFor(ledger(), base()), savingsAccounts: [], investmentHoldings: [], debts: st.debts, settings: st.settings,
    exchangeRates: st.exchangeRates, goldPricePerGram: 0, goldPriceAvailable: false, lookup: () => null,
    debtRemaining: m.debtRemainingTotal, receivablesRemaining: m.receivableRemainingTotal,
  } as never).netWorth
}

describe('money owed to you (D43)', () => {
  let cib = ''
  const bal = () => computeBalances(ledger()).get(cib)?.balance
  const lend = (amount = 5000, leg = true, over: Partial<Debt> = {}) => {
    const account = principalAccount(cib, s().paymentMethods)!
    const id = s().addDebt({
      name: 'Car repair', person: 'Omar', personName: 'Omar', startingBalance: amount, currency: base() as DebtCurrency, isGold: false,
      debtType: 'personal', direction: 'they_owe', status: 'active', receivedVia: 'cash',
      ...(leg ? principalLegFields(account, amount, base() as DebtCurrency, ago(1).toISOString()) : {}), ...over,
    })
    // Round-trip the sync mapper so every field the server stores survives.
    useFinanceStore.setState((st) => ({ debts: st.debts.map((d) => (d.id === id ? debtFromRow(debtToRow(d, 'user') as DebtRow) : d)) }))
    return id
  }
  const receive = (debtId: string, amount: number) =>
    s().addDebtPayment({ debtId, date: localTodayISO(), amountPaid: amount, originalAmount: amount, paymentCurrency: base(), paymentMethodId: cib })
  const owed = () => stats().receivableRemainingTotal
  const debt = (id: string) => s().debts.find((d) => d.id === id)!

  beforeEach(() => {
    s().reset()
    cib = s().addPaymentMethod({ name: 'CIB', type: 'bank_account', currency: base(), isDefault: true })
    setOpeningBalance(cib, START, ago(10))
  })

  it('the bug: lending 5,000 from an account no longer drops net worth (the money owed is an asset)', () => {
    const nw = netWorth()
    const before = flow()
    lend()
    expect(bal()).toBe(START - 5000)
    expect(owed()).toBe(5000)
    expect(netWorth()).toBe(nw)
    expect(flow()).toEqual(before)
  })

  it('the bug: being paid back is money in, never income, spending or a net worth gain', () => {
    const id = lend()
    const nw = netWorth()
    const before = flow()
    receive(id, 5000)
    expect(bal()).toBe(START)
    expect(owed()).toBe(0)
    expect(netWorth()).toBe(nw)
    expect(flow()).toEqual(before)
    expect(s().expenses).toHaveLength(0)
    expect(s().incomeEvents).toHaveLength(0)
  })

  it('a partial repayment lowers what is owed and raises cash by the same amount', () => {
    const id = lend()
    const nw = netWorth()
    receive(id, 2000)
    expect(owed()).toBe(3000)
    expect(bal()).toBe(START - 3000)
    expect(netWorth()).toBe(nw)
    receive(id, 3000)
    expect(owed()).toBe(0)
    expect(netWorth()).toBe(nw)
  })

  it('a receivable is never a liability: debts total, payoff lines, paid-by-debt and overdue checks leave it out', () => {
    const id = lend(5000, true, { goal: { targetDate: localTodayISO(ago(5)), paymentFrequency: 'monthly', calculatedAmount: 5000 } })
    receive(id, 1000)
    const st = s()
    const ctx = { debtPayments: st.debtPayments, expenses: st.expenses, base: base(), rates: st.exchangeRates, goldPricePerGram: 0, goldPriceAvailable: false }
    expect(stats().debtRemainingTotal).toBe(0)
    expect(liveDebts(st.debts, ctx as never)).toEqual([])
    expect(debtPaidByDebt(st.debts, ctx as never, cycleKeyFor(new Date(), st.settings.monthStartDay), st.settings.monthStartDay)).toEqual({})
    expect(owedDebtOverdue(st.debts, { payments: st.debtPayments, recurring: [], remaining: () => 4000 } as never, new Date())).toBe(false)
  })

  it('writing it off is dated, removes it from net worth and leaves past months and past repayments alone', () => {
    const id = lend(5000, false)
    receive(id, 1000)
    const lastMonth = cycleKeyFor(ago(40), s().settings.monthStartDay)
    const before = { past: flow(lastMonth), now: flow(), bal: bal(), pays: s().debtPayments.length }
    const nw = netWorth()
    s().writeOffDebt(id, '2026-12-02T10:00:00.000Z')
    const d = debt(id)
    expect(d).toMatchObject({ status: 'cleared', writtenOffAt: '2026-12-02T10:00:00.000Z', writtenOffAmount: 4000, clearedAt: '2026-12-02' })
    expect(owed()).toBe(0)
    expect(netWorth()).toBe(nw - 4000)
    expect({ past: flow(lastMonth), now: flow(), bal: bal(), pays: s().debtPayments.length }).toEqual(before)
    // The write-off survives the sync mapper.
    expect(debtFromRow(debtToRow(d, 'user') as DebtRow)).toMatchObject({ writtenOffAt: d.writtenOffAt, writtenOffAmount: 4000 })
  })

  it('settling what was fully paid back is not a write-off', () => {
    const id = lend(5000, false)
    receive(id, 5000)
    useFinanceStore.setState((st) => ({ debts: st.debts.map((d) => (d.id === id ? { ...d, status: 'active' as const } : d)) }))
    s().writeOffDebt(id)
    expect(debt(id).status).toBe('cleared')
    expect(debt(id).writtenOffAt).toBeUndefined()
  })

  it('only money owed to the user can be written off', () => {
    const id = s().addDebt({ name: 'Bank', person: 'Bank', startingBalance: 1000, currency: base() as DebtCurrency, isGold: false, debtType: 'personal', direction: 'i_owe', status: 'active', receivedVia: 'cash' })
    s().writeOffDebt(id)
    expect(debt(id).status).toBe('active')
    expect(debt(id).writtenOffAt).toBeUndefined()
  })

  it('removing a repayment from a written-off debt reopens it and drops the write-off', () => {
    const id = lend(5000, false)
    receive(id, 1000)
    s().writeOffDebt(id)
    s().deleteDebtPayment(s().debtPayments[0].id)
    expect(debt(id)).toMatchObject({ status: 'active', writtenOffAt: undefined, writtenOffAmount: undefined })
    expect(owed()).toBe(5000)
  })

  it('deleting it keeps every repayment as plain money in, linked to nothing', () => {
    const id = lend(5000, false)
    receive(id, 2000)
    const before = flow()
    s().deleteDebt(id)
    expect(s().debts.some((d) => d.id === id)).toBe(false)
    expect(s().debtPayments).toHaveLength(0)
    expect(bal()).toBe(START + 2000)
    expect(s().accountAdjustments.filter((a) => a.reason === 'manual_update')).toEqual([expect.objectContaining({ paymentMethodId: cib, delta: 2000 })])
    expect(s().incomeEvents).toHaveLength(0)
    expect(flow()).toEqual(before)
  })

  describe('a bank message for an incoming transfer', () => {
    const smsIncome = (amount: number, name: string) => {
      s().addIncomeEvent({ name, amount, currency: base(), receivedDate: localTodayISO(), status: 'confirmed', paymentMethodId: cib, sourceType: 'other', smsLogId: `sms-${amount}` } as never)
      return s().incomeEvents.at(-1)!
    }

    it('is offered as a possible repayment by person or amount, never linked by itself', () => {
      const id = lend(5000, false)
      const byName = smsIncome(700, 'Transfer from OMAR HASSAN')
      const byAmount = smsIncome(5000, 'IPN credit')
      const neither = smsIncome(123, 'Salary ACME')
      const st = s()
      expect(repaymentSuggestions(byName, st.debts, st.debtPayments).map((d) => d.id)).toEqual([id])
      expect(repaymentSuggestions(byAmount, st.debts, st.debtPayments).map((d) => d.id)).toEqual([id])
      expect(repaymentSuggestions(neither, st.debts, st.debtPayments)).toEqual([])
      expect(s().debtPayments).toHaveLength(0)
      expect(s().incomeEvents).toHaveLength(3)
    })

    it('accepted, it becomes the repayment: out of income, owed goes down, the account is credited once', () => {
      const id = lend(5000, false)
      const ev = smsIncome(2000, 'Transfer from Omar')
      const balWithIncome = bal()
      expect(flow().income).toBe(2000)
      expect(recordRepaymentFromIncome(ev.id, id)).toBe(true)
      expect(s().incomeEvents).toHaveLength(0)
      expect(flow().income).toBe(0)
      expect(owed()).toBe(3000)
      expect(bal()).toBe(balWithIncome)
      expect(s().debtPayments).toEqual([expect.objectContaining({ debtId: id, amountPaid: 2000, paymentMethodId: cib })])
    })

    it('a repayment above what is still owed is refused and nothing changes', () => {
      const id = lend(1000, false)
      const ev = smsIncome(2000, 'Transfer from Omar')
      expect(recordRepaymentFromIncome(ev.id, id)).toBe(false)
      expect(s().incomeEvents).toHaveLength(1)
      expect(s().debtPayments).toHaveLength(0)
    })
  })
})
