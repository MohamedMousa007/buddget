import { format } from 'date-fns'
import { describe, expect, it } from 'vitest'
import type { Debt, DebtPayment, Expense } from '@/lib/store/types'
import { cardBalance, cardChargedNotPaid, cardCredit, cardOwed, chargedToCardsNotPaid, computeCreditCardOutstanding, totalCardCredit, getCurrentBillingCycleExpenses, getNextCreditCardDueDate } from './computeCreditCardBalance'

const RATES = { USD_EGP: 50 }
const PM = 'pm_card'

const card = (over: Partial<Debt> = {}): Debt =>
  ({
    id: 'debt_card', name: 'CIB Card', debtType: 'credit_card', direction: 'i_owe', person: '',
    startingBalance: 0, currency: 'EGP', isGold: false, linkedPaymentMethodId: PM, status: 'active',
    createdAt: '2026-07-01T00:00:00.000Z', updatedAt: '2026-07-01T00:00:00.000Z',
    ...over,
  }) as Debt

const charge = (over: Partial<Expense> = {}): Expense => ({
  id: `e_${Math.random()}`, date: '2026-07-10', description: 'x', category: 'Food',
  amount: 0, currency: 'EGP', amountInBaseCurrency: 0, paymentMethodId: PM,
  isRecurring: false, createdAt: '2026-07-10T00:00:00.000Z', updatedAt: '2026-07-10T00:00:00.000Z',
  ...over,
})

const outstanding = (expenses: Expense[], payments: DebtPayment[] = [], debt = card()) =>
  computeCreditCardOutstanding(debt, expenses, payments, RATES)

describe('computeCreditCardOutstanding', () => {
  it('sums charges on the linked card', () => {
    expect(outstanding([charge({ amount: 240 }), charge({ amount: 60 })])).toBe(300)
  })

  it('ignores spend on other payment methods', () => {
    expect(outstanding([charge({ amount: 240, paymentMethodId: 'pm_bank' })])).toBe(0)
  })

  it.each(['refunded', 'declined'] as const)('excludes a %s charge — it was reversed', (refundKind) => {
    // Was counted forever, inflating the balance: expenseAmountInBase zeroes these
    // everywhere else, but this function had no such check.
    expect(outstanding([charge({ amount: 240, refundKind })])).toBe(0)
  })

  it('excludes a CC Payoff posted against the card itself', () => {
    // Without this, attaching the real funding method to a payoff (2e) would let the
    // payoff re-add itself to the balance and cancel its own payment.
    expect(
      outstanding([charge({ amount: 12_000, category: 'CC Payoff' })], [
        { id: 'p1', debtId: 'debt_card', date: '2026-07-11', amountPaid: 12_000, createdAt: '' },
      ]),
    ).toBe(0)
  })

  // D46 (council 2026-12-03, reversing the 2026-07-17 rule): cash taken out with the card is owed on the card. The same amount
  // lands in Cash or the wallet, so net worth does not move; the later purchase from that cash is the spending.
  it.each(['ATM Cash Withdrawal', 'Top up'] as const)('%s on the card is owed: the card paid it out', (category) => {
    expect(outstanding([charge({ amount: 1_000, category })])).toBe(1_000)
  })

  // Not covered by D46 yet: own-account moves and savings funded by the card stay out until decided.
  it.each(['Currency Exchange', 'Transfer', 'Savings'] as const)('%s on the card stays out of what is owed (open question)', (category) => {
    expect(outstanding([charge({ amount: 1_000, category })])).toBe(0)
  })

  it('a fee or interest the card charged (a spend category) is owed', () => {
    expect(outstanding([charge({ amount: 1_000, category: 'ATM Cash Withdrawal' }), charge({ amount: 30, category: 'Other' })])).toBe(1_030)
  })

  it('excludes an Installment settlement — it pays a debt down, it is not a charge', () => {
    expect(outstanding([charge({ amount: 500, category: 'Installment' })])).toBe(0)
  })

  it('subtracts payments and never goes negative', () => {
    expect(
      outstanding([charge({ amount: 240 })], [
        { id: 'p1', debtId: 'debt_card', date: '2026-07-11', amountPaid: 500, createdAt: '' },
      ]),
    ).toBe(0)
  })

  it('converts a foreign charge into the debt currency', () => {
    expect(outstanding([charge({ amount: 10, currency: 'USD' })])).toBe(500)
  })

  it('keeps the starting balance when no method is linked', () => {
    expect(outstanding([charge({ amount: 240 })], [], card({ linkedPaymentMethodId: undefined, startingBalance: 99 })))
      .toBe(99)
  })
})

describe('getCurrentBillingCycleExpenses', () => {
  const ref = new Date(2026, 6, 15) // 15 Jul 2026
  const cycle = (expenses: Expense[]) =>
    getCurrentBillingCycleExpenses(card({ paymentDueDay: 20 }), expenses, RATES, ref).expenses

  it('includes a charge inside the window', () => {
    expect(cycle([charge({ amount: 240, date: '2026-07-10' })])).toHaveLength(1)
  })

  it('excludes a payoff made from the card bank — it is not a charge', () => {
    expect(cycle([charge({ amount: 12_000, date: '2026-07-10', category: 'CC Payoff' })])).toHaveLength(0)
  })

  it('excludes a refunded charge', () => {
    expect(cycle([charge({ amount: 240, date: '2026-07-10', refundKind: 'refunded' })])).toHaveLength(0)
  })

  it('returns nothing without a due day — the cycle is unknown', () => {
    expect(getCurrentBillingCycleExpenses(card(), [charge({ amount: 240 })], RATES, ref).expenses).toHaveLength(0)
  })
})

describe('due day 31 in short months', () => {
  it('next due date clamps to month end instead of overflowing', () => {
    expect(getNextCreditCardDueDate(card({ paymentDueDay: 31 }), new Date(2026, 1, 10))).toBe('2026-02-28')
    expect(getNextCreditCardDueDate(card({ paymentDueDay: 31 }), new Date(2026, 1, 28, 15))).toBe('2026-02-28')
    expect(getNextCreditCardDueDate(card({ paymentDueDay: 31 }), new Date(2026, 2, 1))).toBe('2026-03-31')
  })
  it('billing cycles do not overlap: the cycle starts the day after the previous due date', () => {
    const feb = getCurrentBillingCycleExpenses(card({ paymentDueDay: 31 }), [], RATES, new Date(2026, 1, 10))
    expect(format(feb.cycleStart, 'yyyy-MM-dd')).toBe('2026-02-01')
    expect(format(feb.cycleEnd, 'yyyy-MM-dd')).toBe('2026-02-28')
    const mar = getCurrentBillingCycleExpenses(card({ paymentDueDay: 31 }), [], RATES, new Date(2026, 2, 5))
    expect(format(mar.cycleStart, 'yyyy-MM-dd')).toBe('2026-03-01')
  })
})

describe('charged to cards, not paid yet (D45)', () => {
  const JULY = { start: new Date('2026-07-01T00:00:00'), end: new Date('2026-07-31T23:59:59') }
  const same = (a: number, from: string, to: string) => (from === to ? a : from === 'USD' && to === 'EGP' ? a * 50 : null)
  const pay = (amountPaid: number, date = '2026-07-20'): DebtPayment => ({ id: `p_${amountPaid}_${date}`, debtId: 'debt_card', date, amountPaid, createdAt: '' })
  const notPaid = (expenses: Expense[], payments: DebtPayment[] = [], debt = card()) => cardChargedNotPaid(debt, { expenses, payments }, same, JULY)

  it('is every purchase this month while nothing was paid', () => {
    expect(notPaid([charge({ amount: 400 }), charge({ amount: 100, date: '2026-07-25' })])).toBe(500)
  })

  it('a payment covers the oldest balance first: last month\'s purchases, then this month\'s', () => {
    const june = charge({ amount: 300, date: '2026-06-15' })
    expect(notPaid([june, charge({ amount: 500 })], [pay(300)])).toBe(500)
    expect(notPaid([june, charge({ amount: 500 })], [pay(600)])).toBe(200)
    expect(notPaid([june, charge({ amount: 500 })], [pay(800)])).toBe(0)
  })

  it('a carried starting balance is paid before this month\'s purchases', () => {
    expect(notPaid([charge({ amount: 500 })], [pay(1_000)], card({ startingBalance: 1_000 }))).toBe(500)
  })

  it('purchases after the month are the newest debt: a later payment covers this month first', () => {
    const aug = charge({ amount: 200, date: '2026-08-02' })
    expect(notPaid([charge({ amount: 500 }), aug], [pay(400, '2026-08-03')])).toBe(100)
  })

  it('counts only spending: a cash advance is owed but is not a purchase, a refund is not either', () => {
    expect(notPaid([charge({ amount: 500 }), charge({ amount: 1_000, category: 'ATM Cash Withdrawal' }), charge({ amount: 90, refundKind: 'refunded' })])).toBe(500)
  })

  it('a fee or interest charged this month is spending still owed', () => {
    expect(notPaid([charge({ amount: 25, category: 'Other' })])).toBe(25)
  })

  it('sums every card in the base currency and leaves out a card with no rate', () => {
    const usd = card({ id: 'debt_usd', currency: 'USD', linkedPaymentMethodId: 'pm_usd' })
    const gbp = card({ id: 'debt_gbp', currency: 'GBP', linkedPaymentMethodId: 'pm_gbp' })
    const expenses = [charge({ amount: 100 }), charge({ amount: 10, currency: 'USD', paymentMethodId: 'pm_usd' }), charge({ amount: 10, currency: 'GBP', paymentMethodId: 'pm_gbp' })]
    expect(chargedToCardsNotPaid([card(), usd, gbp], { expenses, payments: [] }, same, JULY, 'EGP')).toBe(600)
  })
})

// CARD-AUDIT-1 (council 2026-12-10): one signed balance per card, split into owed and credit, never netted across cards.
describe('card balance split into owed and credit', () => {
  const convert = (a: number, from: string, to: string) => (from === to ? a : from === 'USD' && to === 'EGP' ? a * 50 : null)
  const paid = (amountPaid: number, debtId = 'debt_card'): DebtPayment => ({ id: `p_${debtId}_${amountPaid}`, debtId, date: '2026-07-20', amountPaid, createdAt: '' })
  it.each([
    ['owes', 1000, 400, 600, 600, 0],
    ['settled exactly', 1000, 1000, 0, 0, 0],
    ['overpaid', 1000, 1500, -500, 0, 500],
  ])('%s: charged %d, paid %d', (_label, charged, payment, signed, owed, credit) => {
    const rows = { expenses: [charge({ amount: charged as number })], payments: [paid(payment as number)] }
    expect(cardBalance(card(), rows, convert)).toBe(signed)
    expect(cardOwed(card(), rows, convert)).toBe(owed)
    expect(cardCredit(card(), rows, convert)).toBe(credit)
  })
  it('a debt that is not a card has no card credit', () => {
    expect(cardCredit(card({ debtType: 'general', startingBalance: 100 }), { expenses: [], payments: [paid(300)] }, convert)).toBe(0)
  })
  it('totals credit per card in base: a foreign card converts, a card with no rate is left out', () => {
    const usd = card({ id: 'debt_usd', currency: 'USD', linkedPaymentMethodId: 'pm_usd' })
    const gbp = card({ id: 'debt_gbp', currency: 'GBP', linkedPaymentMethodId: 'pm_gbp' })
    const rows = { expenses: [charge({ amount: 100 })], payments: [paid(300), paid(10, 'debt_usd'), paid(5, 'debt_gbp')] }
    expect(totalCardCredit([card(), usd, gbp], rows, convert, 'EGP')).toBe(200 + 500)
  })
})
