import { describe, expect, it } from 'vitest'
import { classifyCardCredit, isCashbackWording, parseSuggestedLabel, type CardCreditFacts } from './creditLadder'

const facts = (over: Partial<CardCreditFacts> = {}): CardCreditFacts => ({
  pairedDebit: false, refundMatch: false, rule: null, body: 'Your card was credited with EGP 50', knownSender: true, ...over,
})

describe('D47 ladder: first match wins', () => {
  it('(a) a paired debit from the own account is a card payment', () => {
    expect(classifyCardCredit(facts({ pairedDebit: true, refundMatch: true }))).toEqual({ rung: 'paired', label: 'card_payment', ask: false })
  })
  it('(b) an open purchase on the card makes it a refund, before any rule or keyword', () => {
    expect(classifyCardCredit(facts({ refundMatch: true, rule: 'income', body: 'cashback' }))).toEqual({ rung: 'refund', label: 'refund', ask: false })
  })
  it('(c) an active learnt rule beats the keyword', () => {
    expect(classifyCardCredit(facts({ rule: 'income', body: 'cashback' }))).toEqual({ rung: 'learnt', label: 'income', ask: false })
  })
  it('(d) a cashback or reward keyword from a known sender is cashback, still asked', () => {
    expect(classifyCardCredit(facts({ body: 'تم إضافة استرداد نقدي' }))).toEqual({ rung: 'keyword', label: 'cashback', ask: true })
    expect(classifyCardCredit(facts({ body: 'Reward credited to your card' }))).toMatchObject({ label: 'cashback', ask: true })
  })
  it('(d) not from an unknown sender', () => {
    expect(classifyCardCredit(facts({ body: 'cashback', knownSender: false }))).toMatchObject({ rung: 'none', label: 'card_credit' })
  })
  it('(e) nothing matches: a neutral card credit with one question', () => {
    expect(classifyCardCredit(facts())).toEqual({ rung: 'none', label: 'card_credit', ask: true })
  })
})

describe('cashback wording', () => {
  it.each(['Cash back EGP 5', 'cashback', 'كاش باك', 'استرداد نقدي', 'reward points redeemed'])('%s', (b) => expect(isCashbackWording(b)).toBe(true))
  it.each(['تم استرداد مبلغ العملية', 'Refund of EGP 5', 'Amount credited'])('not %s', (b) => expect(isCashbackWording(b)).toBe(false))
})

describe('a model suggestion is only ever one of the fixed labels', () => {
  it('accepts a label and refuses anything else', () => {
    expect(parseSuggestedLabel('cashback')).toBe('cashback')
    expect(parseSuggestedLabel('salary')).toBeNull()
    expect(parseSuggestedLabel({ label: 'income' })).toBeNull()
  })
})
