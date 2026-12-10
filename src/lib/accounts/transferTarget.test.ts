import { describe, expect, it } from 'vitest'
import { computeBalances } from '@/lib/accounts/balance'
import { asksDestination, cardMoveCategory, cardTransferBlocked, editedTransferPatch, transferDestinations, transferTarget } from '@/lib/accounts/transferTarget'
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
const bnpl = pm('88888888-8888-4888-8888-888888888888', 'bnpl')
const prepaid = pm('99999999-9999-4999-8999-999999999999', 'prepaid_card')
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

describe('cardTransferBlocked (T-1: a credit card is never a transfer source)', () => {
  const all = [...methods, bnpl, prepaid]
  it('blocks a Transfer from a credit card or BNPL plan', () => {
    expect(cardTransferBlocked('Transfer', card.id, all)).toBe(true)
    expect(cardTransferBlocked('Transfer', bnpl.id, all)).toBe(true)
  })
  it('allows accounts that hold money, including debit and prepaid cards, and the D46 cash-advance categories on a card', () => {
    for (const from of [cib, debit, prepaid]) expect(cardTransferBlocked('Transfer', from.id, all)).toBe(false)
    expect(cardTransferBlocked('Top up', card.id, all)).toBe(false)
    expect(cardTransferBlocked('ATM Cash Withdrawal', card.id, all)).toBe(false)
  })
})

describe('cardMoveCategory (an SMS move out of a credit card)', () => {
  it('is a cash out into Cash, a top up into a wallet or prepaid card, and a top up to check otherwise', () => {
    expect(cardMoveCategory('cash')).toEqual({ category: 'ATM Cash Withdrawal', review: false })
    expect(cardMoveCategory('wallet')).toEqual({ category: 'Top up', review: false })
    expect(cardMoveCategory('prepaid_card')).toEqual({ category: 'Top up', review: false })
    expect(cardMoveCategory('bank_account')).toEqual({ category: 'Top up', review: true })
    expect(cardMoveCategory(null)).toEqual({ category: 'Top up', review: true })
  })
})

describe('the cash advance T-1 steers to: a Top up from a credit card asks for the wallet it landed in', () => {
  const wallet = pm('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'wallet')
  const all = [...methods, prepaid, wallet]
  it('offers open wallets and prepaid cards only for a card source, and stores the pick', () => {
    expect(asksDestination('Top up', card.id, all)).toBe(true)
    expect(asksDestination('Top up', cib.id, all)).toBe(false)
    expect(transferDestinations(all, card.id, 'EGP', 'Top up').map((m) => m.id)).toEqual([prepaid.id, wallet.id])
    expect(transferTarget('Top up', card.id, wallet.id, all, 'EGP')).toBe(wallet.id)
    expect(transferTarget('Top up', card.id, qnb.id, all, 'EGP')).toBeUndefined()
    expect(transferTarget('Top up', cib.id, wallet.id, all, 'EGP')).toBeUndefined()
  })
  it('the wallet is credited and the card owes the amount: net worth does not move', () => {
    const e = transfer({ category: 'Top up', paymentMethodId: card.id, toPaymentMethodId: transferTarget('Top up', card.id, wallet.id, all, 'EGP') })
    const b = computeBalances({ paymentMethods: all, expenses: [e], incomeEvents: [], debtPayments: [], debts: [], savingsTransactions: [], savingsAccounts: [], adjustments: [], convert: (a) => a })
    expect(b.get(wallet.id)?.balance).toBe(1200)
  })
  it('edit: a card Top up keeps its pick; leaving it clears; a bank Top up keeps the destination it has', () => {
    const saved = { category: 'Top up', toPaymentMethodId: wallet.id, paymentMethodId: card.id }
    expect(editedTransferPatch(saved, { category: 'Top up', fromId: card.id, toId: wallet.id, currency: 'EGP' }, all)).toEqual({ toPaymentMethodId: wallet.id })
    expect(editedTransferPatch(saved, { category: 'Food', fromId: card.id, toId: wallet.id, currency: 'EGP' }, all)).toEqual({ toPaymentMethodId: undefined })
    expect(editedTransferPatch({ ...saved, paymentMethodId: cib.id }, { category: 'Top up', fromId: cib.id, toId: wallet.id, currency: 'EGP' }, all)).toEqual({})
  })
})
