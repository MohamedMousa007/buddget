/* eslint-disable @typescript-eslint/no-explicit-any -- test code reads untyped store and PostgREST JSON */
// Onboarding step 4 (income + payday): amounts, payday chips and custom days, reveal maths, stability, no-income path.
import type { Page } from '@playwright/test'
import { localWait } from '../../lib/fixtures'
import { expect, test } from './guard'
import { backBtn, cont, customDay, dayOfMonthToday, expectedDays, fillIncome, incomeReveal, knownBug, onbRecord, serverIncome, serverProfile, toStep } from './onb-helpers'

test.use({ onboarding: true })

const amountBox = (page: Page) => page.getByRole('textbox', { name: 'Take-home pay each month' })
/** Live (non-deleted) sources once the first one satisfies `ok`; the store persists on a debounce, so a bare read sees the previous value. */
const sources = (page: Page, ok: (src: any) => boolean = () => true) =>
  localWait(page, (s) => { const l = (s.incomeSources ?? []).filter((i: any) => !i.deletedAt); return l.length && ok(l[0]) ? l : null })

/** Continue to the reveal, read it, and Back to the form (the same source is edited next time). */
async function saveAndBack(page: Page) {
  await cont(page).click()
  const r = await incomeReveal(page)
  await backBtn(page).click()
  await expect(amountBox(page)).toBeVisible()
  return r
}

test.describe('ONB-4 income and payday', () => {
  test('I1 amount validation: 0, blank and exponent are rejected; .5 and Arabic digits are accepted; no accounts gives no per-day figure', async ({ page, user }) => {
    await toStep(page, user.id, 'income')
    await expect(cont(page)).toBeDisabled()
    await amountBox(page).fill('0')
    await expect(cont(page)).toBeDisabled()
    await amountBox(page).fill('1e5')
    await expect(cont(page)).toBeDisabled()
    await amountBox(page).fill('.5')
    await expect(cont(page)).toBeEnabled()
    await amountBox(page).fill('٥٠٠٠')
    await expect(cont(page)).toBeEnabled()
    await cont(page).click()
    const rev = await incomeReveal(page)
    expect(rev.perDay, 'no accounts: plain balance, no per-day figure').toBeNull()
    expect(rev.text).toMatch(/Balance\s*0/i)
    const rows = await serverIncome(user.id, (r) => r.length === 1)
    expect(Number(rows[0].amount)).toBe(5000)
  })

  test('I2 amount shapes: decimal, 12 digits, 13 digits (truncated) and a typed minus (dropped) persist as shown', async ({ page, user }) => {
    await toStep(page, user.id, 'income')
    const cases: [string, number][] = [['2500.5', 2500.5], ['999999999999', 999_999_999_999], ['1234567890123', 123_456_789_012], ['-500', 500]]
    for (const [typed, saved] of cases) {
      await fillIncome(page, { amount: typed })
      await saveAndBack(page)
      const src = await sources(page, (x) => Number(x.amount) === saved)
      expect(Number(src[0].amount), `typed ${typed}`).toBe(saved)
    }
    const rows = await serverIncome(user.id, (r) => r.length === 1 && Number(r[0].amount) === 500)
    expect(rows[0]).toMatchObject({ currency: 'EGP', is_recurring: true })
  })

  test('I3 payday chips 1/15/25/28 and custom 29/30/31 save the day and paydayDays as chosen, on one source', async ({ page, user }) => {
    await toStep(page, user.id, 'income')
    await fillIncome(page, { amount: 5000 })
    for (const d of [1, 15, 25, 28] as const) {
      await page.getByRole('button', { name: String(d), exact: true }).click()
      await saveAndBack(page)
      const src = await sources(page, (x) => x.dayOfMonth === d && JSON.stringify(x.paydayDays) === JSON.stringify([d]))
      expect(src).toHaveLength(1)
      expect([src[0].dayOfMonth, src[0].paydayDays], `chip ${d}`).toEqual([d, [d]])
    }
    for (const d of [29, 30, 31]) {
      await customDay(page).fill(String(d))
      await saveAndBack(page)
      const src = await sources(page, (x) => x.dayOfMonth === d && JSON.stringify(x.paydayDays) === JSON.stringify([d]))
      expect([src[0].dayOfMonth, src[0].paydayDays], `custom ${d}`).toEqual([d, [d]])
    }
    const rows = await serverIncome(user.id, (r) => r.length === 1 && r[0].day_of_month === 31)
    expect(rows[0].payday_days).toEqual([31])
    expect(rows[0].name).toBe('Salary')
  })

  test('I4 custom day 0 or 00 is ignored: the earlier chip day stays', async ({ page, user }) => {
    await toStep(page, user.id, 'income')
    await fillIncome(page, { amount: 5000, day: 28 })
    for (const typed of ['0', '00']) {
      await customDay(page).fill(typed)
      await saveAndBack(page)
      const src = await sources(page, (x) => x.dayOfMonth === 28)
      expect(src[0].dayOfMonth, `typed ${typed}`).toBe(28)
    }
  })

  // ONB-03 pinned to today's behaviour (R2, R2b). When fixed, the saved day equals the field (I5) / is not 17 (I6): flip then.
  test('I5 ONB-03: a custom day of 32 shows 32 in the field but saves 31 (known bug)', async ({ page, user }) => {
    await toStep(page, user.id, 'income')
    await fillIncome(page, { amount: 5000, custom: '32' })
    const shown = Number(await customDay(page).inputValue())
    await cont(page).click()
    await incomeReveal(page)
    const rows = await serverIncome(user.id, (r) => r.length === 1)
    knownBug('ONB-03', 'custom payday 32 clamps the saved day to 31 while the field keeps showing 32 (StepIncome.tsx:139-140)')
    expect(shown, 'today: the field keeps 32').toBe(32)
    expect(rows[0].day_of_month, 'today: 31 is saved').toBe(31)
  })

  test('I6 ONB-03: clearing the custom day keeps the old custom day selected invisibly (known bug)', async ({ page, user }) => {
    await toStep(page, user.id, 'income')
    await fillIncome(page, { amount: 5000, custom: '17' })
    await customDay(page).fill('')
    await cont(page).click()
    await incomeReveal(page)
    const rows = await serverIncome(user.id, (r) => r.length === 1)
    knownBug('ONB-03', 'clearing the custom field does not reset day (StepIncome.tsx:140 needs >0), so the earlier 17 is saved with nothing highlighted')
    expect(rows[0].day_of_month, 'today: the invisible 17 is saved').toBe(17)
  })

  test('I7 reveal maths: days to payday and per-day number follow the rule (balance 3,000, payday chip)', async ({ page, user }) => {
    await toStep(page, user.id, 'income', { accounts: [{ kind: 'bank', provider: /^QNB Alahli/, balance: 3000 }] })
    for (const d of [1, 15, 25, 28] as const) {
      await fillIncome(page, { amount: 5000, day: d })
      await cont(page).click()
      const r = await incomeReveal(page)
      const days = await expectedDays(page, d)
      expect(r.days, `payday ${d}`).toBe(days)
      if (days > 0) expect(r.perDay, `payday ${d}`).toBe(Math.floor(3000 / days))
      else expect(r.perDay, 'payday today shows the balance, not a per-day figure').toBeNull()
      expect(r.text).toMatch(/Balance\s*3,000/i)
      expect(r.text).toMatch(/Income\s*5,000/i)
      await backBtn(page).click()
      await expect(amountBox(page)).toBeVisible()
    }
  })

  test('I8 payday today shows the "Payday is today" reveal; tomorrow and 29-31 follow the month-end clamp', async ({ page, user }) => {
    await toStep(page, user.id, 'income', { accounts: [{ kind: 'cash', balance: 1200 }] })
    await fillIncome(page, { amount: 5000 })
    const today = await dayOfMonthToday(page)
    await customDay(page).fill(String(today))
    await cont(page).click()
    const t = await incomeReveal(page)
    expect(t.days).toBe(0)
    expect(t.text).toMatch(/Payday is today/i)
    await backBtn(page).click()
    for (const d of [await dayOfMonthToday(page, 1), 29, 30, 31]) {
      await customDay(page).fill(String(d))
      await cont(page).click()
      const r = await incomeReveal(page)
      expect(r.days, `payday ${d}`).toBe(await expectedDays(page, d))
      await backBtn(page).click()
      await expect(amountBox(page)).toBeVisible()
    }
  })

  test('I9 Steady / It varies persists as incomeStability fixed / variable', async ({ page, user }) => {
    await toStep(page, user.id, 'income')
    await fillIncome(page, { amount: 5000, day: 25, varies: true })
    await saveAndBack(page)
    await serverProfile(user.id, (p) => p.financial_profile?.incomeStability === 'variable')
    await page.getByRole('radio', { name: 'Steady' }).click()
    await saveAndBack(page)
    const p = await serverProfile(user.id, (x) => x.financial_profile?.incomeStability === 'fixed')
    expect(p.financial_profile.incomeStability).toBe('fixed')
  })

  test('I13 Back from the budget step keeps the take-home amount', async ({ page, user }) => {
    await toStep(page, user.id, 'budget', { income: { amount: 5000, day: 25 } })
    await backBtn(page).click()
    // Back may land on the reveal first or on the form directly; walk to the form either way.
    if (!(await amountBox(page).isVisible({ timeout: 3_000 }).catch(() => false))) {
      await incomeReveal(page)
      await backBtn(page).click()
    }
    await expect(amountBox(page)).toBeVisible()
    await expect(amountBox(page)).toHaveValue(/5,?000/)
  })

  test('I10 "I don\'t have regular income" declares it, adds no source and moves on to the budget step', async ({ page, user }) => {
    await toStep(page, user.id, 'budget', { income: 'none' })
    const s = await localWait(page, (st) => st.settings?.noIncomeDeclared === true && st)
    expect(s.incomeSources.filter((i: any) => !i.deletedAt)).toHaveLength(0)
    const rows = await serverIncome(user.id)
    expect(rows).toHaveLength(0)
    expect((await onbRecord(page)).incomeSourceId ?? null).toBeNull()
  })

  test('I11 Back from the reveal and Continue again edits the same source, never a second one', async ({ page, user }) => {
    await toStep(page, user.id, 'income')
    await fillIncome(page, { amount: 4000, day: 15 })
    await saveAndBack(page)
    await fillIncome(page, { amount: 6000, day: 28 })
    await cont(page).click()
    await incomeReveal(page)
    const rows = await serverIncome(user.id, (r) => r.length >= 1 && Number(r[0].amount) === 6000)
    expect(rows).toHaveLength(1)
    expect(rows[0].day_of_month).toBe(28)
    expect((await localWait(page, (s) => s.profile?.financialProfile?.onboarding?.incomeSourceId))).toBeTruthy()
  })

  test('I12 double-tapping Continue on the income form creates one source', async ({ page, user }) => {
    await toStep(page, user.id, 'income')
    await fillIncome(page, { amount: 5000, day: 25 })
    await cont(page).dblclick().catch(() => undefined)
    await incomeReveal(page)
    const rows = await serverIncome(user.id, (r) => r.length >= 1)
    expect(rows, JSON.stringify(rows)).toHaveLength(1)
  })
})
