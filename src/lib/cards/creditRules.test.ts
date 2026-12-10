import { describe, expect, it } from 'vitest'
import { activeLabel, amountBand, answerRule, creditRuleKey, demoteRule, templateHash, type CreditRule } from './creditRules'

const key = (body: string, over: Partial<Parameters<typeof creditRuleKey>[0]> = {}) =>
  creditRuleKey({ senderKey: 'CIB', body, counterpartyHash: null, merchant: null, amount: 100, ...over })

describe('key: sender, masked template, counterparty, amount band', () => {
  it('bodies differing only in amount, date, reference and merchant hash the same', () => {
    const a = templateHash('Your card **1234 was credited EGP 150.00 from Carrefour on 02/12 ref AB12CD', 'Carrefour')
    const b = templateHash('Your card **1234 was credited EGP 97.50 from Spinneys on 14/11 ref ZZ98QX', 'Spinneys')
    expect(a).toBe(b)
    expect(templateHash('Your cashback of EGP 150.00 was added to card **1234', null)).not.toBe(a)
  })
  it('splits by sender, counterparty and band', () => {
    const body = 'Your card was credited EGP 100'
    expect(key(body, { senderKey: 'HSBC' })).not.toBe(key(body))
    expect(key(body, { counterpartyHash: 'abc' })).not.toBe(key(body))
    expect(key(body, { amount: 1000 })).not.toBe(key(body))
    expect(key(body, { amount: 120 })).toBe(key(body))
  })
  it('uses a log2 band', () => {
    expect([amountBand(64), amountBand(127), amountBand(128)]).toEqual([6, 6, 7])
  })
})

const NOW = '2026-12-03T10:00:00Z'
const run = (...labels: Parameters<typeof answerRule>[1][]) => labels.reduce<CreditRule | null>((r, l, i) => answerRule(r, l, `row${i}`, NOW), null)!

describe('learning', () => {
  it('one answer applies to nothing; two identical in a row activate it', () => {
    expect(activeLabel(run('cashback'))).toBeNull()
    expect(activeLabel(run('cashback', 'cashback'))).toBe('cashback')
  })
  it.each(['income', 'person_repayment'] as const)('%s needs three', (l) => {
    expect(activeLabel(run(l, l))).toBeNull()
    expect(activeLabel(run(l, l, l))).toBe(l)
  })
  it('a conflicting answer resets the count', () => {
    expect(activeLabel(run('cashback', 'card_credit', 'cashback'))).toBeNull()
    expect(run('cashback', 'card_credit').answers).toBe(1)
  })
  it('keeps evidence row ids and the template version', () => {
    expect(run('cashback', 'cashback')).toMatchObject({ evidence: ['row0', 'row1'], createdAt: NOW, templateVersion: 1 })
  })
  it('a change on an auto row demotes the rule and it asks again', () => {
    const demoted = demoteRule(run('cashback', 'cashback'), '2026-12-04T00:00:00Z')
    expect(demoted).toMatchObject({ answers: 0, demotedAt: '2026-12-04T00:00:00Z' })
    expect(activeLabel(demoted)).toBeNull()
    expect(activeLabel(answerRule(demoted, 'card_credit', 'x', NOW))).toBeNull()
  })
})
