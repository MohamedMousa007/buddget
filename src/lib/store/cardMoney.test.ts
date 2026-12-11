import { beforeEach, describe, expect, it } from 'vitest'
import { useFinanceStore } from '@/lib/store/useFinanceStore'
import { computeBalances } from '@/lib/accounts/balance'
import { accountsBasisFor } from '@/lib/accounts/netWorthBasis'
import { cashOut, closeAccount, ensureCashAccount, setOpeningBalance } from '@/lib/accounts/actions'
import { availableCredit, cardDetails } from '@/lib/accounts/cardDetails'
import { confirmProvisional } from '@/lib/accounts/provisional'
import { computeNetWorth } from '@/lib/savings/netWorth'
import { computeMonthlyStats } from '@/lib/utils/monthlyStats'
import { cycleKeyFor } from '@/lib/settings/payCycle'
import { localTodayISO } from '@/lib/utils/localDate'
import { defaultMethodId } from '@/lib/accounts/resolve'
import { liveDebts } from '@/lib/budget/liveLinks'
import { computeDebtPaymentRecord } from '@/lib/utils/calculations'
import { cardPaySource, debtPayMethodId } from '@/lib/debts/debtPayMethod'
import type { Currency, DebtCurrency, PaymentMethod } from '@/lib/store/types'
import { cashOutDestination, cashOutEditPatch, isCashOut } from '@/lib/accounts/cashOutRow'
import { executeActionItem, type AIActionHandlerContext } from '@/lib/ai/aiActionHandlers'
import { logMoneyIn, moneyInDefaultMethodId } from '@/lib/cards/moneyIntoCard'

/**
 * Credit card money, end to end through the store's own write paths (LOGIC_SPEC §4.1, §4.3, §4.10): a purchase is spending in its
 * category (accrual) and raises what the card owes; it is not cash out. Paying the bill is the cash out and lowers what is owed.
 */
const DAY = 86_400_000
const START = 20_000
const s = () => useFinanceStore.getState()
const base = () => s().settings.baseCurrency
const ledger = () => ({
  paymentMethods: s().paymentMethods, expenses: s().expenses, incomeEvents: s().incomeEvents, debts: s().debts, debtPayments: s().debtPayments,
  savingsTransactions: s().savingsTransactions, savingsAccounts: s().savingsAccounts, adjustments: s().accountAdjustments,
  convert: (a: number, f: string, t: string) => (f === t ? a : null),
})
const stats = () => {
  const st = s()
  return computeMonthlyStats({
    expenses: st.expenses, incomeSources: st.incomeSources, incomeEvents: st.incomeEvents, budgetCategories: st.budgetCategories,
    budgetPlans: st.budgetPlans, budgetPlanActivations: st.budgetPlanActivations, activeBudgetPlanId: st.activeBudgetPlanId,
    savingsHoldings: st.savingsHoldings, savingsAccounts: st.savingsAccounts, savingsTransactions: st.savingsTransactions,
    debts: st.debts, debtPayments: st.debtPayments, settings: st.settings, exchangeRates: st.exchangeRates,
    goldPricePerGram: 0, goldPriceAvailable: false, monthFilter: cycleKeyFor(new Date(), st.settings.monthStartDay), trustLocalFinance: true,
  })
}
const netWorth = () => {
  const st = s()
  return computeNetWorth({
    ...accountsBasisFor(ledger(), base()), savingsAccounts: [], investmentHoldings: [], debts: st.debts, settings: st.settings,
    exchangeRates: st.exchangeRates, goldPricePerGram: 0, goldPriceAvailable: false, lookup: () => null, debtRemaining: stats().debtRemainingTotal, cardCredit: stats().cardCreditTotal,
  } as never).netWorth
}

let cib = ''
const bal = () => computeBalances(ledger()).get(cib)!
const cardDebt = (pm: string) => s().debts.find((d) => d.debtType === 'credit_card' && d.linkedPaymentMethodId === pm)
const card = (pm: string) => {
  const c = cardDetails(s().paymentMethods.find((m) => m.id === pm)!, s().debts, s().expenses, s().debtPayments, s().exchangeRates)
  if (c.kind !== 'credit') throw new Error('not a credit card')
  return { owed: c.outstanding, credit: c.credit ?? 0, available: availableCredit(c.limit, c.outstanding) }
}
/** The figures one money event moves. */
const figures = (pm: string) => {
  const m = stats()
  return { spend: m.totalSpentExcludingSavings, cashOut: m.cashOutflow, debts: m.debtRemainingTotal, owed: card(pm).owed, cib: bal().balance, free: bal().free, nw: netWorth() }
}
const buy = (pm: string, amount: number, extra: Record<string, unknown> = {}) => {
  s().addExpense({
    date: localTodayISO(), occurredAt: new Date().toISOString(), description: 'Shop', category: 'Shopping', amount,
    currency: base() as Currency, paymentMethodId: pm, isRecurring: false, ...extra,
  } as never)
  return s().expenses.at(-1)!.id
}
/** The Pay card sheet's write: one debt payment from the funding account, no expense. */
const pay = (pm: string, amount: number) => {
  s().addDebtPayment({ debtId: cardDebt(pm)!.id, date: localTodayISO(), occurredAt: new Date().toISOString(), amountPaid: amount, originalAmount: amount, paymentCurrency: base(), paymentMethodId: cib })
  return s().debtPayments.at(-1)!.id
}
/** Cash the user tracks (with an untracked Cash the advance lowers net worth at once and the cash purchase later moves nothing). */
const trackCash = () => {
  const cash = ensureCashAccount()
  setOpeningBalance(cash, 0, new Date(Date.now() - 10 * DAY))
  return cash
}
const addCard = (limit = 10_000, name = 'NBE Visa') => {
  const pm = s().addPaymentMethod({ name, type: 'credit_card', currency: base(), isDefault: false, parentId: cib } as Omit<PaymentMethod, 'id'>)
  s().updateDebt(cardDebt(pm)!.id, { creditLimit: limit })
  return pm
}

beforeEach(() => {
  s().reset()
  cib = s().addPaymentMethod({ name: 'CIB', type: 'bank_account', currency: base(), isDefault: true })
  setOpeningBalance(cib, START, new Date(Date.now() - 10 * DAY))
})

describe('every confirmed credit card has its card debt (the reported bug)', () => {
  it('a card the server created from a bank SMS, once confirmed, owes its purchases instead of counting them as cash out', () => {
    // The SMS route inserts the provisional card on the server; it reaches the store through sync, never addPaymentMethod.
    const pm = 'sms-card'
    useFinanceStore.setState((st) => ({
      paymentMethods: [...st.paymentMethods, { id: pm, name: 'NBE ••1234', type: 'credit_card', currency: base(), last4: '1234', isDefault: false, provisional: true, trackSms: true } as PaymentMethod],
    }))
    s().upsertServerExpense({
      id: 'sms-purchase', date: localTodayISO(), occurredAt: new Date().toISOString(), description: 'Carrefour', category: 'Groceries', amount: 1000,
      currency: base() as Currency, paymentMethodId: pm, isRecurring: false, smsLogId: 'log-1', createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(),
    } as never)
    confirmProvisional(pm)
    expect(cardDebt(pm)).toBeDefined()
    const f = figures(pm)
    expect(f.spend).toBe(1000)
    expect(f.cashOut).toBe(0)
    expect(f.debts).toBe(1000)
    expect(f.owed).toBe(1000)
    expect(f.cib).toBe(START)
    expect(f.nw).toBe(START - 1000)
  })

  it('Undo of the confirm takes the card back to provisional and removes the card debt it created, and only that', () => {
    useFinanceStore.setState((st) => ({ paymentMethods: [...st.paymentMethods, { id: 'p2', name: 'Y', type: 'credit_card', currency: base(), isDefault: false, provisional: true } as PaymentMethod] }))
    const other = addCard()
    const undo = confirmProvisional('p2')
    expect(cardDebt('p2')).toBeDefined()
    undo()
    expect(cardDebt('p2')).toBeUndefined()
    expect(s().paymentMethods.find((m) => m.id === 'p2')?.provisional).toBe(true)
    expect(cardDebt(other)).toBeDefined()
  })

  it('an account changed to a credit card gets its card debt', () => {
    const pm = s().addPaymentMethod({ name: 'Mystery', type: 'other', currency: base(), isDefault: false })
    expect(cardDebt(pm)).toBeUndefined()
    s().updatePaymentMethod(pm, { type: 'credit_card' })
    expect(cardDebt(pm)).toBeDefined()
    s().updatePaymentMethod(pm, { name: 'Renamed' })
    expect(s().debts.filter((d) => d.linkedPaymentMethodId === pm)).toHaveLength(1)
  })

  it('an SMS-guessed card corrected to another type drops its untouched card debt, so its spending is never owed as well', () => {
    useFinanceStore.setState((st) => ({ paymentMethods: [...st.paymentMethods, { id: 'p3', name: 'Z', type: 'credit_card', currency: base(), isDefault: false, provisional: true } as PaymentMethod] }))
    confirmProvisional('p3')
    buy('p3', 700)
    s().updatePaymentMethod('p3', { type: 'prepaid_card' })
    expect(cardDebt('p3')).toBeUndefined()
    expect(stats().debtRemainingTotal).toBe(0)
  })

  it('a card with payments keeps its debt when retyped (history is never dropped)', () => {
    const pm = addCard()
    buy(pm, 1000)
    pay(pm, 200)
    s().updatePaymentMethod(pm, { type: 'other' })
    expect(cardDebt(pm)).toBeDefined()
  })

  it('a provisional card waits for the user (no debt until confirmed); a rejected one never gets one', () => {
    useFinanceStore.setState((st) => ({ paymentMethods: [...st.paymentMethods, { id: 'p1', name: 'X', type: 'credit_card', currency: base(), isDefault: false, provisional: true } as PaymentMethod] }))
    s().updatePaymentMethod('p1', { trackSms: true })
    expect(cardDebt('p1')).toBeUndefined()
    s().updatePaymentMethod('p1', { provisional: false, excluded: true, closedAt: new Date().toISOString() })
    expect(cardDebt('p1')).toBeUndefined()
  })
})

describe('purchase, payment, refund on a card', () => {
  it('a purchase is spending and debt, not cash out; available limit drops; the paying account keeps its balance but not its free money', () => {
    const pm = addCard()
    const before = figures(pm)
    buy(pm, 2400)
    const after = figures(pm)
    expect(after.spend - before.spend).toBe(2400)
    expect(after.cashOut).toBe(before.cashOut)
    expect(after.debts - before.debts).toBe(2400)
    expect(after.cib).toBe(before.cib)
    expect(after.free).toBe(before.free - 2400)
    expect(after.nw).toBe(before.nw - 2400)
    expect(card(pm).available).toBe(10_000 - 2400)
  })

  it('paying the bill (partial, then the rest) is cash out and lowers the debt; never spending; net worth unchanged', () => {
    const pm = addCard()
    buy(pm, 2400)
    const bought = figures(pm)
    pay(pm, 400)
    let f = figures(pm)
    expect(f.spend).toBe(bought.spend)
    expect(f.cashOut).toBe(bought.cashOut + 400)
    expect(f.owed).toBe(2000)
    expect(f.cib).toBe(START - 400)
    expect(f.free).toBe(bought.free)
    expect(f.nw).toBe(bought.nw)
    pay(pm, 2000)
    f = figures(pm)
    expect(f.owed).toBe(0)
    expect(f.debts).toBe(0)
    expect(f.cib).toBe(START - 2400)
    expect(f.nw).toBe(START - 2400)
    expect(card(pm).available).toBe(10_000)
  })

  it('a full refund reverses both the spending and the debt; a partial one the refunded part', () => {
    const pm = addCard()
    const a = buy(pm, 1000)
    const b = buy(pm, 600)
    s().updateExpense(a, { refundKind: 'refunded', refundedAt: localTodayISO() })
    s().updateExpense(b, { refundedAmount: 100 })
    const f = figures(pm)
    expect(f.owed).toBe(500)
    expect(f.spend).toBe(500)
    expect(f.nw).toBe(START - 500)
  })

  // D46 (council 2026-12-03, reversing memory 2026-07-17): money taken out with the card is owed on the card and lands in Cash or
  // the wallet. It is not spending; the purchase later made with that money is, once. The old rule's double count stays guarded.
  it('a cash advance on the card is owed and lowers the available limit; the cash lands in Cash; spending and net worth do not move', () => {
    const pm = addCard()
    const cash = trackCash()
    cashOut(pm, 500, base())
    const f = figures(pm)
    expect(f.owed).toBe(500)
    expect(card(pm).available).toBe(9_500)
    expect(f.debts).toBe(500)
    expect(f.spend).toBe(0)
    expect(f.cashOut).toBe(0)
    expect(computeBalances(ledger()).get(cash)!.balance).toBe(500)
    expect(f.cib).toBe(START)
    expect(f.nw).toBe(START)
  })

  it('spending the advanced cash is spending once: net worth drops by the purchase, not twice', () => {
    const pm = addCard()
    const cash = trackCash()
    cashOut(pm, 500, base())
    buy(cash, 500)
    const f = figures(pm)
    expect(f.spend).toBe(500)
    expect(f.owed).toBe(500)
    expect(f.nw).toBe(START - 500)
  })

  it('a wallet top-up paid with the card (the SMS / held top-up row) is owed on the card and lands in the wallet', () => {
    const pm = addCard()
    const wallet = s().addPaymentMethod({ name: 'Barq', type: 'wallet', currency: base(), isDefault: false })
    setOpeningBalance(wallet, 0, new Date(Date.now() - 10 * DAY))
    s().upsertServerExpense({
      id: 'sms-topup', date: localTodayISO(), occurredAt: new Date().toISOString(), description: 'Barq top up', category: 'Top up', amount: 300,
      currency: base() as Currency, paymentMethodId: pm, toPaymentMethodId: wallet, isRecurring: false, smsLogId: 'log-t', createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(),
    } as never)
    const f = figures(pm)
    expect(f.owed).toBe(300)
    expect(f.spend).toBe(0)
    expect(computeBalances(ledger()).get(wallet)!.balance).toBe(300)
    expect(f.nw).toBe(START)
  })

  it('the advance fee is spending and owed; paying the bill clears the advance and the fee', () => {
    const pm = addCard()
    trackCash()
    cashOut(pm, 500, base())
    buy(pm, 25, { category: 'Other', description: 'Cash advance fee' })
    expect(figures(pm)).toMatchObject({ owed: 525, spend: 25, nw: START - 25 })
    pay(pm, 525)
    expect(figures(pm)).toMatchObject({ owed: 0, spend: 25, cib: START - 525, nw: START - 25 })
  })

  it('interest the card charged is spending when charged and adds to what is owed', () => {
    const pm = addCard()
    buy(pm, 80, { category: 'Other', description: 'Interest charge' })
    expect(figures(pm)).toMatchObject({ owed: 80, spend: 80, cashOut: 0, nw: START - 80 })
  })

  it('changing the limit changes only the available credit', () => {
    const pm = addCard()
    buy(pm, 1000)
    const before = figures(pm)
    s().updateDebt(cardDebt(pm)!.id, { creditLimit: 3000 })
    expect(figures(pm)).toEqual(before)
    expect(card(pm).available).toBe(2000)
  })
})

describe('edits and deletions', () => {
  it('deleting a purchase restores the limit and the debt; deleting a payment restores the debt and the cash', () => {
    const pm = addCard()
    const e = buy(pm, 1000)
    const p = pay(pm, 300)
    s().deleteDebtPayment(p)
    expect(figures(pm)).toMatchObject({ owed: 1000, cib: START })
    s().deleteExpense(e)
    expect(figures(pm)).toMatchObject({ owed: 0, spend: 0, cib: START, nw: START })
    expect(card(pm).available).toBe(10_000)
  })

  it('moving a purchase off the card moves the debt with it', () => {
    const pm = addCard()
    const e = buy(pm, 1000)
    s().updateExpense(e, { paymentMethodId: cib })
    expect(figures(pm)).toMatchObject({ owed: 0, spend: 1000, cib: START - 1000, nw: START - 1000 })
  })

  it('deleting the debt of a used card removes the debt and closes the card; purchases stay spending', () => {
    const pm = addCard()
    buy(pm, 1000)
    pay(pm, 300)
    const before = figures(pm)
    s().deleteDebt(cardDebt(pm)!.id)
    expect(s().paymentMethods.find((m) => m.id === pm)?.closedAt).toBeTruthy()
    expect(cardDebt(pm)).toBeUndefined()
    expect(s().debtPayments).toHaveLength(1)
    expect(stats().totalSpentExcludingSavings).toBe(before.spend)
    expect(bal().balance).toBe(before.cib)
    expect(before.owed).toBe(700)
    expect(netWorth()).toBe(before.nw + 700)
  })

  it('deleting the debt of an already closed card still removes the debt (it is not a silent no-op)', () => {
    const pm = addCard()
    buy(pm, 1000)
    closeAccount(pm)
    expect(s().paymentMethods.find((m) => m.id === pm)?.closedAt).toBeTruthy()
    pay(pm, 300)
    const before = figures(pm)
    const id = cardDebt(pm)!.id
    s().deleteDebt(id)
    expect(s().debts.find((d) => d.id === id)).toBeUndefined()
    expect(bal().balance).toBe(before.cib)
    expect(netWorth()).toBe(before.nw + 700)
  })

  it('deleting a card debt keeps a paired payment (payment + expense) counted once: the bank drops once', () => {
    const pm = addCard()
    buy(pm, 1000)
    const d = cardDebt(pm)!
    s().addDebtPaymentWithExpense(
      { debtId: d.id, date: localTodayISO(), occurredAt: new Date().toISOString(), amountPaid: 300, originalAmount: 300, paymentCurrency: base(), paymentMethodId: cib },
      { date: localTodayISO(), description: 'Card payment', category: 'Debt', amount: 300, currency: base() as Currency, paymentMethodId: cib, isRecurring: false, isDebtPayment: true, linkedDebtId: d.id } as never,
    )
    expect(s().debtPayments).toHaveLength(1)
    const before = figures(pm)
    expect(before.cib).toBe(START - 300)
    s().deleteDebt(d.id)
    expect(cardDebt(pm)).toBeUndefined()
    expect(s().debtPayments).toHaveLength(1)
    expect(bal().balance).toBe(START - 300)
    expect(netWorth()).toBe(before.nw + 700)
  })

  it('deleting the debt of a card that still holds set-aside money changes nothing', () => {
    const pm = addCard()
    s().addSavingsAccount({ name: 'Pot', openingBalance: 100, heldInPaymentMethodId: pm } as never)
    const id = cardDebt(pm)!.id
    s().deleteDebt(id)
    expect(s().debts.find((d) => d.id === id)).toBeDefined()
  })

  it('deleting the debt of an unused card removes the card and its debt together', () => {
    const pm = addCard()
    s().deleteDebt(cardDebt(pm)!.id)
    expect(s().paymentMethods.find((m) => m.id === pm)).toBeUndefined()
    expect(cardDebt(pm)).toBeUndefined()
  })

  it('deleting a used card (the sheet and Accounts path) closes it and writes off its debt like deleteDebt; bank unchanged', () => {
    const pm = addCard()
    buy(pm, 1000)
    pay(pm, 300)
    const before = figures(pm)
    expect(s().deletePaymentMethod(pm)).toBe(true)
    expect(s().paymentMethods.find((m) => m.id === pm)?.closedAt).toBeTruthy()
    expect(cardDebt(pm)).toBeUndefined()
    expect(s().debtPayments).toHaveLength(1)
    expect(bal().balance).toBe(before.cib)
    expect(stats().totalSpentExcludingSavings).toBe(before.spend)
    expect(netWorth()).toBe(before.nw + 700)
  })

  it('deleting a card with set-aside money is refused and keeps its debt', () => {
    const pm = addCard()
    buy(pm, 1000)
    s().addSavingsAccount({ name: 'Pot', openingBalance: 100, heldInPaymentMethodId: pm } as never)
    expect(s().deletePaymentMethod(pm)).toBe(false)
    expect(cardDebt(pm)).toBeDefined()
  })

  it('a plan linked to a card debt that is deleted no longer points at it', () => {
    const cardId = s().addDebt({ name: 'Old card', person: '', startingBalance: 500, currency: base() as DebtCurrency, isGold: false, debtType: 'credit_card', direction: 'i_owe', status: 'active' } as never)
    const plan = s().addDebt({
      name: 'TV', person: '', startingBalance: 1200, currency: base() as DebtCurrency, isGold: false, debtType: 'installment', direction: 'i_owe', status: 'active',
      installmentProvider: 'credit_card', linkedCreditCardDebtId: cardId, installmentCount: 6,
    } as never)
    s().deleteDebt(cardId)
    expect(s().debts.find((d) => d.id === plan)?.linkedCreditCardDebtId).toBeUndefined()
  })
})

describe('D47 card credits in the month figures', () => {
  const credit = (pm: string, amount: number, creditLabel: string) =>
    useFinanceStore.setState((st) => ({ debtPayments: [...st.debtPayments, { id: `c-${creditLabel}-${amount}`, debtId: cardDebt(pm)!.id, date: localTodayISO(), amountPaid: amount, createdAt: new Date().toISOString(), creditLabel } as never] }))

  it('a neutral card credit lowers what is owed and appears in no spending, income or cash', () => {
    const pm = addCard()
    buy(pm, 1000)
    credit(pm, 300, 'card_credit')
    expect(figures(pm)).toMatchObject({ owed: 700, spend: 1000, cashOut: 0, cib: START })
    expect(stats().receivedIncome).toBe(0)
  })

  it('cashback lowers what is owed and the month\'s spending', () => {
    const pm = addCard()
    buy(pm, 1000)
    credit(pm, 50, 'cashback')
    expect(figures(pm)).toMatchObject({ owed: 950, spend: 950, cashOut: 0 })
  })

  it('the part above what is owed is an overpayment carried against later purchases, never income', () => {
    const pm = addCard()
    buy(pm, 100)
    credit(pm, 150, 'card_credit')
    expect(card(pm).owed).toBe(0)
    expect(stats().receivedIncome).toBe(0)
    buy(pm, 80)
    expect(card(pm).owed).toBe(30)
  })
})

// Card audit 2026-12-10 (D45: paying the card is cash out and lowers what is owed; the payment is never spending).
describe('card audit: where the money for a card payment comes from', () => {
  /** The Debts pay sheet and the payment schedule start on `debtPayMethodId`; Buddgy and the legacy AI on `cardPaySource`. */
  const payFromDebts = (pm: string, amount: number) => {
    const debt = cardDebt(pm)!
    const from = debtPayMethodId(debt, s().paymentMethods, s())
    s().addDebtPayment({ debtId: debt.id, date: localTodayISO(), occurredAt: new Date().toISOString(), amountPaid: amount, originalAmount: amount, paymentCurrency: base(), paymentMethodId: from })
    return from
  }

  it('the card being the default method: a payment from Debts with no pick still leaves the paying account, never the card itself', () => {
    const pm = addCard()
    s().updatePaymentMethod(pm, { isDefault: true })
    expect(defaultMethodId(s().paymentMethods)).toBe(pm)
    buy(pm, 1000)
    const bought = figures(pm)
    expect(payFromDebts(pm, 400)).toBe(cib)
    expect(figures(pm)).toMatchObject({ owed: 600, cib: START - 400, spend: bought.spend, nw: bought.nw })
  })

  it('Buddgy and the legacy AI with no method named: the card becomes its paying account; a named account or another debt is untouched', () => {
    const pm = addCard()
    expect(cardPaySource(cardDebt(pm), pm, s())).toBe(cib)
    expect(cardPaySource(cardDebt(pm), cib, s())).toBe(cib)
    expect(cardPaySource({ debtType: 'personal' }, pm, s())).toBe(pm)
  })

})

// CARD-AUDIT-1, decided by double council 2026-12-10 (docs/qa/prelaunch/council-card-overpay.md, option a): money paid in
// beyond what a card owes is credit on the card. Owed floors at 0 per card; the credit is an asset in net worth, never cash.
describe('CARD-AUDIT-1: credit on a card', () => {
  const debtsLive = () => liveDebts(s().debts, { debtPayments: s().debtPayments, expenses: s().expenses, base: base(), rates: s().exchangeRates, goldPricePerGram: 0, goldPriceAvailable: false })
  const details = (pm: string) => cardDetails(s().paymentMethods.find((m) => m.id === pm)!, s().debts, s().expenses, s().debtPayments, {})
  const record = (pm: string, amount: number) => {
    const st = s()
    return computeDebtPaymentRecord(cardDebt(pm)!, amount, base(), base(), st.exchangeRates, 0, st.debtPayments, { expenses: st.expenses, exchangeRates: st.exchangeRates, allDebts: st.debts })
  }

  it('CARD-AUDIT-1: overpaying a card keeps net worth unchanged: owed 0, credit on the card 500, bank −1,500, debts 0', () => {
    const pm = addCard()
    buy(pm, 1000)
    const bought = figures(pm)
    pay(pm, 1500)
    expect(figures(pm)).toMatchObject({ owed: 0, debts: 0, cib: START - 1500, nw: bought.nw, spend: bought.spend })
    expect(card(pm)).toMatchObject({ credit: 500, available: 10_000 })
    expect(stats().cardCreditTotal).toBe(500)
  })

  it('the credit is never cash: free to spend falls by the payment, not by the credit', () => {
    const pm = addCard()
    buy(pm, 1000)
    pay(pm, 1500)
    expect(bal().free).toBe(START - 1500)
  })

  it('later purchases use the credit first: 80 leaves 420, then 600 leaves 180 owed; net worth drops by each purchase once', () => {
    const pm = addCard()
    buy(pm, 1000)
    pay(pm, 1500)
    const before = figures(pm).nw
    buy(pm, 80)
    expect(card(pm)).toMatchObject({ owed: 0, credit: 420 })
    expect(figures(pm).nw).toBe(before - 80)
    buy(pm, 600)
    expect(card(pm)).toMatchObject({ owed: 180, credit: 0 })
    expect(figures(pm).nw).toBe(before - 680)
  })

  it('500 credit, then a 600 purchase owes 100', () => {
    const pm = addCard()
    buy(pm, 1000)
    pay(pm, 1500)
    buy(pm, 600)
    expect(card(pm)).toMatchObject({ owed: 100, credit: 0 })
  })

  it('one card in credit never lowers another card\'s debt; the Debts total equals the Budget debt lines', () => {
    const a = addCard()
    const b = addCard(10_000, 'QNB Visa')
    buy(a, 1000)
    pay(a, 1500)
    buy(b, 1000)
    expect(card(a)).toMatchObject({ owed: 0, credit: 500 })
    expect(stats().debtRemainingTotal).toBe(1000)
    expect(debtsLive().reduce((sum, d) => sum + d.balance, 0)).toBe(1000)
    expect(netWorth()).toBe(START - 1500 + 500 - 1000)
  })

  it('a plan inside the card paid beyond its remainder leaves credit on the card, counted once', () => {
    const pm = addCard()
    const cardId = cardDebt(pm)!.id
    const before = figures(pm).nw
    const plan = s().addDebt({ name: 'TV', person: 'Card plan', startingBalance: 1200, currency: base() as DebtCurrency, isGold: false, direction: 'i_owe', debtType: 'installment',
      installmentProvider: 'credit_card', linkedCreditCardDebtId: cardId, installmentCount: 6, installmentAmount: 200, startDate: localTodayISO(), status: 'active' } as never) as unknown as string
    buy(pm, 1200, { linkedDebtId: plan })
    expect(stats().debtRemainingTotal).toBe(1200)
    // The store refuses a plan overpay (overpaysDebt), so this is the synced row a bank message can still book.
    useFinanceStore.setState((st) => ({ debtPayments: [...st.debtPayments, { id: 'plan-excess', debtId: plan, date: localTodayISO(), occurredAt: new Date().toISOString(),
      amountPaid: 1500, originalAmount: 1500, paymentCurrency: base(), paymentMethodId: cib, createdAt: new Date().toISOString() } as never] }))
    expect(card(pm)).toMatchObject({ owed: 0, credit: 300 })
    expect(stats().debtRemainingTotal).toBe(0)
    expect(stats().cardCreditTotal).toBe(300)
    expect(figures(pm)).toMatchObject({ cib: START - 1500, nw: before - 1200 })
  })

  it('deleting the debt of a card in credit writes the credit off: net worth drops by it, the bank keeps its history', () => {
    const pm = addCard()
    buy(pm, 1000)
    pay(pm, 1500)
    const before = figures(pm)
    s().deleteDebt(cardDebt(pm)!.id)
    expect(stats().cardCreditTotal).toBe(0)
    expect(bal().balance).toBe(before.cib)
    expect(netWorth()).toBe(before.nw - 500)
  })

  it('a card payment above what is owed, or on a card owing nothing, is never refused (the rest is credit)', () => {
    const pm = addCard()
    buy(pm, 1000)
    expect(record(pm, 1500).ok).toBe(true)
    pay(pm, 1000)
    expect(record(pm, 200).ok).toBe(true)
  })

  it('a card in credit with two equal payments within 3 days flags both as a possible duplicate', () => {
    const pm = addCard()
    buy(pm, 1000)
    const one = pay(pm, 1000)
    expect(details(pm)).not.toHaveProperty('duplicatePaymentIds')
    const two = pay(pm, 1000)
    const d = details(pm)
    expect(d).toMatchObject({ kind: 'credit', credit: 1000 })
    expect(d.kind === 'credit' ? [...(d.duplicatePaymentIds ?? [])].sort() : []).toEqual([one, two].sort())
  })
})

// Samsung round 4 (2026-12-10). D47: money logged into a card lowers what it owes; D46: a Cash out typed as an expense lands in Cash.
describe('round 4: money into a card and a Cash out typed as an expense', () => {
  it('Log money in, Refund 1,000, received in the card: owed −1,000, net worth +1,000, not income and not spending (D47 neutral)', () => {
    const pm = addCard()
    buy(pm, 3000)
    const bought = figures(pm)
    logMoneyIn({ name: 'Refund', amount: 1000, currency: base() as Currency, sourceType: 'refund', receivedDate: localTodayISO(), status: 'confirmed', paymentMethodId: pm })
    expect(s().incomeEvents).toHaveLength(0)
    expect(s().debtPayments.at(-1)).toMatchObject({ creditLabel: 'card_credit', amountPaid: 1000 })
    expect(figures(pm)).toMatchObject({ owed: 2000, debts: 2000, spend: bought.spend, cashOut: 0, cib: START, nw: bought.nw + 1000 })
    expect(stats().receivedIncome).toBe(0)
  })

  it('money in above what the card owes is credit on the card, never lost: net worth +amount', () => {
    const pm = addCard()
    buy(pm, 400)
    const bought = figures(pm)
    logMoneyIn({ name: 'Gift', amount: 1000, currency: base() as Currency, sourceType: 'gift', receivedDate: localTodayISO(), status: 'confirmed', paymentMethodId: pm })
    expect(card(pm)).toMatchObject({ owed: 0, credit: 600 })
    expect(figures(pm).nw).toBe(bought.nw + 1000)
  })

  it('the card being the default method: Money in starts on its account, so a salary saved untouched is still income', () => {
    const pm = addCard()
    s().updatePaymentMethod(pm, { isDefault: true })
    const start = moneyInDefaultMethodId(s().paymentMethods)
    expect(start).toBe(cib)
    logMoneyIn({ name: 'Salary', amount: 1000, currency: base() as Currency, sourceType: 'salary', receivedDate: localTodayISO(), status: 'confirmed', paymentMethodId: start })
    expect(stats().receivedIncome).toBe(1000)
    expect(card(pm).owed).toBe(0)
  })

  it('money in to an account is still an income event', () => {
    logMoneyIn({ name: 'Salary', amount: 1000, currency: base() as Currency, sourceType: 'salary', receivedDate: localTodayISO(), status: 'confirmed', paymentMethodId: cib })
    expect(s().incomeEvents).toHaveLength(1)
    expect(s().debtPayments).toHaveLength(0)
  })

  it('Add expense, ATM on the card (the form\'s payload): owed +500, Cash +500, net worth and spending unchanged, listed in Flow', () => {
    const pm = addCard()
    const cash = trackCash()
    s().addExpense({
      date: localTodayISO(), occurredAt: new Date().toISOString(), description: 'ATM', category: 'ATM Cash Withdrawal', amount: 500,
      currency: base() as Currency, paymentMethodId: pm, toPaymentMethodId: cashOutDestination('ATM Cash Withdrawal', pm, undefined, cash), isRecurring: false,
    })
    const f = figures(pm)
    expect(f).toMatchObject({ owed: 500, spend: 0, cib: START, nw: START })
    expect(computeBalances(ledger()).get(cash)!.balance).toBe(500)
    expect(isCashOut(s().expenses.at(-1)!)).toBe(true)
  })

  it('the Cash out destination: Cash for ATM from any account but Cash; any other category keeps the transfer pick', () => {
    expect(cashOutDestination('ATM Cash Withdrawal', 'card', undefined, 'cash')).toBe('cash')
    expect(cashOutDestination('ATM Cash Withdrawal', 'cash', undefined, 'cash')).toBeUndefined()
    expect(cashOutDestination('Transfer', 'card', 'bank', 'cash')).toBe('bank')
    expect(cashOutDestination('Shopping', 'card', undefined, 'cash')).toBeUndefined()
  })

  it('editing into ATM adds Cash; editing an ATM row to a spend category drops the destination; other rows keep theirs', () => {
    expect(cashOutEditPatch({ category: 'Shopping' }, { category: 'ATM Cash Withdrawal', fromId: 'card' }, 'cash')).toEqual({ toPaymentMethodId: 'cash' })
    expect(cashOutEditPatch({ category: 'ATM Cash Withdrawal' }, { category: 'ATM Cash Withdrawal', fromId: 'card' }, 'cash')).toEqual({ toPaymentMethodId: 'cash' })
    expect(cashOutEditPatch({ category: 'ATM Cash Withdrawal', toPaymentMethodId: 'cash' }, { category: 'ATM Cash Withdrawal', fromId: 'card' }, 'cash')).toEqual({})
    expect(cashOutEditPatch({ category: 'ATM Cash Withdrawal', toPaymentMethodId: 'cash' }, { category: 'Shopping', fromId: 'card' }, 'cash')).toEqual({ toPaymentMethodId: undefined })
    expect(cashOutEditPatch({ category: 'Top up', toPaymentMethodId: 'wallet' }, { category: 'Top up', fromId: 'card' }, 'cash')).toEqual({})
    // A Cash out turned into a card Top up or a Transfer: the destination patch of transferTarget decides, never cleared here.
    expect(cashOutEditPatch({ category: 'ATM Cash Withdrawal', toPaymentMethodId: 'cash' }, { category: 'Top up', fromId: 'card', asks: true }, 'cash')).toEqual({})
  })

  it('the legacy AI never writes a Cash out or a Transfer (no destination to give): it books them as Other spending', () => {
    const pm = addCard()
    const ctx = () => ({ ...s() }) as unknown as AIActionHandlerContext
    executeActionItem(ctx(), 'add_expense', { amount: 500, category: 'ATM Cash Withdrawal', paymentMethod: 'NBE Visa', description: 'ATM' })
    executeActionItem(ctx(), 'add_expense', { amount: 200, category: 'Transfer', paymentMethod: 'NBE Visa', description: 'Move' })
    expect(s().expenses.map((e) => [e.category, e.paymentMethodId, e.toPaymentMethodId])).toEqual([['Other', pm, undefined], ['Other', pm, undefined]])
  })
})
