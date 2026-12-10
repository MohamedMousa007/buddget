import { describe, expect, it } from 'vitest'
import { pendingCardQuestions } from './pendingQuestions'
import type { DebtPayment } from '@/lib/store/types'

const p = (id: string, over: Partial<DebtPayment>) => ({ id, debtId: 'd', date: '2026-12-01', creditKey: 'k', ...over }) as DebtPayment

describe('pendingCardQuestions', () => {
  it('asks once per key, the oldest first, and skips answered rows and real payments', () => {
    const rows = [p('new', { date: '2026-12-02' }), p('old', {}), p('done', { creditKey: 'x', creditAnsweredAt: 'now' }), p('pay', { creditKey: undefined })]
    expect(pendingCardQuestions(rows).map((r) => r.id)).toEqual(['old'])
  })
})
