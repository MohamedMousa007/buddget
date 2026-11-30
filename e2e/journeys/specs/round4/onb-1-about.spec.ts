/* eslint-disable @typescript-eslint/no-explicit-any -- test code reads untyped store and PostgREST JSON */
// Onboarding step 1 (about you): name rules, country, Other + currency, language. Discovery section 1 and 3.3.
import { rows } from '../../lib/admin'
import { localState, localWait } from '../../lib/fixtures'
import { serverRows } from '../../lib/server'
import { expect, test } from './guard'
import { backBtn, cont, expectStep, fillAbout, knownBug, nameBox, serverProfile, skipBtn, stepBar, startJourney } from './onb-helpers'

test.use({ onboarding: true })

test.describe('ONB-1 about you', () => {
  test('B1 fresh account is sent to /start, step 1 of 5, no Back, empty name, Continue disabled', async ({ page, user }) => {
    await startJourney(page, user.id)
    await expect(stepBar(page)).toHaveAttribute('aria-label', 'Step 1 of 5')
    await expect(backBtn(page)).toHaveCount(0)
    await expect(skipBtn(page)).toBeVisible()
    await expect(nameBox(page)).toHaveValue('')
    await expect(cont(page)).toBeDisabled()
    const rec = (await localState(page)).profile.financialProfile.onboarding
    expect(rec).toMatchObject({ v: 1, step: 0 })
    expect(rec.doneAt ?? null).toBeNull()
  })

  test('B2 blank and spaces-only names keep Continue disabled, a real name enables it', async ({ page, user }) => {
    await startJourney(page, user.id)
    await nameBox(page).fill('   ')
    await expect(cont(page)).toBeDisabled()
    await nameBox(page).fill('')
    await expect(cont(page)).toBeDisabled()
    await nameBox(page).fill('Sara')
    await expect(cont(page)).toBeEnabled()
  })

  test("B3 'user' and 'local' typed by hand are accepted; the prefill blanks them when stored", async ({ page, user }) => {
    await startJourney(page, user.id)
    await nameBox(page).fill('user')
    await cont(page).click()
    await expectStep(page, 'goals')
    await localWait(page, (s) => s.profile?.name === 'user' && s)
    // Back to step 1: the stored 'user' is a default name, so the field starts empty again.
    await backBtn(page).click()
    await expectStep(page, 'about')
    await expect(nameBox(page)).toHaveValue('')
    await nameBox(page).fill('local')
    await cont(page).click()
    await expectStep(page, 'goals')
    await localWait(page, (s) => s.profile?.name === 'local' && s)
    await serverProfile(user.id, (p) => p.name === 'local')
  })

  test('B4 40 characters are accepted, a 41st is cut at the input', async ({ page, user }) => {
    await startJourney(page, user.id)
    const forty = 'A'.repeat(40)
    await nameBox(page).fill(forty)
    await expect(nameBox(page)).toHaveValue(forty)
    await nameBox(page).fill('B'.repeat(41))
    await expect(nameBox(page)).toHaveValue('B'.repeat(40))
    await cont(page).click()
    await expectStep(page, 'goals')
    const p = await serverProfile(user.id, (x) => x.name === 'B'.repeat(40))
    expect(p.name).toHaveLength(40)
  })

  test('B5 Arabic name, then an emoji name with surrounding spaces (trimmed), persist exactly', async ({ page, user }) => {
    await startJourney(page, user.id)
    await nameBox(page).fill('مريم')
    await cont(page).click()
    await expectStep(page, 'goals')
    await serverProfile(user.id, (p) => p.name === 'مريم')
    await backBtn(page).click()
    await expectStep(page, 'about')
    await nameBox(page).fill('  Sara 😀  ')
    await cont(page).click()
    await expectStep(page, 'goals')
    const p = await serverProfile(user.id, (x) => x.name === 'Sara 😀')
    expect(p.name).toBe('Sara 😀')
    // The name feeds the next screen's title.
    await expect(page.getByRole('heading', { name: /Nice to meet you, Sara 😀/ })).toBeVisible()
  })

  test('B6 each country chip writes its country and currency (EG, AE, SA)', async ({ page, user }) => {
    await startJourney(page, user.id)
    for (const [country, label, cur] of [['AE', 'UAE', 'AED'], ['SA', 'Saudi Arabia', 'SAR'], ['EG', 'Egypt', 'EGP']] as const) {
      await fillAbout(page, { name: 'Qa', country })
      await expect(page.locator('main')).toContainText(`Currency ${cur}`)
      await cont(page).click()
      await expectStep(page, 'goals')
      const p = await serverProfile(user.id, (x) => x.country === country && x.base_currency === cur)
      expect(p, label).toMatchObject({ country, base_currency: cur })
      await backBtn(page).click()
      await expectStep(page, 'about')
    }
  })

  test('B7 Other with each of USD, EUR, GBP, EGP, AED, SAR sets that base currency', async ({ page, user }) => {
    await startJourney(page, user.id)
    for (const cur of ['USD', 'EUR', 'GBP', 'EGP', 'AED', 'SAR']) {
      await fillAbout(page, { name: 'Qa', country: 'OTHER', other: cur })
      await expect(page.locator('main')).toContainText(`Currency ${cur}`)
      await cont(page).click()
      await expectStep(page, 'goals')
      await localWait(page, (s) => s.settings?.baseCurrency === cur)
      await serverProfile(user.id, (p) => p.base_currency === cur)
      await backBtn(page).click()
      await expectStep(page, 'about')
    }
  })

  // ONB-02 pinned to today's behaviour (R2, R2b): when it is fixed the last assertion turns red; flip it to `.not.toBe('AE')` then.
  test('B8 ONB-02: Other + EGP leaves the country chosen earlier in place (known bug)', async ({ page, user }) => {
    await startJourney(page, user.id)
    await fillAbout(page, { name: 'Qa', country: 'AE' })
    await cont(page).click()
    await expectStep(page, 'goals')
    await serverProfile(user.id, (p) => p.country === 'AE')
    await backBtn(page).click()
    await expectStep(page, 'about')
    await fillAbout(page, { country: 'OTHER', other: 'EGP' })
    await cont(page).click()
    await expectStep(page, 'goals')
    const p = await serverProfile(user.id, (x) => x.base_currency === 'EGP')
    knownBug('ONB-02', 'Other never clears or sets profile.country (StepAbout.tsx:39), so a stale AE stays while the currency becomes EGP')
    expect(p.country, 'today: the earlier AE choice stays').toBe('AE')
  })

  test('B9 language toggle applies at once, persists to user_settings', async ({ page, user }) => {
    await startJourney(page, user.id)
    await page.getByRole('radio', { name: 'العربية' }).click()
    await expect(page.locator('html')).toHaveAttribute('lang', 'ar')
    await localWait(page, (s) => s.settings?.language === 'ar')
    await serverRows('user_settings', user.id, 'select=language', (r) => r[0]?.language === 'ar')
    // Switch back through the Arabic UI's own control (radios keep their labels).
    await page.getByRole('radio', { name: 'English' }).click()
    await expect(page.locator('html')).toHaveAttribute('lang', 'en')
    await serverRows('user_settings', user.id, 'select=language', (r) => r[0]?.language === 'en')
    const left = await rows('user_settings', user.id, 'select=language')
    expect(left[0].language).toBe('en')
  })
})
