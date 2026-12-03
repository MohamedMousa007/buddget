import { describe, expect, it } from 'vitest'
import { answerCardCredit, bookCardCredit, pairCardCreditWithDebit } from './cardCredit'
import { createSmsTransaction } from './dispatch'
import type { SmsRowData } from './createSmsExpense'

type Row = Record<string, unknown>
/** A small in-memory stand-in for the service client: only the filters cardCredit.ts uses. */
function fake(seed: Record<string, Row[]>) {
  const db: Record<string, Row[]> = { payment_methods: [], debts: [], expenses: [], debt_payments: [], card_credit_rules: [], income_events: [], ...seed }
  let n = 0
  const from = (table: string) => {
    const tests: ((r: Row) => boolean)[] = []
    let patch: Row | null = null
    let added: Row[] | null = null
    const run = () => {
      if (added) return added
      const hit = db[table].filter((r) => tests.every((t) => t(r)))
      if (patch) hit.forEach((r) => Object.assign(r, patch))
      return hit
    }
    const add = (f: (r: Row) => boolean) => { tests.push(f); return q }
    const q = {
      select: () => q, limit: () => q, order: () => q,
      eq: (c: string, v: unknown) => add((r) => r[c] === v),
      neq: (c: string, v: unknown) => add((r) => r[c] !== v),
      is: (c: string, v: unknown) => add((r) => (r[c] ?? null) === v),
      not: (c: string) => add((r) => r[c] != null),
      in: (c: string, v: unknown[]) => add((r) => v.includes(r[c])),
      gte: (c: string, v: string) => add((r) => String(r[c]) >= v),
      lte: (c: string, v: string) => add((r) => String(r[c]) <= v),
      insert: (v: Row) => { const row = { id: `${table}-${++n}`, deleted_at: null, ...v }; db[table].push(row); added = [row]; return q },
      upsert: (v: Row) => {
        const at = db[table].findIndex((r) => r.user_id === v.user_id && r.card_payment_method_id === v.card_payment_method_id && r.key === v.key)
        if (at >= 0) db[table][at] = { ...db[table][at], ...v }; else db[table].push({ ...v })
        added = [v]; return q
      },
      update: (v: Row) => { patch = v; return q },
      single: async () => ({ data: run()[0] ?? null, error: null }),
      maybeSingle: async () => ({ data: run()[0] ?? null, error: null }),
      then: (res: (v: unknown) => unknown) => res({ data: run(), error: null }),
    }
    return q
  }
  return { service: { from } as never, db }
}

const seed = () => fake({
  payment_methods: [
    { id: 'card', user_id: 'u', type: 'credit_card', last4: '1234', last4_aliases: [], name: 'CIB Card', deleted_at: null },
    { id: 'bank', user_id: 'u', type: 'bank_account', last4: '9999', last4_aliases: [], name: 'CIB', deleted_at: null },
  ],
  debts: [{ id: 'dc', user_id: 'u', debt_type: 'credit_card', status: 'active', currency: 'EGP', linked_payment_method_id: 'card', deleted_at: null }],
})
const sms = (over: Partial<SmsRowData> = {}): SmsRowData => ({
  userId: 'u', amount: 100, currency: 'EGP', day: '2026-12-03', kind: 'income', cleanTitle: null, merchantNormalized: null, merchant: null,
  bankName: 'CIB', categoryHint: null, source: 'sms', rawBody: 'Your card **1234 was credited EGP 100.00', sender: 'CIB', last4: '1234', logId: 'log1', ...over,
})
const debit = (over: Row = {}): Row => ({ id: 'x1', user_id: 'u', amount: 100, currency: 'EGP', expense_date: '2026-12-01', category: 'Transfer', payment_method_id: 'bank', linked_debt_payment_id: null, deleted_at: null, ...over })

describe('bookCardCredit', () => {
  it('is null for money that did not land on a credit card', async () => {
    expect(await bookCardCredit(seed().service, sms({ last4: '9999' }))).toBeNull()
  })
  it('is null for a foreign-currency credit: never converted 1:1', async () => {
    expect(await bookCardCredit(seed().service, sms({ currency: 'USD' }))).toBeNull()
  })
  it('(a) pairs a transfer from the own bank within 3 days: one card payment, the bank leg a payoff', async () => {
    const f = seed(); f.db.expenses.push(debit())
    await bookCardCredit(f.service, sms())
    expect(f.db.debt_payments).toHaveLength(1)
    expect(f.db.debt_payments[0]).toMatchObject({ debt_id: 'dc', payment_method_id: 'bank', credit_label: null })
    expect(f.db.expenses[0]).toMatchObject({ category: 'CC Payoff', linked_debt_payment_id: f.db.debt_payments[0].id })
  })
  it('(a) never pairs a purchase of the same amount', async () => {
    const f = seed(); f.db.expenses.push(debit({ category: 'Groceries' }))
    await bookCardCredit(f.service, sms())
    expect(f.db.debt_payments[0]).toMatchObject({ credit_label: 'card_credit', payment_method_id: null })
  })
  it('(a) a repayment already booked with no funding account is not counted twice', async () => {
    const f = seed()
    f.db.debt_payments.push({ id: 'p0', user_id: 'u', debt_id: 'dc', amount: 100, payment_date: '2026-12-02', payment_method_id: null, sms_log_id: 'bank-log', deleted_at: null })
    expect(await bookCardCredit(f.service, sms())).toMatchObject({ outcome: 'transfer_paired', debtPaymentId: null, expenseId: null })
    expect(f.db.debt_payments).toHaveLength(1)
  })
  it('(a) a transfer into another account of the same amount is not a card payment', async () => {
    const f = seed(); f.db.expenses.push(debit({ category: 'Transfer', to_payment_method_id: 'other' }))
    await bookCardCredit(f.service, sms())
    expect(f.db.debt_payments[0]).toMatchObject({ credit_label: 'card_credit' })
  })
  it('an income message on a card goes through dispatch to the ladder, never to income', async () => {
    const f = seed()
    const tx = await createSmsTransaction(f.service, sms(), { exchangeRates: {} })
    expect(tx).toMatchObject({ outcome: 'debt_payment', incomeId: null, expenseId: null })
    expect(f.db.income_events).toHaveLength(0)
    expect(f.db.debt_payments).toHaveLength(1)
  })
  it('(e) books a neutral credit that waits for its question', async () => {
    const f = seed()
    const res = await bookCardCredit(f.service, sms())
    expect(res?.debtPaymentId).toBe(f.db.debt_payments[0].id)
    expect(f.db.debt_payments[0]).toMatchObject({ credit_label: 'card_credit', credit_auto: false, credit_answered_at: null, sms_log_id: 'log1' })
  })
  it('the same message twice books once', async () => {
    const f = seed()
    await bookCardCredit(f.service, sms()); await bookCardCredit(f.service, sms())
    expect(f.db.debt_payments).toHaveLength(1)
  })
})

describe('learning through answers', () => {
  const next = (f: ReturnType<typeof seed>, log: string) => bookCardCredit(f.service, sms({ logId: log }))
  it('two identical answers make the third credit automatic; a change demotes and reclassifies only on confirm', async () => {
    const f = seed()
    for (const log of ['a', 'b']) {
      const r = await next(f, log)
      await answerCardCredit(f.service, 'u', r!.debtPaymentId!, 'cashback')
    }
    const third = (await next(f, 'c'))!.debtPaymentId!
    const fourth = (await next(f, 'd'))!.debtPaymentId!
    const row = (id: string) => f.db.debt_payments.find((p) => p.id === id)!
    expect(row(third)).toMatchObject({ credit_label: 'cashback', credit_auto: true })
    const changed = await answerCardCredit(f.service, 'u', third, 'card_credit')
    expect(changed).toMatchObject({ ok: true, earlierAuto: [fourth] })
    expect(row(fourth).credit_label).toBe('cashback')
    expect(f.db.card_credit_rules[0]).toMatchObject({ answers: 0 })
    await answerCardCredit(f.service, 'u', third, 'card_credit', { applyToEarlier: true })
    expect(row(fourth)).toMatchObject({ credit_label: 'card_credit', credit_auto: false })
    expect(row((await next(f, 'e'))!.debtPaymentId!)).toMatchObject({ credit_auto: false, credit_answered_at: null })
  })
  it('the answer that activates the rule also settles the rows still waiting', async () => {
    const f = seed()
    const ids = [(await next(f, 'a'))!.debtPaymentId!, (await next(f, 'b'))!.debtPaymentId!, (await next(f, 'c'))!.debtPaymentId!]
    await answerCardCredit(f.service, 'u', ids[0], 'cashback')
    await answerCardCredit(f.service, 'u', ids[1], 'cashback')
    expect(f.db.debt_payments.find((p) => p.id === ids[2])).toMatchObject({ credit_label: 'cashback', credit_auto: true })
  })
  it('another user cannot answer the row', async () => {
    const f = seed()
    const r = await next(f, 'a')
    expect(await answerCardCredit(f.service, 'someone', r!.debtPaymentId!, 'income')).toMatchObject({ ok: false })
  })
  it('income adds an income event once and removes it when changed', async () => {
    const f = seed()
    const id = (await next(f, 'a'))!.debtPaymentId!
    await answerCardCredit(f.service, 'u', id, 'income')
    await answerCardCredit(f.service, 'u', id, 'income')
    expect(f.db.income_events.filter((e) => !e.deleted_at)).toHaveLength(1)
    await answerCardCredit(f.service, 'u', id, 'card_credit')
    expect(f.db.income_events.filter((e) => !e.deleted_at)).toHaveLength(0)
  })
})

describe('(a) credit first, debit later', () => {
  it('the waiting neutral credit becomes the card payment and its question is withdrawn', async () => {
    const f = seed()
    await bookCardCredit(f.service, sms())
    f.db.expenses.push(debit({ expense_date: '2026-12-04' }))
    await pairCardCreditWithDebit(f.service, sms({ kind: 'instant_transfer_out', day: '2026-12-04', last4: '9999', logId: 'log2' }), 'x1')
    expect(f.db.debt_payments).toHaveLength(1)
    expect(f.db.debt_payments[0]).toMatchObject({ credit_label: null, payment_method_id: 'bank' })
    expect(f.db.debt_payments[0].credit_answered_at).toBeTruthy()
    expect(f.db.expenses[0]).toMatchObject({ category: 'CC Payoff' })
  })
})

describe('(a) credit first, repayment message later', () => {
  it('a repayment with no funding account replaces the waiting credit', async () => {
    const f = seed()
    await bookCardCredit(f.service, sms())
    f.db.debt_payments.push({ id: 'p9', user_id: 'u', debt_id: 'dc', amount: 100, currency: 'EGP', payment_date: '2026-12-04', payment_method_id: null, deleted_at: null })
    f.db.expenses.push(debit({ category: 'CC Payoff', payment_method_id: null, linked_debt_id: 'dc', linked_debt_payment_id: 'p9' }))
    await pairCardCreditWithDebit(f.service, sms({ kind: 'cc_payoff', day: '2026-12-04', logId: 'log2' }), 'x1')
    expect(f.db.debt_payments.filter((p) => !p.deleted_at).map((p) => p.id)).toEqual(['p9'])
  })
})
