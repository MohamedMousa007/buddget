import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { ServiceClient } from '@/lib/supabase/service'

/** ui-1210 T-2 wiring: a non-salary credit that confirms a manual Transfer books nothing; a salary match still wins. */
const h = vi.hoisted(() => ({
  plain: vi.fn(async (..._a: unknown[]) => ({ expenseId: null as string | null, incomeId: 'income-1' as string | null, debtPaymentId: null, error: null })),
  adopt: vi.fn(async (..._a: unknown[]) => 'manual-1' as string | null),
  salary: vi.fn(async (..._a: unknown[]) => ({ outcome: 'create' }) as Record<string, unknown>),
}))
vi.mock('./createSmsExpense', async (orig) => ({ ...(await orig<typeof import('./createSmsExpense')>()), createSmsExpense: h.plain }))
vi.mock('./manualTransferMatch', () => ({ adoptManualTransfer: h.adopt }))
vi.mock('./matchSalary', async (orig) => ({ ...(await orig<typeof import('./matchSalary')>()), matchSalary: h.salary }))

import { createSmsTransaction } from './dispatch'

/** Every query answers "nothing found": the credit reaches the income step with no pairing sibling. */
function emptyService(): ServiceClient {
  const chain: Record<string, unknown> = new Proxy({}, {
    get: (_t, key) => {
      if (key === 'then') return (res: (v: unknown) => unknown) => res({ data: [], error: null })
      if (key === 'maybeSingle' || key === 'single') return async () => ({ data: null, error: null })
      return () => chain
    },
  })
  return { from: () => chain, rpc: async () => ({ data: [], error: null }) } as unknown as ServiceClient
}

const credit = { userId: 'u1', logId: 'log-1', amount: 5000, currency: 'EGP', day: '2026-12-09', kind: 'income', rawBody: 'Your account 5124 was credited with EGP 5,000', source: 'sms', last4: '5124' } as never

beforeEach(() => {
  h.plain.mockClear(); h.adopt.mockClear(); h.salary.mockClear()
  h.adopt.mockResolvedValue('manual-1')
  h.salary.mockResolvedValue({ outcome: 'create' })
})

describe('a credit SMS meeting a manual Transfer', () => {
  it('adopts the manual row: no income is booked and the manual row id is not handed back to the log', async () => {
    const tx = await createSmsTransaction(emptyService(), credit, { exchangeRates: {} })
    expect(h.adopt).toHaveBeenCalledTimes(1)
    expect(h.plain).not.toHaveBeenCalled()
    expect(tx).toMatchObject({ outcome: 'transfer_paired', expenseId: null, incomeId: null })
  })

  it('books the income as before when nothing matches', async () => {
    h.adopt.mockResolvedValue(null)
    const tx = await createSmsTransaction(emptyService(), credit, { exchangeRates: {} })
    expect(h.plain).toHaveBeenCalledTimes(1)
    expect(tx).toMatchObject({ outcome: 'income', incomeId: 'income-1' })
  })

  it('a salary match wins: adoption never runs', async () => {
    h.salary.mockResolvedValue({ outcome: 'matched', sourceId: 'salary-1', occurrenceDate: '2026-12-09' })
    const tx = await createSmsTransaction(emptyService(), credit, { exchangeRates: {} })
    expect(h.adopt).not.toHaveBeenCalled()
    expect(tx).toMatchObject({ outcome: 'income', matchedSourceId: 'salary-1' })
  })
})
