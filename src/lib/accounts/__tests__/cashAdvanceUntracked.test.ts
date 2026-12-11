// iOS final check (dev bf1a8942), 1b: an ATM withdrawal on a credit card with Cash untracked raised what is owed but left
// Cash "Not tracked", so net worth fell by the whole advance. D46: owed, Cash credited, net worth unchanged. Council
// verdict (docs/qa/prelaunch/council-cash-advance-untracked.md): money moved into an untracked Cash starts tracking it
// at 0 just before that row. Written through the store's own addExpense, with the row the expense sheet writes.
import { beforeEach, describe, expect, it } from 'vitest'
import { useFinanceStore } from '@/lib/store/useFinanceStore'
import { accountsBasisFor } from '../netWorthBasis'
import { computeBalances } from '../balance'
import { ensureCashAccount, setOpeningBalance } from '../actions'
import { CASH_OUT_CATEGORY, cashOutDestination } from '../cashOutRow'
import { cashOpeningPatch } from '../cashOpening'
import { isTracked } from '../kinds'
import { ledgerOf } from '@/lib/savings/pocketHome'
import { calculateDebtRemaining } from '@/lib/utils/calculations'
import { principalAccount, principalLegFields, principalMovesByDefault } from '@/lib/debts/principalLeg'

const s = () => useFinanceStore.getState()
const USER = '00000000-0000-4000-8000-0000000000c1'
const DAY = 86_400_000
const iso = (ms: number) => new Date(ms).toISOString()

let card = ''
let cardDebt = ''
const cashId = () => ensureCashAccount()
const owed = () => { const st = s(); const d = st.debts.find((x) => x.id === cardDebt)!; return calculateDebtRemaining(d, st.debtPayments, { expenses: st.expenses, exchangeRates: st.exchangeRates, allDebts: st.debts }) }
const assets = () => accountsBasisFor({ ...ledgerOf(s()), convert: (v: number) => v } as never, 'EGP').accountsBasis ?? 0
const netWorth = () => assets() - owed()
const cash = () => s().paymentMethods.find((m) => m.id === cashId())!
const cashBalance = () => computeBalances(ledgerOf(s())).get(cashId())?.balance

/** The row the expense sheet writes for Category ATM, Paid with the card (useAddExpenseSheet). */
function atm(amount: number, at: number, from = card) {
  s().addExpense({
    date: iso(at).slice(0, 10), occurredAt: iso(at), description: 'Withdrawal', category: CASH_OUT_CATEGORY, amount, currency: 'EGP',
    paymentMethodId: from, toPaymentMethodId: cashOutDestination(CASH_OUT_CATEGORY, from, undefined, ensureCashAccount()), isRecurring: false,
  })
}

describe('cash advance into an untracked Cash (D46)', () => {
  beforeEach(() => {
    s().reset()
    useFinanceStore.setState((st) => ({ profile: { ...st.profile, id: USER }, settings: { ...st.settings, baseCurrency: 'EGP' } }))
    cashDebtSetup()
  })
  function cashDebtSetup() {
    cardDebt = s().addCreditCardDebt({ name: 'CIB Credit', startingBalance: 4000, currency: 'EGP', creditLimit: 30000 } as never, { name: 'CIB Credit' })
    card = s().debts.find((d) => d.id === cardDebt)!.linkedPaymentMethodId!
    ensureCashAccount()
  }

  it('owed rises by the advance, Cash starts tracking with it, net worth does not move', () => {
    expect(isTracked(cash())).toBe(false)
    const nw = netWorth()
    const before = owed()
    atm(2000, Date.now() - 60_000)
    expect(owed()).toBe(before + 2000)
    expect(isTracked(cash())).toBe(true)
    expect(cash().openingBalance).toBe(0)
    expect(cashBalance()).toBe(2000)
    expect(netWorth()).toBe(nw)
  })

  it('a second advance adds to it; deleting the first takes it back out (the advance stays a ledger row)', () => {
    atm(2000, Date.now() - 120_000)
    atm(500, Date.now() - 60_000)
    expect(cashBalance()).toBe(2500)
    s().deleteExpense(s().expenses.find((e) => e.amount === 2000)!.id)
    expect(cashBalance()).toBe(500)
    expect(isTracked(cash())).toBe(true)
  })

  it('cash spent before the advance stays inside the opening; cash spent after comes out of it', () => {
    const t = Date.now() - 3 * DAY
    s().addExpense({ date: iso(t - DAY).slice(0, 10), occurredAt: iso(t - DAY), description: 'Lunch', category: 'Food', amount: 300, currency: 'EGP', paymentMethodId: cashId(), isRecurring: false })
    atm(2000, t)
    s().addExpense({ date: iso(t + DAY).slice(0, 10), occurredAt: iso(t + DAY), description: 'Taxi', category: 'Transport', amount: 200, currency: 'EGP', paymentMethodId: cashId(), isRecurring: false })
    expect(cashBalance()).toBe(1800)
  })

  it('an advance dated before the automatic opening moves the opening back to it (backdated row, a second device)', () => {
    atm(2000, Date.now() - DAY)
    atm(700, Date.now() - 5 * DAY)
    expect(cashBalance()).toBe(2700)
    expect(cash().openingAt).toBe(iso(new Date(s().expenses.find((e) => e.amount === 700)!.occurredAt!).getTime() - 1))
  })

  it('a balance the user set is never moved: a backdated advance before it is inside it', () => {
    setOpeningBalance(cashId(), 5000, new Date(Date.now() - DAY))
    atm(1000, Date.now() - 2 * DAY)
    expect(cash().openingBalance).toBe(5000)
    expect(cashBalance()).toBe(5000)
  })

  it('a bank ATM withdrawal into an untracked Cash keeps net worth too', () => {
    const bank = s().addPaymentMethod({ name: 'CIB', type: 'bank_account', currency: 'EGP', isDefault: true })
    setOpeningBalance(bank, 10000, new Date(Date.now() - 10 * DAY))
    const nw = netWorth()
    atm(3000, Date.now() - 60_000, bank)
    expect(cashBalance()).toBe(3000)
    expect(netWorth()).toBe(nw)
  })

  it('catch-up: an advance already in the ledger with Cash untracked (synced or from an older build) starts tracking on the next pass', () => {
    const at = Date.now() - DAY
    useFinanceStore.setState((st) => ({ expenses: [...st.expenses, { id: 'x1', date: iso(at).slice(0, 10), occurredAt: iso(at), description: 'Withdrawal', category: CASH_OUT_CATEGORY, amount: 1500, currency: 'EGP', paymentMethodId: card, toPaymentMethodId: cashId(), isRecurring: false, amountInBaseCurrency: 1500, createdAt: iso(at), updatedAt: iso(at) } as never] }))
    expect(isTracked(cash())).toBe(false)
    s().startCashTracking()
    expect(cashBalance()).toBe(1500)
    expect(cashOpeningPatch(s())).toBeNull()
  })

  it('nothing moved into Cash: Cash stays untracked', () => {
    s().addExpense({ date: iso(Date.now()).slice(0, 10), description: 'Shoes', category: 'Shopping', amount: 900, currency: 'EGP', paymentMethodId: card, isRecurring: false })
    expect(isTracked(cash())).toBe(false)
  })
})

// The borrow sheet's write (useAddDebtSheet): the leg account from "Received in", the default "it arrived" answer,
// then `principalLegFields` merged into the payload of the store's own addDebt.
describe('a borrow received into an untracked Cash (same verdict)', () => {
  beforeEach(() => {
    s().reset()
    useFinanceStore.setState((st) => ({ profile: { ...st.profile, id: USER }, settings: { ...st.settings, baseCurrency: 'EGP' } }))
    ensureCashAccount()
  })
  function borrow(amount: number, at: number) {
    const acct = principalAccount(cashId(), s().paymentMethods, 'i_owe')
    expect(acct?.id).toBe(cashId())
    expect(principalMovesByDefault(acct!, at)).toBe(true)
    return s().addDebt({
      name: '', person: 'Brother', personName: 'Brother', startingBalance: amount, currency: 'EGP', isGold: false, debtType: 'personal', direction: 'i_owe', status: 'active', receivedVia: 'cash', emoji: '💳',
      ...principalLegFields(acct!, amount, 'EGP', iso(at)),
    } as never)
  }
  const owedAll = () => { const st = s(); return st.debts.reduce((t, d) => t + calculateDebtRemaining(d, st.debtPayments, { expenses: st.expenses, exchangeRates: st.exchangeRates, allDebts: st.debts }), 0) }

  it('Cash starts tracking with the borrowed money and net worth does not move', () => {
    const nw = assets() - owedAll()
    borrow(12000, Date.now() - 60_000)
    expect(isTracked(cash())).toBe(true)
    expect(cashBalance()).toBe(12000)
    expect(assets() - owedAll()).toBe(nw)
  })

  it('money lent out of an untracked Cash writes no leg and starts nothing', () => {
    expect(principalAccount(cashId(), s().paymentMethods, 'they_owe')).toBeNull()
  })
})
