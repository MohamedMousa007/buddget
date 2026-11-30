/* eslint-disable @typescript-eslint/no-explicit-any -- test code reads untyped store and PostgREST JSON */
// Skip, Back, hardware back, reload resume, resume from Flow's card, cross-device resume, eligibility.
import { localState, localWait, waitSynced } from '../../lib/fixtures'
import { expect, test } from './guard'
import { backBtn, cont, expectStep, nameBox, patchProfile, serverProfile, setGoals, skipBtn, startJourney, stepBar, toStep, watchEvents } from './onb-helpers'

test.describe('ONB-6 resume and navigation', () => {
  test.use({ onboarding: true })

  test('R1 Skip on step 1 leaves to Flow, records skippedAt, offers "Continue setup", and resumes step 1', async ({ page, user }) => {
    const events = watchEvents(page)
    await toStep(page, user.id, 'about')
    await skipBtn(page).click()
    await expect(page).toHaveURL(/\/flow/, { timeout: 30_000 })
    const p = await serverProfile(user.id, (x) => !!x.financial_profile?.onboarding?.skippedAt)
    expect(p.financial_profile.onboarding.doneAt ?? null).toBeNull()
    await expect.poll(() => events.some((e) => e.type === 'onboarding_skipped' && e.meta?.step === 0), { timeout: 15_000 }).toBe(true)
    await expect(page.getByText('Pick up where you left off')).toBeVisible({ timeout: 30_000 })
    await page.getByRole('button', { name: 'Continue setup' }).click()
    await expect(page).toHaveURL(/\/start$/)
    await expect(stepBar(page)).toHaveAttribute('aria-label', 'Step 1 of 5')
    await serverProfile(user.id, (x) => !x.financial_profile?.onboarding?.skippedAt)
  })

  test('R2 Skip at the income step keeps progress: Continue setup resumes at step 4 with earlier answers saved', async ({ page, user }) => {
    await toStep(page, user.id, 'income', { name: 'Resume', goals: ['save'], accounts: [{ kind: 'cash', balance: 500 }] })
    await skipBtn(page).click()
    await expect(page).toHaveURL(/\/flow/, { timeout: 30_000 })
    await page.getByRole('button', { name: 'Continue setup' }).click({ timeout: 30_000 })
    await expect(page).toHaveURL(/\/start$/)
    await expectStep(page, 'income')
    await expect(stepBar(page)).toHaveAttribute('aria-label', 'Step 4 of 5')
    const p = await serverProfile(user.id)
    expect(p.name).toBe('Resume')
    expect(p.financial_profile.onboarding.goals).toEqual(['save'])
  })

  test('R3 Skip on the last step leaves the journey unfinished (no doneAt)', async ({ page, user }) => {
    await toStep(page, user.id, 'budget')
    await expect(stepBar(page)).toHaveAttribute('aria-label', 'Step 5 of 5')
    await skipBtn(page).click()
    await expect(page).toHaveURL(/\/flow/, { timeout: 30_000 })
    const p = await serverProfile(user.id, (x) => !!x.financial_profile?.onboarding?.skippedAt)
    expect(p.financial_profile.onboarding.doneAt ?? null).toBeNull()
  })

  test('R4 on-screen Back walks 3 > 2 > 1, is absent on step 1, and keeps what was typed', async ({ page, user }) => {
    await toStep(page, user.id, 'accounts', { name: 'Walker', goals: ['runout', 'debt'] })
    await expect(stepBar(page)).toHaveAttribute('aria-label', 'Step 3 of 5')
    await backBtn(page).click()
    await expectStep(page, 'goals')
    await expect(stepBar(page)).toHaveAttribute('aria-label', 'Step 2 of 5')
    await backBtn(page).click()
    await expectStep(page, 'about')
    await expect(backBtn(page)).toHaveCount(0)
    await expect(nameBox(page)).toHaveValue('Walker')
    await cont(page).click()
    await expectStep(page, 'goals')
    await setGoals(page, ['runout', 'debt'])
    await expect.poll(async () => (await localState(page)).profile.financialProfile.onboarding.step).toBe(1)
  })

  test('R5 reload resumes the same step with saved goals and the name', async ({ page, user }) => {
    await toStep(page, user.id, 'goals', { name: 'Reload' })
    await setGoals(page, ['save', 'budget'])
    await cont(page).click()
    await expectStep(page, 'accounts')
    await serverProfile(user.id, (x) => x.financial_profile?.onboarding?.step === 2)
    await page.reload({ waitUntil: 'domcontentloaded' })
    await waitSynced(page)
    await expect(page).toHaveURL(/\/start$/, { timeout: 60_000 })
    await expectStep(page, 'accounts')
    await backBtn(page).click()
    await expectStep(page, 'goals')
    await expect(page.getByRole('button', { name: 'Save for something' })).toHaveAttribute('aria-pressed', 'true')
    await expect(page.getByRole('button', { name: 'Build a budget that fits my life' })).toHaveAttribute('aria-pressed', 'true')
    await localWait(page, (s) => s.profile?.name === 'Reload' && s)
  })

  test('R6 the browser back gesture on step 1 abandons the journey like Skip', async ({ page, user }) => {
    // Android hardware back is registered through the back guard; on the web this relies on the same history hook (needs-runtime).
    // Back must stay in-app: give /start an in-app history entry before it (/flow bounces a not-yet-onboarded user to /start).
    await startJourney(page, user.id)
    await page.goto('/flow', { waitUntil: 'domcontentloaded' })
    await page.goto('/start', { waitUntil: 'domcontentloaded' })
    await expectStep(page, 'about')
    await page.goBack().catch(() => undefined)
    const p = await serverProfile(user.id, (x) => !!x.financial_profile?.onboarding?.skippedAt)
    expect(p.financial_profile.onboarding.skippedAt).toBeTruthy()
    await expect(page).toHaveURL(/\/flow/, { timeout: 30_000 })
  })

  test('R7 a native-saved record at the apps-only Automate step resumes on the web at the budget step', async ({ page, user }) => {
    await toStep(page, user.id, 'about')
    const cur = await serverProfile(user.id)
    const onboarding = { ...cur.financial_profile.onboarding, step: 4, goals: ['see'], push: 'later', pushLaterAt: new Date().toISOString() }
    await patchProfile(user.id, { financial_profile: { ...cur.financial_profile, onboarding }, updated_at: new Date(Date.now() + 5000).toISOString() })
    await page.reload({ waitUntil: 'domcontentloaded' })
    await waitSynced(page)
    await expect(page).toHaveURL(/\/start$/, { timeout: 60_000 })
    await expectStep(page, 'budget')
    await expect(stepBar(page)).toHaveAttribute('aria-label', 'Step 5 of 5')
  })
})

test.describe('ONB-6 eligibility', () => {
  test.describe('flag off', () => {
    test.use({ onboarding: false })
    test('E2 with onboarding_v1 off a new account is never sent to /start', async ({ page, user }) => {
      void user
      await expect(page.getByRole('button', { name: /^Profile menu/ })).toBeVisible({ timeout: 60_000 })
      await waitSynced(page)
      await expect(page).not.toHaveURL(/\/start/)
      await page.goto('/start', { waitUntil: 'domcontentloaded' })
      await expect(page).toHaveURL(/\/flow/, { timeout: 30_000 })
    })
  })
})
