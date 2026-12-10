import { describe, expect, it } from 'vitest'
import { en } from '../dictionaries/en'
import { ar } from '../dictionaries/ar'
import { en as siteEn } from '@/lib/site/content/en'
import { ar as siteAr } from '@/lib/site/content/ar'
import { DEBTS_SUBS_LT_COPY } from '../debtsSubsLtCopy'
import { budgetStudioCopyAr, budgetStudioCopyEn } from '../budgetPage/studioCopy'
import { flowCopyAr, flowCopyEn } from '../budgetPage/flowCopy'
import { NODES } from '@/lib/budget/flow/nodes'
import { answeredDebts } from '@/lib/budget/flow/toFacts'

const LOAN = /\bloans?\b|(?<!أ)قرض|قروض/i

function strings(x: unknown, out: string[] = [], seen = new Set<unknown>()): string[] {
  if (typeof x === 'string') out.push(x)
  else if (x && typeof x === 'object' && !seen.has(x)) {
    seen.add(x)
    Object.values(x as Record<string, unknown>).forEach((v) => strings(v, out, seen))
  }
  return out
}

describe('user-facing copy never says loan', () => {
  it.each([
    ['dictionary en', en],
    ['dictionary ar', ar],
    ['site en', siteEn],
    ['site ar', siteAr],
    ['debts subs', DEBTS_SUBS_LT_COPY],
    ['studio en', budgetStudioCopyEn],
    ['studio ar', budgetStudioCopyAr],
    ['flow en', flowCopyEn],
    ['flow ar', flowCopyAr],
    ['flow nodes', NODES.map((n) => [n.q, n.why])],
  ])('%s', (_name, copy) => {
    expect(strings(copy).filter((s) => LOAN.test(s))).toEqual([])
  })

  it('the debts the budget builder creates are not named loans', () => {
    const debts = answeredDebts({
      debtKinds: ['loan', 'student'], loanBalance: 1000, loanMin: 100, studentBalance: 500, studentMin: 50,
      carOwnership: 'financed', carPayment: 200,
    } as never)
    expect(debts.map((d) => d.name).filter((n) => LOAN.test(n))).toEqual([])
    expect(debts).toHaveLength(3)
  })
})
