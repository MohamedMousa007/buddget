import { describe, expect, it } from 'vitest'
import { answer, createFlow, defaultFor, flowReadiness, nextQuestion, screenNodes } from './flow'
import { NODE_BY_ID } from './nodes'

const income = NODE_BY_ID.get('income')!

// ENG-21: a person with no regular income can still build a budget.
describe('no regular income', () => {
  it('an income of 0 is an answer: the plan can be built once housing is known', () => {
    const s = answer(answer(createFlow('mixed'), 'income', 0), 'housing', 'family')
    expect(flowReadiness(s).canBuild).toBe(true)
  })

  it('an unanswered income still blocks the build', () => {
    expect(flowReadiness(answer(createFlow('mixed'), 'housing', 'family')).canBuild).toBe(false)
  })

  it('with no income, nothing is asked about how it is earned', () => {
    const s = answer(createFlow('mixed'), 'income', 0)
    expect(screenNodes(createFlow('mixed'), income, { income: 0 }, []).map((x) => x.id)).toEqual(['income'])
    expect(['incomeType', 'incomeStability', 'jobSecurity', 'lowMonth', 'taxSetAside', 'payFrequency', 'payday']).not.toContain(nextQuestion(s)?.id)
  })

  it('an income above 0 still asks how it is earned', () => {
    expect(screenNodes(createFlow('mixed'), income, { income: 9000 }, []).map((x) => x.id)).toEqual(['income', 'incomeType'])
  })

  it('a no-income declaration from onboarding starts the income question at 0', () => {
    expect(defaultFor(income, createFlow('mixed', { noIncomeDeclared: true }))).toBe(0)
    expect(defaultFor(income, createFlow('mixed'))).toBeUndefined()
  })

  it('the declaration is not a known income: no "about 0 a month" confirmation', () => {
    expect(nextQuestion(createFlow('mixed', { noIncomeDeclared: true }))?.id).toBe('income')
  })
})
