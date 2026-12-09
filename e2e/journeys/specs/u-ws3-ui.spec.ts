// Owner round WS3 UI (PRs #65-#67, approved design docs/mockups/owner-round/owner-round-v2.html):
// U1 plans strip under the budget hero: a plan opens the deck on that plan, "New plan" opens the builder (PR #66).
// U2 hero note "+N": parts that do not fit move behind "+N"; it opens the full note and closes on Escape, an outside tap
//    and browser back; the hero figure swaps to the exact amount in place and back (PR #65).
// U3 empty states on a fresh account: Accounts guide, Savings, Debts, Paydays, Notifications (PRs #63, #67).
import { randomUUID } from 'node:crypto'
import { insertRows } from '../lib/admin'
import { env } from '../lib/env'
import { expect, goto, test } from '../lib/fixtures'
import { dialog } from '../lib/ui'
import { seed } from './round3/seed'

const today = () => new Date().toISOString().slice(0, 10)

test('U1 plans strip: a plan opens the deck on that plan; New plan opens the builder', async ({ page, user }) => {
  await seed(page, user.id, 'budget_plans', [{ id: randomUUID(), name: 'QA Plan A' }, { id: randomUUID(), name: 'QA Plan B' }])
  await page.goto('/budget', { waitUntil: 'domcontentloaded' })
  const strip = page.locator('main')
  await expect(strip.getByRole('heading', { name: 'Plans' })).toBeVisible({ timeout: 60_000 })
  await expect(strip.getByRole('button', { name: /^QA Plan A, / })).toBeVisible()
  await strip.getByRole('button', { name: /^QA Plan B, / }).click()
  const deck = dialog(page, 'Your budgets')
  await expect(deck.getByRole('radio', { name: /^QA Plan B, / })).toHaveAttribute('aria-checked', 'true')
  await expect(deck.getByRole('radio', { name: /^QA Plan A, / })).toHaveAttribute('aria-checked', 'false')
  await page.keyboard.press('Escape')
  await expect(deck).toBeHidden()
  await strip.getByRole('button', { name: /^QA Plan A, / }).click()
  await expect(dialog(page, 'Your budgets').getByRole('radio', { name: /^QA Plan A, / })).toHaveAttribute('aria-checked', 'true')
  await page.keyboard.press('Escape')
  await strip.getByRole('button', { name: 'New plan', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Build your budget' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Close builder' })).toBeVisible()
})

test('U2 hero: the "+N" note opens the full note and closes three ways; the figure swaps to the exact amount', async ({ page, user }) => {
  await insertRows('expenses', user.id, [{ id: randomUUID(), amount: 98765432.1, currency: 'EGP', description: 'QA big spend', category: 'Food', expense_date: today() }])
  await insertRows('income_events', user.id, [{ id: randomUUID(), amount: 123456789.55, currency: 'EGP', name: 'QA big pay', received_date: today(), status: 'confirmed' }])
  await seed(page, user.id, 'payment_methods', [{ id: randomUUID(), name: 'CIB', type: 'bank_account', currency: 'EGP', color: '#1f6feb', opening_balance: 123456789.55, opening_at: new Date(Date.now() - 3 * 86_400_000).toISOString() }])
  await page.setViewportSize({ width: 320, height: 740 })
  await goto(page, '/flow')
  // Seeded data on screen first (CLAUDE.md preview rule 4).
  await expect(page.locator('main').getByRole('button', { name: /^QA big spend/ })).toBeVisible()
  const chip = page.locator('main').getByRole('button', { name: /^Show more \(\+\d\)$/ })
  const card = page.locator('[data-slot="popover-content"]')

  await test.step('at 320 px the Flow note shows "+1"; it opens the whole note, Escape closes it', async () => {
    await expect(chip).toHaveText('+1')
    await chip.click()
    await expect(card).toContainText('123,456,789.55')
    await expect(card).toContainText('98,765,432.10')
    await page.keyboard.press('Escape')
    await expect(card).toHaveCount(0)
  })
  await test.step('an outside tap closes it', async () => {
    await chip.click()
    await expect(card).toBeVisible()
    await page.locator('main').getByText('Spent', { exact: true }).click()
    await expect(card).toHaveCount(0)
  })
  await test.step('browser back closes it and stays on Flow', async () => {
    await page.goto('/accounts', { waitUntil: 'domcontentloaded' })
    await goto(page, '/flow')
    await chip.click()
    await expect(card).toBeVisible()
    await page.goBack()
    await expect(card).toHaveCount(0)
  })
  await test.step('on a wide screen everything fits: no chip', async () => {
    await page.setViewportSize({ width: 1280, height: 860 })
    await goto(page, '/flow')
    await expect(page.locator('main').getByRole('button', { name: /^QA big spend/ })).toBeVisible()
    await expect(chip).toHaveCount(0)
    await page.setViewportSize({ width: 320, height: 740 })
  })
  await test.step('Accounts hero: "123.5M" swaps to "123,456,789.55" in place and back', async () => {
    await goto(page, '/accounts')
    const free = page.locator('main').getByRole('button', { name: 'Free to spend, 123,456,789.55 EGP' })
    await expect(free).toHaveText('123.5M')
    await free.click()
    await expect(free).toHaveText('123,456,789.55')
    await expect(page.locator('main').getByRole('button', { name: /^Net worth, / })).toContainText('123.5M')
    await free.click()
    await expect(free).toHaveText('123.5M')
  })
})

test('U3 empty states on a fresh account: Accounts guide, Savings, Debts, Paydays, Notifications', async ({ page, user }) => {
  await test.step('Accounts: the add guide', async () => {
    await goto(page, '/accounts')
    await expect(page.locator('main').getByText('See what you can really spend')).toBeVisible()
    for (const n of [/^Bank account Current or savings/, /^Card Debit, credit or prepaid/, /^Wallet InstaPay/]) await expect(page.locator('main').getByRole('button', { name: n })).toBeVisible()
    await expect(page.locator('main').getByRole('link', { name: 'Turn on bank messages to fill this in' })).toBeVisible()
  })
  await test.step('Savings: "Put money aside" with Pocket, Property, Gold or investment and Add savings; no zero hero', async () => {
    await page.goto('/wealth', { waitUntil: 'domcontentloaded' })
    await expect(page.locator('main').getByText('Put money aside', { exact: true })).toBeVisible({ timeout: 60_000 })
    for (const n of [/^Pocket Money for later/, /^Property You set the value/, /^Gold or investment/, /^Add savings$/]) await expect(page.locator('main').getByRole('button', { name: n })).toBeVisible()
    await page.locator('main').getByRole('button', { name: /^Pocket Money for later/ }).click()
    await expect(page.getByRole('dialog').last()).toBeVisible()
    await page.keyboard.press('Escape')
  })
  await test.step('Debts: "No debts to track" with Add a debt', async () => {
    await goto(page, '/debts')
    await expect(page.locator('main').getByText('No debts to track')).toBeVisible()
    await page.locator('main').getByRole('button', { name: 'Add a debt' }).click()
    await expect(dialog(page, 'Add a debt')).toBeVisible()
    await page.keyboard.press('Escape')
  })
  await test.step('Paydays: "Tell buddget when you get paid" with the income kinds', async () => {
    await page.goto('/paydays', { waitUntil: 'domcontentloaded' })
    await expect(page.locator('main').getByText('Tell buddget when you get paid')).toBeVisible({ timeout: 60_000 })
    for (const n of [/^Salary/, /^Rental income/, /^Dividends/, /^Something else/]) await expect(page.locator('main').getByRole('button', { name: n })).toBeVisible()
  })
  await test.step('Notifications: an empty section says "You\'re all caught up"', async () => {
    // With nothing saved the client adds a "Haven't saved yet" nudge (useNotifications), so this last step gives the
    // account one pocket, and removes its own server notification rows, so Updates is empty.
    await seed(page, user.id, 'savings_accounts', [{ name: 'QA Pocket', currency: 'EGP', opening_balance: 100, current_balance: 100 }])
    const H = { apikey: env('SUPABASE_SECRET_KEY'), Authorization: `Bearer ${env('SUPABASE_SECRET_KEY')}` }
    const r = await fetch(`${env('NEXT_PUBLIC_SUPABASE_URL')}/rest/v1/notifications?user_id=eq.${user.id}`, { method: 'DELETE', headers: H })
    expect(r.ok).toBe(true)
    await page.goto('/notifications', { waitUntil: 'domcontentloaded' })
    await page.getByRole('radio', { name: /^Updates/ }).click({ timeout: 60_000 })
    await expect(page.locator('main').getByText('You’re all caught up')).toBeVisible()
    await expect(page.locator('main').getByText('Due dates, held messages and alerts show up here.')).toBeVisible()
  })
})
