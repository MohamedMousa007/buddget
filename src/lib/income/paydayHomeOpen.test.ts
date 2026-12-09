import { describe, it, expect } from 'vitest'
import { monthPaydays, recentPaydays } from './paydaySummary'
import { paydayHeroFacts } from './paydayHero'
import type { IncomeSource } from '@/lib/store/types'

const salary = {
  id: 's1', name: 'Salary', amount: 30000, currency: 'EGP', isRecurring: true, recurringFrequency: 'monthly',
  dayOfMonth: 25, paydayDays: [25], sourceType: 'salary', createdAt: '2026-01-01T00:00:00Z', updatedAt: '2026-01-01T00:00:00Z',
} as unknown as IncomeSource

describe('Income home: the row due date and the hero next date share one weekend rule (QA device 12-09 #7)', () => {
  const today = new Date('2026-12-09T12:00:00')

  it('Fri+Sat weekend: a payday on Fri Dec 25 is open on Thu Dec 24 in the row, as in the hero', () => {
    const { open } = monthPaydays(salary, [], '2026-12', 1, today, 5)
    const hero = paydayHeroFacts(recentPaydays(salary, [], '2027-01', 1, 8, today, 5), today).next
    expect(hero?.dueDate).toBe('2026-12-24')
    expect(open?.dueDate).toBe(hero?.dueDate)
  })
})
