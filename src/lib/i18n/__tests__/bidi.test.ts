import { describe, expect, it } from 'vitest'
import { ltr } from '../bidi'
import { ar } from '../dictionaries/ar'
import { DEBTS_V9_COPY } from '../debtsV9Copy'
import { BUDGET_LT_COPY } from '../budgetLtCopy'

const LRI = '⁦'
const PDI = '⁩'

describe('ltr', () => {
  it('wraps text or a number in a left-to-right isolate', () => {
    expect(ltr('25%')).toBe(`${LRI}25%${PDI}`)
    expect(ltr(7)).toBe(`${LRI}7${PDI}`)
  })
})

describe('Arabic mixed strings keep figures in written order', () => {
  it('Debts hero percent', () => {
    expect(ar.debts.heroClearedPct(40)).toBe(`سُدد ${LRI}40%${PDI}`)
  })
  it('debt rows hold the whole phrase as one unit', () => {
    const c = DEBTS_V9_COPY.ar.list
    expect(c.paidOf('0', '3,000')).toBe(`${LRI}0 من 3,000 مدفوع${PDI}`)
    expect(c.backOf('1', '2')).toBe(`${LRI}1 من 2 رجع${PDI}`)
  })
  it('Budget hero "of total"', () => {
    expect(BUDGET_LT_COPY.ar.hero.of('6,500')).toBe(`${LRI}من 6,500${PDI}`)
  })
  it('English strings are untouched', () => {
    expect(BUDGET_LT_COPY.en.hero.of('6,500')).toBe('of 6,500')
    expect(DEBTS_V9_COPY.en.list.paidOf('0', '3,000')).toBe('0 of 3,000 paid')
  })
})
