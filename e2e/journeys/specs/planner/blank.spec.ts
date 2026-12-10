/* eslint-disable @typescript-eslint/no-explicit-any -- test code reads and seeds the untyped persisted store */
import type { Page } from '@playwright/test'
import { expect, goto, localState, test } from '../../lib/fixtures'
import { SEED, seedRows } from '../round4/stu-helpers'

// S9: Build it yourself (Blank) on engine v3 behind `planner_v3` (the `planner` fixture option forces it on). Written for the
// cloud runner against dev.buddget.app; NOT run in the session that wrote it. Selectors: data-blank-builder, data-blank-summary,
// data-no-income, data-review, data-approve, the amount boxes by their label ("Amount a month for <line>") and the English copy.
test.describe('Build it yourself on the new engine (planner_v3)', () => {
  test.use({ planner: true })

  const builder = (page: Page) => page.locator('[data-blank-builder]')
  const amount = (page: Page, name: string) => page.getByRole('textbox', { name: `Amount a month for ${name}` })

  /** Income on the server (service role, then a reload): a write to the persisted store is replaced by the first pull on dev. */
  const seedIncome = async (page: Page, userId: string, income: number) => { await seedRows(page, userId, 'income_sources', [SEED.income(income)]) }

  /**
   * Waits for /api/flags before tapping Blank: until it answers `planner_v3` is null and Blank opens the old builder
   * (BO-01, see the B0 case below).
   */
  const openBlank = async (page: Page) => {
    const flags = page.waitForResponse((r) => /\/api\/flags(\?|$)/.test(r.url()))
    await goto(page, '/budget-setup')
    await flags
    await page.getByRole('button', { name: /^Blank/i }).first().click()
    await expect(builder(page)).toBeVisible()
  }

  const addFromLibrary = async (page: Page, group: string, line: string, value: string) => {
    // The library's group card ("Food 4 kinds"), not the group chip of a line of your own ("Food").
    await page.getByRole('button', { name: new RegExp(`^${group} \\d+ kinds?$`) }).click()
    await page.getByRole('button', { name: new RegExp(line, 'i') }).first().click()
    await amount(page, line).fill(value)
    await page.getByRole('button', { name: /Add this line/i }).first().click()
  }

  const blankAnswers = async (page: Page) => ((await localState(page)).plannerAnswers ?? []).filter((a: any) => String(a.q).startsWith('blank-'))

  test('B0 BO-01: Blank tapped before /api/flags answers opens the old builder (open bug)', async ({ page, user }) => {
    void user
    // The flag is kept in memory only (src/lib/flags/useFeatureFlag.ts), so every page load starts at null; onBlank reads null
    // as off (BudgetPlanPage.tsx: plannerV3 = plannerFlag === true). A slow answer makes the window wide enough to tap in.
    test.fail()
    await goto(page, '/flow')
    await page.route(/\/api\/flags(\?|$)/, async (route) => { await new Promise((r) => setTimeout(r, 8000)); await route.fallback() })
    await page.goto('/budget-setup', { waitUntil: 'domcontentloaded' })
    await page.getByRole('button', { name: /^Blank/i }).first().click({ timeout: 7000 })
    await expect(page.getByRole('button', { name: 'Finish and review' })).toHaveCount(0, { timeout: 3000 })
    await expect(builder(page)).toBeVisible()
  })

  test('B1 Blank opens the lines page, not the old builder; with no income it asks for it', async ({ page, user }) => {
    void user
    await openBlank(page)
    await expect(page.getByText('Build it yourself')).toBeVisible()
    await expect(page.locator('[data-no-income]')).toBeVisible()
    await expect(page.getByRole('button', { name: /Use this plan/i })).toBeDisabled()
    await page.getByRole('button', { name: /Tell me what comes in/i }).click()
    await expect(builder(page)).toHaveCount(0)
  })

  test('B2 add a line from the library: it is saved at once, survives a reload, and the left figure moves', async ({ page, user }) => {
    await goto(page, '/budget-setup')
    await seedIncome(page, user.id, 20000)
    await openBlank(page)
    const before = await page.locator('[data-left]').getAttribute('data-left')
    await addFromLibrary(page, 'Food', 'Groceries', '4000')
    await expect(page.getByText('Lines you added')).toBeVisible()
    await expect(amount(page, 'Groceries')).toHaveValue(/4,?000/)
    await expect.poll(async () => (await blankAnswers(page)).length).toBe(1)
    expect(await page.locator('[data-left]').getAttribute('data-left')).not.toBe(before)
    await openBlank(page)
    await expect(amount(page, 'Groceries')).toHaveValue(/4,?000/)
  })

  test('B3 change an amount (saved after a short pause, one answer, no duplicate), 0 is refused and keeps the amount, remove takes the line out', async ({ page, user }) => {
    await goto(page, '/budget-setup')
    await seedIncome(page, user.id, 20000)
    await openBlank(page)
    await addFromLibrary(page, 'Food', 'Groceries', '4000')
    await amount(page, 'Groceries').fill('5200')
    await expect.poll(async () => JSON.stringify((await blankAnswers(page))[0]?.body ?? {})).toContain('5200')
    expect(await blankAnswers(page)).toHaveLength(1)
    await amount(page, 'Groceries').fill('0')
    await expect(page.getByText('Enter an amount above zero.')).toBeVisible()
    await expect(page.getByRole('button', { name: /Use this plan/i })).toBeDisabled()
    expect(JSON.stringify((await blankAnswers(page))[0].body)).toContain('5200')
    await page.getByRole('button', { name: /Remove Groceries/i }).click()
    await expect(amount(page, 'Groceries')).toHaveCount(0)
    await expect.poll(async () => JSON.stringify((await blankAnswers(page))[0]?.body ?? {})).not.toContain('5200')
  })

  test('B4 a line of your own takes the group it belongs to and keeps its name', async ({ page, user }) => {
    await goto(page, '/budget-setup')
    await seedIncome(page, user.id, 20000)
    await openBlank(page)
    await page.getByLabel(/What is it called/i).fill('Bus pass')
    const chip = page.getByRole('button', { name: 'Transport', exact: true })
    await chip.click()
    await expect(chip, 'the group chip is selected after one tap').toHaveAttribute('aria-pressed', 'true')
    await page.getByRole('button', { name: /Add this line/i }).last().click()
    await amount(page, 'Bus pass').fill('300')
    await page.getByRole('button', { name: /Add this line/i }).first().click()
    await expect(page.getByText('Lines you added')).toBeVisible()
    await expect.poll(async () => JSON.stringify(await blankAnswers(page))).toContain('Bus pass')
  })

  test('B5 Use this plan goes to the review (S8), the line is in the plan, Change something returns to the lines, approving saves a custom plan', async ({ page, user }) => {
    await goto(page, '/budget-setup')
    await seedIncome(page, user.id, 20000)
    await openBlank(page)
    await addFromLibrary(page, 'Housing', 'Rent', '7000')
    await page.getByRole('button', { name: /Use this plan/i }).click()
    await expect(page.locator('[data-review="plan"]')).toBeVisible()
    // The review shows groups, not line names: the 7,000 rent is "What you need to live", and its step sheet lists Rent.
    await expect(page.locator('[data-review="plan"]').getByRole('button', { name: 'What you need to live' }).filter({ hasText: '7,000' })).toBeVisible()
    await page.getByRole('button', { name: /Change something/i }).click()
    await expect(builder(page)).toBeVisible()
    await expect(amount(page, 'Rent')).toBeVisible()
    await page.getByRole('button', { name: /Use this plan/i }).click()
    await expect(page.locator('[data-approve]')).toBeEnabled()
    await page.locator('[data-approve]').click()
    await page.getByRole('button', { name: /See my plan/i }).click()
    const state = await localState(page)
    const active = state.budgetPlans.find((p: any) => p.id === state.activeBudgetPlanId)
    expect(active?.status).toBe('ready')
    expect(active?.planner).toBeTruthy()
    expect(active?.categories.some((c: any) => Number(c.amount) === 7000)).toBe(true)
  })
})
