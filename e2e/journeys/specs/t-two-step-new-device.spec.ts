import type { Page } from '@playwright/test'
import { PASSWORD, createConfirmedUser, deleteUser, enableTwoStep, qaEmail, signInOtp } from '../lib/admin'
import { expect, test, waitSynced } from '../lib/fixtures'

/**
 * AUTH-2STEP-1 (2026-12-01, Play closed test): a 2-step account signing in on a new device was thrown back to the login
 * page with no code screen, because the login page ran the second step after SIGNED_IN had unmounted it and signed out.
 * The second step now belongs to SecondFactorGate alone (docs/fixes/2026-12-01-signin-second-factor.md).
 */
const codeScreen = (page: Page) => page.getByRole('main').filter({ hasText: /one more step/i })
const signedIn = (page: Page) =>
  page.getByRole('button', { name: /^Profile menu/ }).or(page.getByRole('heading', { name: /What should I call you/ }))

async function passwordSignIn(page: Page, email: string) {
  await page.goto('/flow', { waitUntil: 'domcontentloaded' })
  await page.getByRole('textbox', { name: 'Email' }).fill(email, { timeout: 60_000 })
  await page.getByRole('button', { name: 'Continue', exact: true }).click()
  await page.getByRole('textbox', { name: 'Password' }).fill(PASSWORD)
  await page.getByRole('button', { name: 'Sign me in' }).click()
}

test('T1 2-step account on a new device: code screen stays up, code signs in, device is remembered @desktop', async ({ page }) => {
  test.setTimeout(180_000)
  const email = qaEmail('twostep')
  try {
    const id = await createConfirmedUser(email)
    await enableTwoStep(email, id)

    await test.step('password sign-in on a new device opens the code screen and keeps it', async () => {
      await passwordSignIn(page, email)
      await expect(codeScreen(page)).toBeVisible({ timeout: 30_000 })
      // The old bug: the screen flashed, the session was signed out and the login page came back.
      await page.waitForTimeout(4_000)
      await expect(codeScreen(page)).toBeVisible()
      await expect(page.getByRole('textbox', { name: 'Password' })).toHaveCount(0)
      // Mandatory and in place of the app (owner, 2026-12-01): nothing of the account behind it, no way to skip it.
      await expect(signedIn(page)).toHaveCount(0)
      await expect(page.getByRole('button', { name: 'Not now' })).toHaveCount(0)
      await page.reload({ waitUntil: 'domcontentloaded' })
      await expect(codeScreen(page)).toBeVisible({ timeout: 30_000 })
      await expect(signedIn(page)).toHaveCount(0)
    })

    await test.step('the emailed code signs in and the app loads', async () => {
      // Wave 1 re-run: record any alert already on the code screen before a code is typed (#188 P2-4).
      const alert = codeScreen(page).getByRole('alert')
      const before = (await alert.allTextContents()).map((t) => t.trim()).filter(Boolean)
      test.info().annotations.push({ type: 'alert-before-typing', description: before.join(' | ') || 'none' })
      const code = await signInOtp(email)
      // 8a28749b: the code is one input (drawn as six boxes) that submits itself when complete; it was six inputs.
      const box = codeScreen(page).getByRole('group', { name: 'Verification code' }).getByRole('textbox')
      await expect(box).toHaveCount(1)
      await box.click()
      await page.keyboard.type(code)
      const confirm = codeScreen(page).getByRole('button', { name: 'Confirm & get started' })
      if (await confirm.isEnabled({ timeout: 1000 }).catch(() => false)) await confirm.click().catch(() => undefined)
      await expect(codeScreen(page)).toHaveCount(0, { timeout: 20_000 })
      await expect(signedIn(page)).toBeVisible({ timeout: 60_000 })
      await waitSynced(page)
    })

    await test.step('the same device signs in again with no code', async () => {
      // Web keeps the Supabase session in sb-* cookies. Clear only those: the HttpOnly trusted-device cookie must survive.
      await page.context().clearCookies({ name: /^sb-/ })
      await passwordSignIn(page, email)
      await expect(signedIn(page)).toBeVisible({ timeout: 60_000 })
      await page.waitForTimeout(3_000)
      await expect(codeScreen(page)).toHaveCount(0)
    })
  } finally {
    await deleteUser(email).catch(() => undefined)
  }
})
