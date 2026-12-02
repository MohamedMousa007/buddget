import { describe, expect, it, vi } from 'vitest'
import { answeredDebts } from '@/lib/budget/flow/toFacts'
import { answer, createFlow } from '@/lib/budget/flow/flow'
import { commitFlowEntities, createdIds, relinkDraft, type StudioEntityNames } from '@/lib/budget/studioEntities'
import type { FlowValue } from '@/lib/budget/flow/types'

const names: StudioEntityNames = { income: 'Salary', savings: 'Savings', debt: (id) => `debt:${id}`, goal: (k) => `goal:${k}` }
const NOW = new Date(2026, 9, 19)

function fakeStore(held: { incomeSources?: unknown[]; debts?: unknown[]; savingsAccounts?: unknown[]; goals?: { priority: number }[] } = {}) {
  let n = 0
  return {
    goals: held.goals ?? ([] as { priority: number }[]),
    incomeSources: held.incomeSources ?? [],
    debts: held.debts ?? [],
    savingsAccounts: held.savingsAccounts ?? [],
    addIncomeSource: vi.fn(),
    addSavingsAccount: vi.fn(() => 'pocket-1'),
    addDebt: vi.fn(() => `debt-${++n}`),
    addCreditCardDebt: vi.fn(() => `card-${++n}`),
    addGoal: vi.fn(() => `goal-${++n}`),
  }
}

const answered = (a: Record<string, FlowValue>) => Object.entries(a).reduce((s, [k, v]) => answer(s, k, v), createFlow('mixed'))

describe('commitFlowEntities', () => {
  it('creates nothing for an empty run', () => {
    const store = fakeStore()
    expect(commitFlowEntities(createFlow('mixed'), store as never, 'EGP', names, NOW)).toEqual({})
    expect(store.addDebt).not.toHaveBeenCalled()
  })

  it('creates income, savings, one debt per kind and a goal from the answers', () => {
    const store = fakeStore()
    const s = answered({
      income: 20000, incomeType: 'freelance', payday: 27, savingsOnHand: 15000, debtKinds: ['loan', 'family'], loanBalance: 9000, loanMin: 450, loanApr: 'over25',
      familyOwed: 3000, familyMonthly: 0, goalKind: 'car', goalTarget: 120000, goalTiming: 'by_date', goalMonths: 24,
    })
    const created = commitFlowEntities(s, store as never, 'EGP', names, NOW)
    expect(Object.keys(created).sort()).toEqual(['debt:answered-family', 'debt:answered-loan', 'goal:answered-goal-1', 'income', 'savings'])
    expect(store.addIncomeSource).toHaveBeenCalledWith(expect.objectContaining({ amount: 20000, paydayDays: [27], sourceType: 'side_hustle' }))
    expect(store.addSavingsAccount).toHaveBeenCalledWith(expect.objectContaining({ openingBalance: 15000, isEmergencyCover: true }))
    expect(store.addDebt).toHaveBeenCalledWith(expect.objectContaining({ name: 'debt:answered-loan', startingBalance: 9000, installmentAmount: 450, installmentCount: 20, interestFree: false }))
    expect(store.addDebt).toHaveBeenCalledWith(expect.objectContaining({ name: 'debt:answered-family', startingBalance: 3000, installmentAmount: 250, installmentCount: 12, interestFree: true }))
    expect(store.addGoal).toHaveBeenCalledWith(expect.objectContaining({ name: 'goal:car', category: 'car', targetAmount: 120000, monthlyContribution: 5000, targetDate: '2028-10-19' }))
  })

  it('an answered card balance becomes a real card (method + revolving card debt), not an instalment plan', () => {
    const store = fakeStore()
    const created = commitFlowEntities(answered({ debtKinds: ['card'], cardBalance: 6000, cardMin: 300 }), store as never, 'EGP', names, NOW)
    expect(created['debt:answered-card']).toBe('card-1')
    expect(store.addCreditCardDebt).toHaveBeenCalledWith(expect.objectContaining({ startingBalance: 6000, minimumPaymentPercent: 5, direction: 'i_owe' }), { name: 'debt:answered-card' })
    expect(store.addDebt).not.toHaveBeenCalled()
    const over = fakeStore()
    commitFlowEntities(answered({ debtKinds: ['card'], cardBalance: 200, cardMin: 300 }), over as never, 'EGP', names, NOW)
    expect(over.addCreditCardDebt).toHaveBeenCalledWith(expect.objectContaining({ minimumPaymentPercent: 100 }), expect.anything())
  })

  it('a weekly or biweekly payer gets a source of that frequency, per-paycheck amount and derived paydays (BUD4)', () => {
    const weekly = fakeStore()
    commitFlowEntities(answered({ income: 20000, incomeType: 'salary', payFrequency: 'weekly' }), weekly as never, 'EGP', names, NOW)
    expect(weekly.addIncomeSource).toHaveBeenCalledWith(expect.objectContaining({ recurringFrequency: 'weekly', amount: 5000, paydayDays: [4, 11, 18, 25] }))
    const biweekly = fakeStore()
    commitFlowEntities(answered({ income: 20000, incomeType: 'salary', payFrequency: 'biweekly' }), biweekly as never, 'EGP', names, NOW)
    expect(biweekly.addIncomeSource).toHaveBeenCalledWith(expect.objectContaining({ recurringFrequency: 'biweekly', amount: 10000, paydayDays: [10, 25] }))
    const monthly = fakeStore()
    commitFlowEntities(answered({ income: 20000, incomeType: 'salary', payFrequency: 'monthly', payday: 3 }), monthly as never, 'EGP', names, NOW)
    expect(monthly.addIncomeSource).toHaveBeenCalledWith(expect.objectContaining({ recurringFrequency: 'monthly', amount: 20000, paydayDays: [3] }))
  })

  it('never creates a record twice when the build is retried or resumed', () => {
    const store = fakeStore()
    const s = answered({ income: 20000, debtKinds: ['loan'], loanBalance: 900, loanMin: 100 })
    const first = commitFlowEntities(s, store as never, 'EGP', names, NOW)
    commitFlowEntities({ ...s, entities: first }, store as never, 'EGP', names, NOW)
    expect(store.addIncomeSource).toHaveBeenCalledTimes(1)
    expect(store.addDebt).toHaveBeenCalledTimes(1)
  })

  it('a card paid in full, or a debt with no balance, creates no debt', () => {
    const store = fakeStore()
    commitFlowEntities(answered({ debtKinds: ['card'], cardPayFull: true }), store as never, 'EGP', names, NOW)
    commitFlowEntities(answered({ debtKinds: ['bnpl'], bnplMonthly: 0 }), store as never, 'EGP', names, NOW)
    expect(store.addDebt).not.toHaveBeenCalled()
  })

  it('reports which debts and goals it created, so the plan uses the richer answered facts instead of counting both', () => {
    expect(createdIds({ income: 'done', savings: 'pocket-1', 'debt:answered-loan': 'debt-1', 'goal:answered-goal-1': 'goal-2' })).toEqual(new Set(['debt-1', 'goal-2']))
  })

  it('creates nothing the app already holds, so a described income or debt cannot double a real one', () => {
    const store = fakeStore({ incomeSources: [{}], debts: [{}], savingsAccounts: [{}], goals: [{ priority: 0 }] })
    const s = answered({ income: 20000, savingsOnHand: 5000, debtKinds: ['loan'], loanBalance: 900, loanMin: 100, goalTarget: 1200, goalTiming: 'by_date', goalMonths: 12 })
    expect(commitFlowEntities(s, store as never, 'EGP', names, NOW)).toEqual({})
    expect(store.addIncomeSource).not.toHaveBeenCalled()
    expect(store.addDebt).not.toHaveBeenCalled()
    expect(store.addGoal).not.toHaveBeenCalled()
    expect(store.addSavingsAccount).not.toHaveBeenCalled()
  })

  it('QA-119: the empty vault the app seeds itself does not swallow the savings answer; a pocket that holds something does', () => {
    const seeded = fakeStore({ savingsAccounts: [{ type: 'vault', currentBalance: 0 }] })
    expect(commitFlowEntities(answered({ savingsOnHand: 5000 }), seeded as never, 'EGP', names, NOW).savings).toBe('pocket-1')
    const real = fakeStore({ savingsAccounts: [{ type: 'vault', currentBalance: 10 }] })
    expect(commitFlowEntities(answered({ savingsOnHand: 5000 }), real as never, 'EGP', names, NOW).savings).toBeUndefined()
  })

  it('QA-12: with a tracked account the described savings are already on the balance sheet, so no pocket is created', () => {
    const store = { ...fakeStore(), paymentMethods: [{ id: 'b', type: 'bank_account', openingBalance: 9000, openingAt: '2026-01-01T00:00:00Z' }] }
    expect(commitFlowEntities(answered({ savingsOnHand: 1400 }), store as never, 'EGP', names, NOW).savings).toBeUndefined()
    expect(store.addSavingsAccount).not.toHaveBeenCalled()
  })
})

describe('QA-23: plan lines and debt records agree', () => {
  const line = (name: string, linkType: 'debts' | 'goal' | 'none', linkIds: string[], amount = 100) =>
    ({ block: 'debts', name, icon: 'wallet', amount, linkType, linkIds, dueDay: null, essential: true, isSavings: false, expenseCategories: [], rationale: '', confidence: 'high' }) as never
  const draft = (lines: unknown[]) => ({ name: 'p', intent: 'balanced', income: 1, lines, reasons: [], risks: [], free: 0 }) as never

  it('a family debt with no monthly amount is planned at balance / 12, the same as its record', () => {
    const store = fakeStore()
    const s = answered({ debtKinds: ['family'], familyOwed: 3000, familyMonthly: 0 })
    commitFlowEntities(s, store as never, 'EGP', names, NOW)
    expect(store.addDebt).toHaveBeenCalledWith(expect.objectContaining({ installmentAmount: 250 }))
    expect(answeredDebts(s.a).find((d) => d.id === 'answered-family')?.minimum).toBe(250)
  })

  it('QA-23: a card or tax with no stated payment is flagged estimated; a stated minimum is used as given', () => {
    const none = answeredDebts(answered({ debtKinds: ['card', 'tax'], cardBalance: 6000, cardMin: 0, taxOwed: 2400 }).a)
    expect(none.map((d) => [d.id, d.minimum, d.estimated])).toEqual([['answered-card', 500, true], ['answered-tax', 200, true]])
    const stated = answeredDebts(answered({ debtKinds: ['card'], cardBalance: 6000, cardMin: 300 }).a)
    expect(stated[0].minimum).toBe(300)
    expect(stated[0].estimated).toBeUndefined()
  })

  it('a line for an answered debt links to the debt record created from it', () => {
    const out = relinkDraft(draft([line('Family', 'debts', ['answered-family']), line('Loan', 'debts', ['answered-loan'])]), { 'debt:answered-family': 'real-1', 'debt:answered-loan': 'real-2' })
    expect((out.lines as { linkIds: string[] }[]).map((l) => l.linkIds)).toEqual([['real-1'], ['real-2']])
  })

  it('an answer with no record leaves its line unlinked; other lines are untouched', () => {
    const out = relinkDraft(draft([line('Family', 'debts', ['answered-family']), line('Fun', 'none', [])]), {})
    expect((out.lines as { linkType: string; linkIds: string[] }[]).map((l) => [l.linkType, l.linkIds])).toEqual([['none', []], ['none', []]])
  })
})
