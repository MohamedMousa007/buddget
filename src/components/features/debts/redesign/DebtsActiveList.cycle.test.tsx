import { describe, expect, it } from 'vitest'
import { createElement as h } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import type { InstallmentVM } from '@/hooks/useDebtTabData'
import { DEBTS_SUBS_LT_COPY } from '@/lib/i18n/debtsSubsLtCopy'
import { DebtsActiveList } from './DebtsActiveList'

const plan = (every: InstallmentVM['every']): InstallmentVM => ({
  id: 'p1', item: 'Laptop', providerName: 'Other', brandColor: 'var(--color-cat-5)',
  count: 12, paid: 0, per: 28000, every, remaining: 336000, remainingBase: 336000, currency: 'EGP', overdueDays: 0,
})
const row = (every: InstallmentVM['every']) =>
  renderToStaticMarkup(h(DebtsActiveList, { family: 'installment', borrow: [], installments: [plan(every)], cards: [], onAdd: () => {}, onOpen: () => {} }))

describe('Installments row says the plan’s own cycle (Android device QA: a quarterly plan read "28,000 a month")', () => {
  it('a quarterly plan reads "a quarter", not "a month"', () => {
    const html = row('quarterly')
    expect(html).toContain('28,000 a quarter')
    expect(html).not.toContain('a month')
  })
  it('a monthly plan is unchanged', () => {
    expect(row('monthly')).toContain('28,000 a month')
  })
  it('every cycle has its words in both languages', () => {
    for (const every of ['weekly', 'monthly', 'quarterly', 'annually'] as const) {
      expect(DEBTS_SUBS_LT_COPY.en.debts.perCycle('5', every)).toMatch(/^5 a (week|month|quarter|year)$/)
      expect(DEBTS_SUBS_LT_COPY.ar.debts.perCycle('5', every)).not.toContain('undefined')
    }
  })
})
