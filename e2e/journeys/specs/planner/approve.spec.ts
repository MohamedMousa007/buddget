/* eslint-disable @typescript-eslint/no-explicit-any -- test code reads and seeds the untyped persisted store */
import type { Page } from '@playwright/test'
import { expect, goto, localState, test } from '../../lib/fixtures'
import { SEED, seedRows } from '../round4/stu-helpers'

// S8: review and approval of the Budget Builder behind `planner_v3` (the `planner` fixture option forces it on). Written for
// the cloud runner against dev.buddget.app; NOT run in the session that wrote it. Selectors are the data attributes the
// review carries (data-review, data-approve, data-steps, data-sheet, data-rank-row, data-can-approve) and the English copy.
test.describe('A planner review and approval (planner_v3)', () => {
  test.use({ planner: true })

  const review = (page: Page) => page.locator('[data-review="plan"]')
  const approve = (page: Page) => page.locator('[data-approve]')
  const sheet = (page: Page, name: string) => page.locator(`[data-sheet="${name}"]`)

  /**
   * A salary on the server (service role, then a reload). Writing the persisted store does not hold on dev: the first pull
   * replaces it, so the review said "No income is known yet" (test bug found on the first run, 2026-12-10).
   */
  const seed = async (page: Page, userId: string, income: number) => { await seedRows(page, userId, 'income_sources', [SEED.income(income)]) }
  /** A monthly instalment the planner reads as a payment owed (fromStore: installmentAmount + installmentFrequency). */
  const owed = (name: string, balance: number, pay: number) => ({ name, person: name, amount: balance, remaining_amount: balance, starting_balance: balance, currency: 'EGP', debt_type: 'installment', direction: 'i_owe', status: 'active', installment_amount: pay, installment_frequency: 'monthly', installment_provider_name: name })

  /** Opens "Save more". With a plan already there, /budget-setup opens "Your budgets" first: New plan leads to the start cards. */
  const startSave = async (page: Page) => {
    await goto(page, '/budget-setup')
    const budgets = page.getByRole('dialog', { name: 'Your budgets' })
    // Not the plan row "Save more · December 2026, Active" on the Plan tab: that opens Your budgets.
    const card = page.getByRole('button', { name: /^Save more(?! ·)/ }).first()
    // With an active plan the page is the Budget page: its "New plan" (or the Your budgets sheet's) leads to the start cards.
    const newPlan = page.getByRole('main').getByRole('button', { name: /^New plan$/ })
    await expect(budgets.or(card).or(newPlan).first()).toBeVisible()
    if (await budgets.isVisible()) await budgets.getByRole('button', { name: /^New plan/ }).click()
    else if (!(await card.isVisible()) && (await newPlan.isVisible())) await newPlan.click()
    await card.click()
    // The opener is asked once; a second build may go straight to the questions or the review.
    const skipOpener = page.getByRole('button', { name: /Skip, ask me instead/i })
    await expect(skipOpener.or(page.locator('[data-q]')).or(page.locator('[data-planner-flow="review"]')).first()).toBeVisible()
    if (await skipOpener.isVisible()) await skipOpener.click()
  }

  const buildPlan = async (page: Page) => {
    await startSave(page)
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
    await expect.poll(async () => (await localState(page)).activeBudgetPlanId).not.toBeNull()
    const state = await localState(page)
    const active = state.budgetPlans.find((p: any) => p.id === state.activeBudgetPlanId)
    expect(active?.status).toBe('ready')
    expect(active?.planner).toBeTruthy()
    // The tour's writers are no-ops without a tour record (src/lib/onboarding/tour.ts): only a tour user gets the Budget stop.
    const tour = state.profile?.financialProfile?.onboarding?.tour
    if (tour) expect(tour.status?.budget).toBeTruthy()
    // The cheer carries the Undo itself (iOS rounds 9-10): it restores the state before, so no active plan again.
    await page.getByRole('button', { name: /^Undo: not active yet/ }).click()
    await expect.poll(async () => (await localState(page)).activeBudgetPlanId).toBeNull()
  })

  test('A2 replacing a plan in use goes through the ActivateSheet, and the old plan stays until it is confirmed', async ({ page, user }) => {
    await goto(page, '/budget-setup')
    await seed(page, user.id, 20000)
    await buildPlan(page)
    await approve(page).click()
    await page.getByRole('button', { name: /See my plan/i }).click()
    const first = (await localState(page)).activeBudgetPlanId
    expect(first).not.toBeNull()
    await startSave(page)
    const inReview = () => page.locator('[data-planner-flow="review"]').isVisible()
    for (let i = 0; i < 40 && !(await inReview()) && !(await page.getByRole('button', { name: /Build my plan/i }).isVisible().catch(() => false)); i++) {
      await page.getByRole('button', { name: /^Skip this question/ }).click({ timeout: 3000 }).catch(() => undefined)
    }
    if (!(await inReview())) await page.getByRole('button', { name: /Build my plan/i }).click()
    await approve(page).click()
    await expect(page.getByRole('dialog').getByRole('button', { name: /Make active|Use this plan|Activate/i })).toBeVisible()
    expect((await localState(page)).activeBudgetPlanId).toBe(first)
    await page.getByRole('dialog').getByRole('button', { name: /Cancel/i }).click()
    expect((await localState(page)).activeBudgetPlanId).toBe(first)
  })

  test('A3 money short for what is owed: approval is blocked until the order is confirmed, and the rank screen starts on the proposed order', async ({ page, user }) => {
    await goto(page, '/budget-setup')
    await seed(page, user.id, 3000)
    await seedRows(page, user.id, 'debts', [owed('Trader', 30000, 2500), owed('Card plan', 20000, 2000)])
    await buildPlan(page)
    await expect(approve(page)).toBeDisabled()
    await page.getByRole('button', { name: /Choose who is paid first/i }).first().click()
    await expect(sheet(page, 'rank')).toBeVisible()
    const rows = sheet(page, 'rank').locator('[data-rank-row]')
    expect(await rows.count()).toBeGreaterThan(1)
    // Nothing is written until the order is confirmed.
    const before = JSON.stringify((await localState(page)).plannerAnswers)
    await sheet(page, 'rank').getByRole('button', { name: /^Move up:/ }).nth(1).click()
    const after = JSON.stringify((await localState(page)).plannerAnswers)
    test.info().annotations.push({ type: 'plannerAnswers', description: `before ${before}\nafter ${after}` })
    expect(after, 'plannerAnswers after Move up, before Use this order').toBe(before)
    await sheet(page, 'rank').getByRole('button', { name: /Use this order/i }).click()
    await expect(approve(page)).toBeEnabled()
  })

  test('A4 a step opens its sheet and a line opens why it is that number', async ({ page, user }) => {
    await goto(page, '/budget-setup')
    await seed(page, user.id, 20000)
    // A monthly instalment gives the plan a line; with income alone and every question skipped the plan has 0 lines and one
    // step, Left over (planner v3 reads subscriptions, not recurring bills).
    await seedRows(page, user.id, 'debts', [owed('Trader', 30000, 2500)])
    await buildPlan(page)
    // Not every step has lines ("Left over" has none): open the first step whose sheet lists a line.
    const steps = page.locator('[data-steps] button')
    let found = false
    for (let i = 0; i < (await steps.count()) && !found; i++) {
      await steps.nth(i).click()
      await expect(sheet(page, 'step')).toBeVisible()
      found = (await sheet(page, 'step').locator('li button').count()) > 0
      if (!found) { await page.keyboard.press('Escape'); await expect(sheet(page, 'step')).toHaveCount(0) }
    }
    expect(found, 'a step with lines').toBe(true)
    await sheet(page, 'step').locator('li button').first().click()
    await expect(sheet(page, 'line')).toBeVisible()
    await expect(sheet(page, 'line').locator('[data-why]')).toBeVisible()
  })
})
