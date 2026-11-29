import { describe, expect, it } from 'vitest'
import type { Expense, PaymentMethod } from '@/lib/store/types'
import { defaultTopUpSource, guessTopUp, topUpCard, type HeldTopUp } from '@/lib/accounts/topUpSource'

const pm = (over: Partial<PaymentMethod> & { id: string }): PaymentMethod => ({ name: over.id, type: 'bank_account', currency: 'EGP', isDefault: false, ...over }) as PaymentMethod
const methods = [pm({ id: 'cib', name: 'CIB Current' }), pm({ id: 'card', name: 'Banque Misr Prepaid ••1234', type: 'prepaid_card', last4: '1234' }), pm({ id: 'vc', name: 'Vodafone Cash', type: 'wallet' })]
const held = (over: Partial<HeldTopUp> = {}): HeldTopUp => ({ amount: 1_500, currency: 'EGP', account_last4: '1234', bank_name: 'Banque Misr', sender: null, received_at: '2026-11-20T10:00:00.000Z', raw_body: 'EGP 1,500 loaded', ...over })
const exp = (over: Partial<Expense>): Expense => ({ id: 'e', amount: 1_500, currency: 'EGP', category: 'Transfer', date: '2026-11-20', description: '', ...over }) as Expense

describe('top-up sheet: the card and the preselected answer', () => {
  it('finds the card by its digits, else by its provider', () => {
    expect(topUpCard(methods, held())?.id).toBe('card')
    expect(topUpCard(methods, held({ account_last4: null, bank_name: 'Vodafone Cash' }))?.id).toBe('vc')
  })

  it('preselects the account that just sent the money, and carries its unfinished transfer', () => {
    const funding = exp({ id: 'f', paymentMethodId: 'cib', smsLogId: 'l', occurredAt: '2026-11-20T09:55:00.000Z' })
    expect(guessTopUp([funding], held(), 'card')).toEqual({ choice: 'account', accountId: 'cib', fundingExpenseId: 'f' })
  })

  it('ignores a debit of another amount, a finished transfer, or one far apart in time', () => {
    const others = [
      exp({ id: 'a', paymentMethodId: 'cib', smsLogId: 'l', amount: 1_400 }),
      exp({ id: 'b', paymentMethodId: 'cib', smsLogId: 'l', toPaymentMethodId: 'vc' }),
      exp({ id: 'c', paymentMethodId: 'cib', smsLogId: 'l', date: '2026-11-10' }),
    ]
    expect(guessTopUp(others, held(), 'card')).toBeNull()
  })

  it('preselects income for a payroll text', () => {
    expect(guessTopUp([], held({ raw_body: 'Your salary of EGP 1,500 was loaded' }), 'card')).toEqual({ choice: 'income' })
    expect(guessTopUp([], held({ raw_body: 'تم إيداع راتب 1500 جنيه' }), 'card')).toEqual({ choice: 'income' })
  })

  it('else the account that topped this card up last time', () => {
    const last = exp({ id: 't', category: 'Top up', paymentMethodId: 'cib', toPaymentMethodId: 'card', date: '2026-10-01' })
    expect(guessTopUp([last], held(), 'card')).toEqual({ choice: 'account', accountId: 'cib' })
  })
})

describe('top-up sheet: the default source account', () => {
  const cib = { id: 'cib', currency: 'EGP', free: 18_100 }
  const nbe = { id: 'nbe', currency: 'EGP', free: 31_400 }
  const hsbcNew = { id: 'hsbc', currency: 'EGP', free: null }
  const usd = { id: 'usd', currency: 'USD', free: 1_250 }

  it('the account that just sent the money wins, in the card currency', () => {
    expect(defaultTopUpSource([hsbcNew, cib, nbe, usd], 'EGP', 'cib')).toBe('cib')
  })

  it('else the card-currency account with a known balance and the most free money, never the newest unset one', () => {
    expect(defaultTopUpSource([hsbcNew, cib, nbe, usd], 'EGP')).toBe('nbe')
  })

  it('a sender in another currency does not override the card currency', () => {
    expect(defaultTopUpSource([cib, usd], 'EGP', 'usd')).toBe('cib')
  })

  it('an account with an unknown balance only when none has one; a known balance in another currency comes first', () => {
    expect(defaultTopUpSource([hsbcNew, usd], 'EGP')).toBe('usd')
    expect(defaultTopUpSource([hsbcNew, { id: 'x', currency: 'USD', free: null }], 'EGP')).toBe('hsbc')
    expect(defaultTopUpSource([], 'EGP')).toBeUndefined()
  })
})
