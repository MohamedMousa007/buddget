import { describe, expect, it, vi } from 'vitest'
import type { ServiceClient } from '@/lib/supabase/service'

const h = vi.hoisted(() => ({
  plain: vi.fn(async () => ({ expenseId: 'plain-1', incomeId: null, debtPaymentId: null, error: null })),
  debt: vi.fn(async (..._a: unknown[]) => ({ expenseId: null as string | null, incomeId: null, debtPaymentId: null as string | null, error: null, needsConfirm: true })),
}))
vi.mock('./createSmsExpense', async (orig) => ({
  ...(await orig<typeof import('./createSmsExpense')>()),
  createSmsDebtPayment: h.debt,
  createSmsExpense: h.plain,
}))

import { createSmsTransaction } from './dispatch'

const row = { userId: 'u1', amount: 500, currency: 'USD', day: '2026-10-01', kind: 'cc_payoff', rawBody: 'x', source: 'sms' } as never

describe('debt payment that cannot be tied to one debt', () => {
  it('waits for the user instead of booking a plain expense', async () => {
    h.plain.mockClear()
    const tx = await createSmsTransaction({} as ServiceClient, row, { exchangeRates: {} })
    expect(tx).toMatchObject({ outcome: 'awaiting_confirmation', confirmReason: 'cc_ambiguous', expenseId: null })
    expect(h.plain).not.toHaveBeenCalled()
  })
  it('books the unlinked CC Payoff expense once the user has confirmed', async () => {
    const tx = await createSmsTransaction({} as ServiceClient, row, { exchangeRates: {}, userConfirmed: true })
    expect(tx).toMatchObject({ outcome: 'expense', expenseId: 'plain-1', category: 'CC Payoff' })
  })
  it('the confirmed run hands the user\'s answer (and any picked card) to the debt booking, which reduces the card', async () => {
    h.plain.mockClear()
    h.debt.mockImplementationOnce(async () => ({ expenseId: null, incomeId: null, debtPaymentId: null, error: null, needsConfirm: true }))
      .mockImplementationOnce(async () => ({ expenseId: 'e1', incomeId: null, debtPaymentId: 'p1', error: null, needsConfirm: false }))
    await createSmsTransaction({} as ServiceClient, row, { exchangeRates: {} })
    const tx = await createSmsTransaction({} as ServiceClient, row, { exchangeRates: {}, userConfirmed: true, cardDebtId: 'd2' })
    expect(h.debt.mock.calls.at(-1)?.[2]).toMatchObject({ userConfirmed: true, cardDebtId: 'd2' })
    expect(tx).toMatchObject({ outcome: 'debt_payment', debtPaymentId: 'p1', category: 'CC Payoff' })
    expect(h.plain).not.toHaveBeenCalled()
  })
})
