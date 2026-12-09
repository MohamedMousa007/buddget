/* eslint-disable @typescript-eslint/no-explicit-any -- test code reads the untyped persisted store */
import type { Page } from '@playwright/test'
import { expect, localState, test } from '../lib/fixtures'

/** Onboarding v2 tour, phase 6: pause, resume on the same stop, browser back inside a stop, finish lands on Flow and never restarts. */
test.describe('O guided tour (onboarding_v2)', () => {
  test.use({ tour: true })

  const bar = (page: Page) => page.locator('.tour-bar')
  const bubble = (page: Page) => page.locator('.tour-say')
  const record = async (page: Page): Promise<any> => (await localState(page))?.profile?.financialProfile?.onboarding

  /** The Pro card shows once at the first pause only for a running trial; either way the app is underneath. */
  async function closeProCard(page: Page, action: string) {
    const pro = page.getByRole('dialog', { name: /Your setup is saved|Your Pro trial is on/ })
    if (await pro.waitFor({ state: 'visible', timeout: 3000 }).then(() => true, () => false)) await pro.getByRole('button', { name: action, exact: true }).click()
  }

  test('O1 explore, resume, skip, pause and resume on the same stop, back during a stop, finish on Flow', async ({ page, user }) => {
    void user
    await test.step('explore on my own: the tour starts paused and Finish setup waits on Flow', async () => {
      await expect(page).toHaveURL(/\/start$/, { timeout: 90_000 })
      await page.getByRole('button', { name: "I'll explore on my own" }).click()
      await expect(page).toHaveURL(/\/flow$/)
      await expect(page.getByRole('heading', { name: 'Finish setting up' })).toBeVisible()
      await expect(bar(page)).toHaveCount(0)
      await expect(page.getByRole('dialog', { name: /Your setup is saved/ })).toHaveCount(0)
      await expect.poll(async () => (await record(page))?.tour?.paused).toBe(true)
    })

    await test.step('Resume the tour opens it on Flow; Skip moves to Accounts', async () => {
      await page.getByRole('button', { name: 'Resume the tour' }).click()
      await expect(bar(page)).toContainText('Flow')
      await expect(bar(page)).toContainText(/1\/(8|9)/)
      await bar(page).getByRole('button', { name: 'Skip', exact: true }).click()
      await expect(bar(page)).toContainText('Accounts')
      await expect(bar(page)).toContainText(/2\/(8|9)/)
    })

    await test.step('✕ asks first; Keep going stays on the stop', async () => {
      await bar(page).getByRole('button', { name: 'Pause the tour' }).click()
      await expect(bubble(page)).toContainText('Pause the tour?')
      await bubble(page).getByRole('button', { name: 'Keep going' }).click()
      await expect(bar(page)).toContainText('Accounts')
      await expect.poll(async () => (await record(page))?.tour).toMatchObject({ stop: 'accounts', paused: false })
    })

    await test.step('Pause returns to Flow with Finish setup; Resume comes back to Accounts', async () => {
      await bar(page).getByRole('button', { name: 'Pause the tour' }).click()
      await bubble(page).getByRole('button', { name: 'Pause', exact: true }).click()
      await closeProCard(page, 'Resume later')
      await expect(page).toHaveURL(/\/flow$/)
      await expect(bar(page)).toHaveCount(0)
      await expect(page.getByRole('heading', { name: 'Finish setting up' })).toBeVisible()
      await expect(page.getByText(/^1 of (8|9) done$/).first()).toBeVisible()
      await expect.poll(async () => (await record(page))?.tour).toMatchObject({ stop: 'accounts', paused: true })
      await page.getByRole('button', { name: 'Resume the tour' }).click()
      await expect(bar(page)).toContainText('Accounts')
      await expect.poll(async () => (await record(page))?.tour).toMatchObject({ stop: 'accounts', paused: false })
    })

    await test.step('browser back during a stop keeps the tour on that stop', async () => {
      await bubble(page).getByRole('button', { name: 'Take me there' }).click()
      await expect(page).toHaveURL(/\/accounts$/)
      await page.goBack()
      await expect(page).toHaveURL(/\/flow$/)
      await expect(bar(page)).toContainText('Accounts')
      await expect(bar(page)).toContainText(/2\/(8|9)/)
      await expect.poll(async () => (await record(page))?.tour?.stop).toBe('accounts')
    })

    await test.step('Skip to Budget; Later there is a skip and starts the finish', async () => {
      for (let i = 0; i < 9 && !((await bar(page).textContent()) ?? '').includes('Budget'); i++) {
        await bar(page).getByRole('button', { name: 'Skip', exact: true }).click()
        await page.waitForTimeout(400)
      }
      await expect(bar(page)).toContainText('Budget')
      await expect(bubble(page)).toContainText('Your budget lives here.')
      await bubble(page).getByRole('button', { name: 'Later', exact: true }).click()
      await expect(bar(page)).toHaveCount(0)
    })

    await test.step('the finish line lists every stop with Budget on Later, then lands on Flow', async () => {
      const done = page.getByRole('dialog', { name: /^You're set up/ })
      await expect(done).toBeVisible()
      await expect(done.getByRole('listitem')).toHaveCount(8)
      await expect(done.getByRole('listitem').filter({ hasText: 'Budget' })).toContainText('Later')
      await done.getByRole('button', { name: 'Start using buddget' }).click()
      await closeProCard(page, 'Start using buddget')
      await expect(page).toHaveURL(/\/flow$/)
      await expect(bar(page)).toHaveCount(0)
      await expect(page.getByRole('heading', { name: 'Finish setting up' })).toBeVisible()
      await expect(page.getByRole('button', { name: 'Resume the tour' })).toHaveCount(0)
      await expect.poll(async () => (await record(page))?.doneAt ?? null).not.toBeNull()
      await expect.poll(async () => (await record(page))?.tour).toMatchObject({ paused: false, status: { budget: 'skipped' } })
    })

    await test.step('a reload never restarts the tour or the start screens', async () => {
      await page.reload({ waitUntil: 'domcontentloaded' })
      await expect(page.getByRole('heading', { name: 'Finish setting up' })).toBeVisible({ timeout: 60_000 })
      await page.waitForTimeout(2000)
      await expect(page).toHaveURL(/\/flow$/)
      await expect(bar(page)).toHaveCount(0)
    })
  })
})
