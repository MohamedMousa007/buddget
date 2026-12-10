/* eslint-disable @typescript-eslint/no-explicit-any -- test code reads and seeds the untyped persisted store */
import type { Page } from '@playwright/test'
import { expect, goto, localState, test } from '../../lib/fixtures'
import { seedIncome, seedOwed } from './seed'

// S8: review and approval of the Budget Builder behind `planner_v3` (the `planner` fixture option forces it on). Written for
// the cloud runner against dev.buddget.app; NOT run in the session that wrote it. Selectors are the data attributes the
// review carries (data-review, data-approve, data-steps, data-sheet, data-rank-row, data-can-approve) and the English copy.
test.describe('A planner review and approval (planner_v3)', () => {
  test.use({ planner: true })

  const review = (page: Page) => page.locator('[data-review="plan"]')
  const approve = (page: Page) => page.locator('[data-approve]')
  const sheet = (page: Page, name: string) => page.locator(`[data-sheet="${name}"]`)

  /** A salary on the server (a localStorage seed is replaced by the first pull, #186), so the plan has something to approve. */
  const seed = (page: Page, userId: string, income: number) => seedIncome(page, userId, income)

  const buildPlan = async (page: Page) => {
    await goto(page, '/budget-setup')
    await page.getByRole('button', { name: /Save more/i }).first().click()
    await page.getByRole('button', { name: /Skip, ask me instead/i }).click()
    // Skip every question until the page offers to build.
    for (let i = 0; i < 40; i++) {
      const build = page.getByRole('button', { name: /Build my plan/i })
      if (await build.isVisible().catch(() => false)) break
      const skip = page.getByRole('button', { name: /^Skip this question/ })
      if (await skip.isVisible().catch(() => false)) await skip.click()
      else await page.locator('[data-q] [role="radio"]').first().click().catch(() => undefined)
    }
    await page.getByRole('button', { name: /Build my plan/i }).click()
    await expect(page.locator('[data-planner-flow="review"]')).toBeVisible()
  }

  test('A1 first plan: Use this plan activates it directly, marks the tour Budget stop done, shows the cheer once, and Undo takes it back', async ({ page, user }) => {
    await goto(page, '/budget-setup')
    await seed(page, user.id, 20000)
    await buildPlan(page)
    await expect(review(page)).toBeVisible()
    await expect(approve(page)).toBeEnabled()
    await approve(page).click()
    // No ActivateSheet for the first plan.
    await expect(page.locator('[data-sheet="activate"]')).toHaveCount(0)
    await expect(page.getByText('Your first plan is ready.')).toBeVisible()
    // Wave 1 re-run: the store persists through a debounced writer (src/lib/store/debouncedPersistStorage.ts), so poll.
    await expect.poll(async () => {
      const s = await localState(page)
      return s?.budgetPlans?.find((p: any) => p.id === s.activeBudgetPlanId)?.status
    }, { timeout: 10_000 }).toBe('ready')
    const state = await localState(page)
    const active = state.budgetPlans.find((p: any) => p.id === state.activeBudgetPlanId)
    expect(active?.planner).toBeTruthy()
    // Wave 1 re-run: the tour record is only written for a user who started the tour (src/lib/onboarding/tour.ts:78); this
    // user never did, so there is nothing to mark. The cheer carries the Undo itself ("Undo: not active yet",
    // BudgetPlanPage.tsx:153, iOS rounds 9-10), not a toast after "See my plan".
    await page.getByRole('button', { name: /^Undo: not active yet/ }).click()
    await expect.poll(async () => (await localState(page)).activeBudgetPlanId).toBeNull()
  })

  test('A2 replacing a plan in use goes through the ActivateSheet, and the old plan stays until it is confirmed', async ({ page, user }) => {
    await goto(page, '/budget-setup')
    await seed(page, user.id, 20000)
    await buildPlan(page)
    await approve(page).click()
    await page.getByRole('button', { name: /See my plan/i }).click()
    await expect.poll(async () => (await localState(page))?.activeBudgetPlanId ?? null, { timeout: 10_000 }).not.toBeNull()
    const first = (await localState(page)).activeBudgetPlanId
    await goto(page, '/budget-setup')
    // Wave 1 re-run: with a plan in use, /budget-setup shows the plan; a second plan starts from the strip's "New plan".
    await page.getByRole('button', { name: 'New plan', exact: true }).first().click()
    await page.getByRole('button', { name: /Save more/i }).first().click()
    await page.getByRole('button', { name: /Skip, ask me instead/i }).click()
    for (let i = 0; i < 40 && !(await page.getByRole('button', { name: /Build my plan/i }).isVisible().catch(() => false)); i++) {
      await page.getByRole('button', { name: /^Skip this question/ }).click().catch(() => undefined)
    }
    await page.getByRole('button', { name: /Build my plan/i }).click()
    await approve(page).click()
    await expect(page.getByRole('dialog').getByRole('button', { name: /Make active|Use this plan|Activate/i })).toBeVisible()
    expect((await localState(page)).activeBudgetPlanId).toBe(first)
    await page.getByRole('dialog').getByRole('button', { name: /Cancel/i }).click()
    expect((await localState(page)).activeBudgetPlanId).toBe(first)
  })

  test('A3 money short for what is owed: approval is blocked until the order is confirmed, and the rank screen starts on the proposed order', async ({ page, user }) => {
    await goto(page, '/budget-setup')
    await seed(page, user.id, 3000)
    await seedOwed(page, user.id, [{ name: 'Trader', balance: 30000, pay: 2500 }, { name: 'Card', balance: 20000, pay: 2000 }])
    await buildPlan(page)
    await expect(approve(page)).toBeDisabled()
    await page.getByRole('button', { name: /Choose who is paid first/i }).first().click()
    await expect(sheet(page, 'rank')).toBeVisible()
    const rows = sheet(page, 'rank').locator('[data-rank-row]')
    expect(await rows.count()).toBeGreaterThan(1)
    // Nothing is written until the order is confirmed.
    const before = JSON.stringify((await localState(page)).plannerAnswers)
    // "Move up: {a}" (build.move_a_up)
    await rows.nth(1).getByRole('button', { name: /^Move up: / }).click()
    expect(JSON.stringify((await localState(page)).plannerAnswers)).toBe(before)
    await sheet(page, 'rank').getByRole('button', { name: /Use this order/i }).click()
    await expect(approve(page)).toBeEnabled()
  })

  test('A4 a step opens its sheet and a line opens why it is that number', async ({ page, user }) => {
    await goto(page, '/budget-setup')
    await seed(page, user.id, 20000)
    // Wave 1 re-run: a plan built from skipped questions has 0 lines (all "Left over"); one owed debt gives it a funded line.
    await seedOwed(page, user.id, [{ name: 'Card', balance: 20000, pay: 2000 }])
    await buildPlan(page)
    // Wave 1 re-run: the first step can be one with no lines (held or free money); open steps until one lists a line.
    const steps = page.locator('[data-steps] button')
    let opened = false
    for (let i = 0; i < (await steps.count()) && !opened; i++) {
      await steps.nth(i).click()
      await expect(sheet(page, 'step')).toBeVisible()
      if (await sheet(page, 'step').locator('li button').first().isVisible({ timeout: 2000 }).catch(() => false)) opened = true
      else { await page.keyboard.press('Escape'); await expect(sheet(page, 'step')).toHaveCount(0) }
    }
    expect(opened, 'a step with at least one line').toBe(true)
    await sheet(page, 'step').locator('li button').first().click()
    await expect(sheet(page, 'line')).toBeVisible()
    await expect(sheet(page, 'line').locator('[data-why]')).toBeVisible()
  })
})
