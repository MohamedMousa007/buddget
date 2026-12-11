import { describe, expect, it } from 'vitest'
import type { Debt, DebtPayment, Expense } from '@/lib/store/types'
import { debtLineSpendByDebt, type DebtLiveCtx } from '@/lib/budget/liveLinks'
import { spendByLine } from '@/lib/budget/lineSpend'

/**
 * A budget line linked to a credit card must not count the card bill as spending again: the purchases it pays are already
 * spending in their category lines (LOGIC_SPEC §4.3). Only paying down the balance the card was set up with is debt service.
 */
const debt = (o: Partial<Debt>): Debt => ({ id: 'd', name: 'D', person: '', startingBalance: 0, currency: 'EGP', isGold: false, createdAt: '', direction: 'i_owe', status: 'active', ...o }) as Debt
const pay = (id: string, debtId: string, date: string, amountPaid: number): DebtPayment => ({ id, debtId, date, amountPaid, createdAt: '' }) as DebtPayment
const ctx = (debtPayments: DebtPayment[], expenses: Expense[] = []): DebtLiveCtx => ({ debtPayments, expenses, base: 'EGP', rates: {}, goldPricePerGram: 0, goldPriceAvailable: false })
const MONTH = '2026-10'

describe('budget line spend for a credit card', () => {
  it('paying this month\'s purchases is not counted again on the card line (and the plan total spends it once)', () => {
    const card = debt({ id: 'card', debtType: 'credit_card', linkedPaymentMethodId: 'pm' })
    const paid = debtLineSpendByDebt([card], ctx([pay('p', 'card', '2026-10-20', 500)]), MONTH, 1)
    expect(paid.card ?? 0).toBe(0)
    const plan = { categories: [
      { id: 'shop', name: 'Shopping', amount: 1000, expenseCategories: ['Shopping'] },
      { id: 'cardLine', name: 'Card', amount: 200, linkType: 'debts', linkIds: ['card'] },
    ] } as never
    const { byLine } = spendByLine({ plan, spendingByEnum: { Shopping: 500 }, debtPaid: paid, debtLedgerPaid: {} })
    expect(byLine.shop + byLine.cardLine).toBe(500)
  })

  it('a card credit (D47) spends nothing of the card line: the user paid nothing', () => {
    const card = debt({ id: 'card', debtType: 'credit_card', startingBalance: 2000, linkedPaymentMethodId: 'pm' })
    const credit = { ...pay('c', 'card', '2026-10-05', 300), creditLabel: 'cashback' } as DebtPayment
    expect(debtLineSpendByDebt([card], ctx([credit]), MONTH, 1).card ?? 0).toBe(0)
    expect(debtLineSpendByDebt([card], ctx([credit, pay('b', 'card', '2026-10-15', 1000)]), MONTH, 1).card).toBe(1000)
  })

  it('CARD-AUDIT-1: paying 1,500 on a carried 1,000 counts 1,000 on the line; the extra is credit on the card, not a debt cost', () => {
    const card = debt({ id: 'card', debtType: 'credit_card', startingBalance: 1000, linkedPaymentMethodId: 'pm' })
    expect(debtLineSpendByDebt([card], ctx([pay('p', 'card', '2026-10-15', 1500)]), MONTH, 1).card).toBe(1000)
  })

  it('counts the part of a payment that pays down the balance carried in at setup, oldest balance first', () => {
    const card = debt({ id: 'card', debtType: 'credit_card', startingBalance: 2000, linkedPaymentMethodId: 'pm' })
    const payments = [pay('a', 'card', '2026-09-15', 1500), pay('b', 'card', '2026-10-15', 1000)]
    expect(debtLineSpendByDebt([card], ctx(payments), MONTH, 1).card).toBe(500)
    expect(debtLineSpendByDebt([card], ctx(payments), '2026-09', 1).card).toBe(1500)
    expect(debtLineSpendByDebt([card], ctx(payments), '2026-11', 1).card ?? 0).toBe(0)
  })

  it('a plan inside the card is a settlement (0); a plan with no purchase on the card and a plain loan keep their payments', () => {
    const card = debt({ id: 'card', debtType: 'credit_card', linkedPaymentMethodId: 'pm' })
    const inside = debt({ id: 'tv', debtType: 'installment', installmentProvider: 'credit_card', linkedCreditCardDebtId: 'card', startingBalance: 1200, startDate: '2026-10-01', installmentCount: 6 })
    const outside = debt({ id: 'fridge', debtType: 'installment', installmentProvider: 'credit_card', linkedCreditCardDebtId: 'card', startingBalance: 900, startDate: '2026-10-01', installmentCount: 3 })
    const loan = debt({ id: 'loan', debtType: 'personal', startingBalance: 5000 })
    const purchase = { id: 'e', paymentMethodId: 'pm', amount: 1200, currency: 'EGP', date: '2026-10-01', linkedDebtId: 'tv', category: 'Shopping' } as Expense
    const payments = [pay('1', 'tv', '2026-10-10', 200), pay('2', 'fridge', '2026-10-10', 300), pay('3', 'loan', '2026-10-10', 1000)]
    const paid = debtLineSpendByDebt([card, inside, outside, loan], ctx(payments, [purchase]), MONTH, 1)
    expect(paid.tv).toBe(0)
    expect(paid.fridge).toBe(300)
    expect(paid.loan).toBe(1000)
  })
})
