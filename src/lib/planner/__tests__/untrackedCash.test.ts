// QA (Android round 2): the review blocked "Everything is covered" on `Something in "Cash" could not be used: no amount
// given`, once per untracked Cash. A wallet the person never counted has no balance in the app; that is not a gap in the
// plan. Built from app-shaped records through the production adapter (`fromStore`), as the builder reads them.
import { describe, expect, test } from 'vitest'
import { buildPlan } from '../engine/plan'
import { fromStore } from '../profile/fromStore'
import { RANA } from '../__fixtures__/appRecords'
import { SNAPSHOT } from './support/modules'

const bank = { id: 'pm.nbe', name: 'NBE account', type: 'bank_account', currency: 'EGP', balance: 12500 }
const cash = (id: string, balance?: number) => ({ id, name: 'Cash', type: 'cash', currency: 'EGP', ...(balance === undefined ? {} : { balance }) })
const plan = (paymentMethods: object[], incomeAccount?: string) => {
  const app = {
    ...RANA, paymentMethods,
    ...(incomeAccount ? { incomeSources: [{ id: 'inc.salary', name: 'Salary', amount: 14000, currency: 'EGP', recurringFrequency: 'monthly', dayOfMonth: 25, nextPayday: '2026-12-24', paymentMethodId: incomeAccount }] } : {}),
  }
  const { profile } = fromStore(app as never, { at: '2026-12-01' })
  return buildPlan(profile as never, SNAPSHOT as never, { sensitivity: false, options: false }) as { questions: { id: string }[]; warnings: { id: string; code: string }[] }
}
const fixes = (p: ReturnType<typeof plan>) => p.questions.filter((q) => q.id.startsWith('fix:')).map((q) => q.id)

describe('cash the person never counted', () => {
  test('is not asked about, however many there are', () => {
    expect(fixes(plan([bank, cash('pm.cash')]))).toEqual([])
    expect(fixes(plan([bank, cash('pm.cash'), cash('pm.cash2')]))).toEqual([])
  })

  test('an income paid into it is not a gap either', () => {
    const p = plan([bank, cash('pm.cash')], 'pm.cash')
    expect(fixes(p)).toEqual([])
    expect(p.warnings.filter((w) => w.id === 'inc.salary')).toEqual([])
  })

  test('cash with a balance (even 0) stays in the plan', () => {
    expect(fixes(plan([bank, cash('pm.cash', 800)]))).toEqual([])
    expect(fixes(plan([bank, cash('pm.cash', 0)]))).toEqual([])
  })

  test('a bank account with no balance is still asked about', () => {
    expect(fixes(plan([{ ...bank, balance: undefined }, cash('pm.cash')]))).toEqual(['fix:pm.nbe:invalid'])
  })
})
