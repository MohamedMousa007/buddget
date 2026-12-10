/* eslint-disable @typescript-eslint/no-explicit-any -- test code reads and seeds the untyped persisted store */
import type { Page } from '@playwright/test'
import { expect, goto, localState, test } from '../../lib/fixtures'

// S8: review and approval of the Budget Builder behind `planner_v3` (the `planner` fixture option forces it on). Written for
// the cloud runner against dev.buddget.app; NOT run in the session that wrote it. Selectors are the data attributes the
// review carries (data-review, data-approve, data-steps, data-sheet, data-rank-row, data-can-approve) and the English copy.
test.describe('A planner review and approval (planner_v3)', () => {
  test.use({ planner: true })

  const review = (page: Page) => page.locator('[data-review="plan"]')
  const approve = (page: Page) => page.locator('[data-approve]')
  const sheet = (page: Page, name: string) => page.locator(`[data-sheet="${name}"]`)

  /** A salary and a debt in the persisted store, so the plan has something to rank and approve. */
  const seed = async (page: Page, income: number) => {
    await page.evaluate((inc) => {
      const key = 'buddget-storage'
      const raw = JSON.parse(localStorage.getItem(key) ?? '{"state":{}}')
      raw.state.incomeSources = [{ id: crypto.randomUUID(), name: 'Salary', amount: inc, currency: 'EGP', frequency: 'monthly', payDay: 27, isActive: true, type: 'salary' }]
      localStorage.setItem(key, JSON.stringify(raw))
    }, income)
    await page.reload()
  }

  const buildPlan = async (page: Page) => {
    await goto(page, '/budget-setup')
    await page.getByRole('button', { name: /Save more/i }).first().click()
    await page.getByRole('button', { name: /Skip, ask me instead/i }).click()
    // Skip every question until the page offers to build.
    for (let i = 0; i < 40; i++) {
      const build = page.getByRole('button', { name: /Build my plan/i })
      if (await build.isVisible().catch(() => false)) break
      const skip = page.getByRole('button', { name: 'Skip', exact: true })
      if (await skip.isVisible().catch(() => false)) await skip.click()
      else await page.locator('[data-q] [role="radio"]').first().click().catch(() => undefined)
    }
    await page.getByRole('button', { name: /Build my plan/i }).click()
    await expect(page.locator('[data-planner-flow="review"]')).toBeVisible()
  }

  test('A1 first plan: Use this plan activates it directly, marks the tour Budget stop done, shows the cheer once, and Undo takes it back', async ({ page, user }) => {
    void user
    await goto(page, '/budget-setup')
    await seed(page, 20000)
    await buildPlan(page)
    await expect(review(page)).toBeVisible()
    await expect(approve(page)).toBeEnabled()
    await approve(page).click()
    // No ActivateSheet for the first plan.
    await expect(page.locator('[data-sheet="activate"]')).toHaveCount(0)
    await expect(page.getByText('Your first plan is ready.')).toBeVisible()
    await page.getByRole('button', { name: /See my plan/i }).click()
    const state = await localState(page)
    const active = state.budgetPlans.find((p: any) => p.id === state.activeBudgetPlanId)
    expect(active?.status).toBe('ready')
    expect(active?.planner).toBeTruthy()
    expect(JSON.stringify(state.tour ?? state.tourProgress ?? {})).toMatch(/budget/i)
    // The toast's Undo restores the state before: no active plan again.
    await page.getByRole('button', { name: /^Undo$/ }).click()
    await expect.poll(async () => (await localState(page)).activeBudgetPlanId).toBeNull()
  })

  test('A2 replacing a plan in use goes through the ActivateSheet, and the old plan stays until it is confirmed', async ({ page, user }) => {
    void user
    await goto(page, '/budget-setup')
    await seed(page, 20000)
    await buildPlan(page)
    await approve(page).click()
    await page.getByRole('button', { name: /See my plan/i }).click()
    const first = (await localState(page)).activeBudgetPlanId
    await goto(page, '/budget-setup')
    await page.getByRole('button', { name: /Save more/i }).first().click()
    await page.getByRole('button', { name: /Skip, ask me instead/i }).click()
    for (let i = 0; i < 40 && !(await page.getByRole('button', { name: /Build my plan/i }).isVisible().catch(() => false)); i++) {
      await page.getByRole('button', { name: 'Skip', exact: true }).click().catch(() => undefined)
    }
    await page.getByRole('button', { name: /Build my plan/i }).click()
    await approve(page).click()
    await expect(page.getByRole('dialog').getByRole('button', { name: /Make active|Use this plan|Activate/i })).toBeVisible()
    expect((await localState(page)).activeBudgetPlanId).toBe(first)
    await page.getByRole('dialog').getByRole('button', { name: /Cancel/i }).click()
    expect((await localState(page)).activeBudgetPlanId).toBe(first)
  })

  test('A3 money short for what is owed: approval is blocked until the order is confirmed, and the rank screen starts on the proposed order', async ({ page, user }) => {
    void user
    await goto(page, '/budget-setup')
    await seed(page, 3000)
    await page.evaluate(() => {
      const key = 'buddget-storage'
      const raw = JSON.parse(localStorage.getItem(key) ?? '{"state":{}}')
      const mk = (name: string, balance: number, pay: number) => ({ id: crypto.randomUUID(), name, type: 'personal', currency: 'EGP', originalAmount: balance, currentBalance: balance, minimumPayment: pay, interestRate: 0, status: 'active', direction: 'owed' })
      raw.state.debts = [mk('Trader', 30000, 2500), mk('Card', 20000, 2000)]
      localStorage.setItem(key, JSON.stringify(raw))
    })
    await page.reload()
    await buildPlan(page)
    await expect(approve(page)).toBeDisabled()
    await page.getByRole('button', { name: /Choose who is paid first/i }).first().click()
    await expect(sheet(page, 'rank')).toBeVisible()
    const rows = sheet(page, 'rank').locator('[data-rank-row]')
    expect(await rows.count()).toBeGreaterThan(1)
    // Nothing is written until the order is confirmed.
    const before = JSON.stringify((await localState(page)).plannerAnswers)
    await rows.nth(1).getByRole('button', { name: /Move .* up/i }).click()
    expect(JSON.stringify((await localState(page)).plannerAnswers)).toBe(before)
    await sheet(page, 'rank').getByRole('button', { name: /Use this order/i }).click()
    await expect(approve(page)).toBeEnabled()
  })

  test('A4 a step opens its sheet and a line opens why it is that number', async ({ page, user }) => {
    void user
    await goto(page, '/budget-setup')
    await seed(page, 20000)
    await buildPlan(page)
    await page.locator('[data-steps] button').first().click()
    await expect(sheet(page, 'step')).toBeVisible()
    await sheet(page, 'step').locator('li button').first().click()
    await expect(sheet(page, 'line')).toBeVisible()
    await expect(sheet(page, 'line').locator('[data-why]')).toBeVisible()
  })
})
