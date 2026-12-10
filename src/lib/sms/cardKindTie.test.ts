import { describe, expect, it } from 'vitest'
import { providerOf, resolveExactPaymentMethod, type SmsRowData } from './createSmsExpense'

/** QA-165: a debit card and a credit card of one bank with the same last four digits. */
const debit = { id: 'deb', name: 'CIB ••1234', last4: '1234', last4_aliases: [], type: 'debit_card' }
const credit = { id: 'cred', name: 'CIB ••1234', last4: '1234', last4_aliases: [], type: 'credit_card' }
const account = { id: 'acc', name: 'CIB ••1234', last4: '1234', last4_aliases: [], type: 'bank_account' }

const service = (methods: unknown[]) => ({
  from: () => {
    const b: Record<string, unknown> = {}
    for (const m of ['select', 'eq', 'is', 'not', 'limit', 'order']) b[m] = () => b
    b.then = (res: (v: unknown) => unknown) => res({ data: methods, error: null })
    return b
  },
}) as never

const row = (rawBody: string, kind: SmsRowData['kind'] = 'purchase'): SmsRowData => ({
  userId: 'u1', amount: 100, currency: 'EGP', day: '2026-12-01', kind, cleanTitle: null, merchantNormalized: null,
  merchant: null, bankName: 'CIB', categoryHint: null, source: 'sms', rawBody, logId: 'log1', last4: '1234',
})

const resolve = (methods: unknown[], r: SmsRowData) => resolveExactPaymentMethod(service(methods), r.userId, r.last4, providerOf(r))

describe('a last four shared by two cards', () => {
  it.each([
    ['Your credit card ****1234 was charged EGP 100 at Store', 'cred'],
    ['Your CREDIT CARD ending with 1234 was used for EGP 100', 'cred'],
    ['تم خصم 100 جنيه من بطاقة الائتمان رقم **1234', 'cred'],
    ['تم سداد مبلغ لبطاقتك الإئتمانية المنتهية بـ ١٢٣٤', 'cred'],
    ['خصم من بطاقتك الائتمانية برقم **** **** **** 1234', 'cred'],
    ['Your debit card **1234 was charged EGP 100', 'deb'],
    ['تم خصم 100 جنيه من بطاقة الخصم المباشر **1234', 'deb'],
  ])('goes to the card kind the message states: %s', async (body, expected) => {
    expect(await resolve([debit, credit], row(body))).toBe(expected)
  })

  it('a card repayment naming the card it pays goes to the credit card', async () => {
    expect(await resolve([debit, credit], row('تم سداد 100 جنيه لبطاقة الائتمان رقم **1234', 'cc_payoff'))).toBe('cred')
  })

  it.each([
    'Card ****1234 was charged EGP 100',
    'Your account was credited with EGP 100 ref 1234',
    'Debit card **1234 used. Ask about our credit card 1234 offers',
    'Your card **9999 charged. Apply for a credit card today',
    'Credit card statement is ready. Many unrelated words follow here before the account number 1234',
    // The digits are the funding card's, not the card the phrase names.
    'Credit card payment debited from card **1234',
    'سداد بطاقة الائتمان من بطاقة **1234',
  ])('stays unassigned when the wording does not settle it: %s', async (body) => {
    expect(await resolve([debit, credit], row(body))).toBeNull()
  })

  it('a repayment that does not name the card kind stays unassigned, whatever the parser called it', async () => {
    expect(await resolve([debit, credit], row('Payment of EGP 500 via card **1234. Available balance EGP 2,000', 'cc_payoff'))).toBeNull()
  })

  it.each([
    `ائتمان ${'برقم'.repeat(40)}!`,
    `الائتمانية${'*'.repeat(20000)}!`,
    `${'بطاقة'.repeat(4000)}!`,
  ])('a crafted message cannot stall the matcher', async (body) => {
    const started = performance.now()
    expect(await resolve([debit, credit], row(body))).toBeNull()
    expect(performance.now() - started).toBeLessThan(500)
  }, 5_000)

  it('never breaks a tie that includes a bank account', async () => {
    expect(await resolve([account, credit], row('credit card **1234 charged'))).toBeNull()
  })

  it('stays unassigned when two cards of the stated kind share the digits', async () => {
    expect(await resolve([credit, { ...credit, id: 'cred2' }], row('credit card **1234 charged'))).toBeNull()
  })

  it('a unique match is not touched by the wording', async () => {
    expect(await resolve([debit], row('Your credit card **1234 was charged'))).toBe('deb')
  })
})
