import { describe, expect, it } from 'vitest'
import { computeBalances } from '@/lib/accounts/balance'
import { editedTransferPatch, transferDestinations, transferTarget } from '@/lib/accounts/transferTarget'
import { expenseToRow } from '@/lib/supabase/remote/mappers/expenseMapper'
import type { Expense, PaymentMethod } from '@/lib/store/types'

const at = '2026-12-01T00:00:00.000Z'
const pm = (id: string, type: PaymentMethod['type'], over: Partial<PaymentMethod> = {}) =>
  ({ id, name: id, type, currency: 'EGP', isDefault: false, openingBalance: 1000, openingAt: at, createdAt: at, updatedAt: at, ...over }) as PaymentMethod
const cib = pm('11111111-1111-4111-8111-111111111111', 'bank_account')
const debit = pm('22222222-2222-4222-8222-222222222222', 'debit_card', { parentId: cib.id, openingBalance: undefined, openingAt: undefined })
const qnb = pm('33333333-3333-4333-8333-333333333333', 'bank_account')
const usd = pm('44444444-4444-4444-8444-444444444444', 'bank_account', { currency: 'USD' })
const card = pm('55555555-5555-4555-8555-555555555555', 'credit_card')
const closed = pm('66666666-6666-4666-8666-666666666666', 'wallet', { closedAt: at })
const methods = [cib, debit, qnb, usd, card, closed]

const transfer = (over: Partial<Expense> = {}): Expense => ({
  id: '77777777-7777-4777-8777-777777777777', date: '2026-12-05', description: 'To savings', category: 'Transfer', amount: 200, currency: 'EGP',
  amountInBaseCurrency: 200, paymentMethodId: debit.id, isRecurring: false, createdAt: at, updatedAt: at, ...over,
})

describe('transferDestinations', () => {
  it('offers open balance holders in the same currency, never the source account or a card', () => {
    expect(transferDestinations(methods, debit.id, 'EGP').map((m) => m.id)).toEqual([qnb.id])
    expect(transferDestinations(methods, qnb.id, 'EGP').map((m) => m.id)).toEqual([cib.id])
  })
  it('a source with no balance of its own (a credit card) offers none, so nothing is required or written', () => {
    expect(transferDestinations(methods, card.id, 'EGP')).toEqual([])
    expect(transferTarget('Transfer', card.id, qnb.id, methods, 'EGP')).toBeUndefined()
  })
})

describe('transferTarget (add path)', () => {
  it('stores the pick only for a Transfer to another account', () => {
    expect(transferTarget('Transfer', debit.id, qnb.id, methods, 'EGP')).toBe(qnb.id)
    expect(transferTarget('Food', debit.id, qnb.id, methods, 'EGP')).toBeUndefined()
    expect(transferTarget('Transfer', debit.id, cib.id, methods, 'EGP')).toBeUndefined()
    expect(transferTarget('Transfer', debit.id, usd.id, methods, 'EGP')).toBeUndefined()
    expect(transferTarget('Transfer', debit.id, '', methods, 'EGP')).toBeUndefined()
  })

  it('reaches the synced row and moves both balances by the amount', () => {
    const e = transfer({ toPaymentMethodId: transferTarget('Transfer', debit.id, qnb.id, methods, 'EGP') })
    expect(expenseToRow(e, 'u').to_payment_method_id).toBe(qnb.id)
    const b = computeBalances({ paymentMethods: methods, expenses: [e], incomeEvents: [], debtPayments: [], debts: [], savingsTransactions: [], savingsAccounts: [], adjustments: [], convert: (a) => a })
    expect(b.get(cib.id)?.balance).toBe(800)
    expect(b.get(qnb.id)?.balance).toBe(1200)
  })
})

describe('editedTransferPatch (edit path)', () => {
  it('stores the pick on a Transfer and clears it when the row leaves Transfer', () => {
    const saved = { category: 'Transfer', toPaymentMethodId: qnb.id }
    expect(editedTransferPatch(saved, { category: 'Transfer', fromId: cib.id, toId: qnb.id, currency: 'EGP' }, methods)).toEqual({ toPaymentMethodId: qnb.id })
    expect(editedTransferPatch(saved, { category: 'Food', fromId: cib.id, toId: qnb.id, currency: 'EGP' }, methods)).toEqual({ toPaymentMethodId: undefined })
  })
  it('a source moved onto the destination drops the self-transfer', () => {
    expect(editedTransferPatch({ category: 'Transfer' }, { category: 'Transfer', fromId: qnb.id, toId: qnb.id, currency: 'EGP' }, methods)).toEqual({ toPaymentMethodId: undefined })
  })
  it('keeps a saved destination in another currency (an SMS move)', () => {
    expect(editedTransferPatch({ category: 'Transfer', toPaymentMethodId: usd.id }, { category: 'Transfer', fromId: cib.id, toId: usd.id, currency: 'EGP' }, methods)).toEqual({ toPaymentMethodId: usd.id })
  })
  it('leaves the destination of a Cash out or Top up row alone', () => {
    expect(editedTransferPatch({ category: 'ATM Cash Withdrawal', toPaymentMethodId: qnb.id }, { category: 'ATM Cash Withdrawal', fromId: cib.id, toId: qnb.id, currency: 'EGP' }, methods)).toEqual({})
  })
})
