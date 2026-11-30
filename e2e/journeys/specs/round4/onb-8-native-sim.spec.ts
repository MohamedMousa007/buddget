/* eslint-disable @typescript-eslint/no-explicit-any -- test code reads untyped store and PostgREST JSON */
// Round 5: the apps-only Automate step (StepAutomate.tsx) in a simulated iOS / Android shell. A fake WKWebView or
// androidBridge makes Capacitor.isNativePlatform() true and answers the SMS and push plugins (onb-helpers asNative).
// Web layer only: every test is tagged @native-sim and annotated "Native verification required"; the OS dialogs, the real
// plugins and the Shortcut are never exercised. The walk to step 5 uses "later" and "no regular income", because on native
// AmountField is a button that opens the number pad, not a textbox.
import type { Page } from '@playwright/test'
import { localWait } from '../../lib/fixtures'
import { expect, test } from './guard'
import {
  asNative, cont, expectStep, knownBug, nameBox, nativeCalls, note, serverProfile, startJourney, stepBar, watchEvents, type NativeOpts, type NativePlatform,
} from './onb-helpers'

test.use({ onboarding: true })
test.describe.configure({ timeout: 240_000 })
test.beforeEach(() => note('Native verification required', 'web layer only: fake Capacitor bridge, no OS permission dialog, no real plugin'))

const automateHeading = (page: Page) => page.getByRole('heading', { name: 'Let your messages do the typing' })
/** The innermost block holding both the card title and the button: the Card (DOM order puts it last). */
const card = (page: Page, title: string, button: string) =>
  page.locator('div').filter({ has: page.getByText(title, { exact: true }) }).filter({ has: page.getByRole('button', { name: button, exact: true }) }).last()
/** The SMS Card: the one block holding the example (aria-label "Bank text capture") without the push card (its buttons come and go). */
const smsCard = (page: Page) => page.locator('div').filter({ has: page.locator('[aria-label="Bank text capture"]') }).filter({ hasNot: page.getByText('Payday and bill reminders', { exact: true }) }).last()
const pushCard = (page: Page) => card(page, 'Payday and bill reminders', 'Allow reminders')
const record = async (userId: string, ok: (r: any) => boolean = () => true) =>
  (await serverProfile(userId, (p) => !!p.financial_profile?.onboarding && ok(p.financial_profile.onboarding))).financial_profile.onboarding

/** Signs in on the web (fixture), reopens /start as the app, and walks to the Automate step (step 5 of 6). */
async function toAutomate(page: Page, user: { id: string; email: string }, platform: NativePlatform, o: NativeOpts = {}) {
  await startJourney(page, user.id)
  await asNative(page, platform, user.email, o)
  await expectStep(page, 'about')
  await expect(stepBar(page)).toHaveAttribute('aria-label', 'Step 1 of 6')
  await nameBox(page).fill('Native')
  await cont(page).click()
  await expectStep(page, 'goals')
  await expect(stepBar(page)).toHaveAttribute('aria-label', 'Step 2 of 6')
  await cont(page).click()
  await expectStep(page, 'accounts')
  await page.getByRole('button', { name: "I'll add balances later" }).click()
  await expectStep(page, 'income')
  await page.getByRole('button', { name: "I don't have regular income" }).click()
  await expect(automateHeading(page)).toBeVisible({ timeout: 30_000 })
  await expect(stepBar(page)).toHaveAttribute('aria-label', 'Step 5 of 6')
}

test.describe('ONB-8 Automate in the simulated apps', () => {
  for (const platform of ['ios', 'android'] as const) {
    test(`N1-${platform} the app journey has six steps: Automate is 5 of 6 with both cards, the budget step is 6 of 6 @native-sim`, async ({ page, user }) => {
      await toAutomate(page, user, platform)
      await expect(smsCard(page).getByRole('button', { name: 'Turn on', exact: true })).toBeVisible()
      await expect(smsCard(page).getByRole('button', { name: 'Not now', exact: true })).toBeVisible()
      await expect(pushCard(page)).toBeVisible()
      await expect(pushCard(page).getByRole('button', { name: 'Not now', exact: true })).toBeVisible()
      await expect(page.getByRole('button', { name: 'Back', exact: true })).toBeVisible()
      await page.getByRole('button', { name: 'Continue', exact: true }).click()
      await expectStep(page, 'budget')
      await expect(stepBar(page)).toHaveAttribute('aria-label', 'Step 6 of 6')
      await record(user.id, (r) => r.step === 5)
    })
  }

  test('N2 Android "Turn on" with the SMS permission granted arms capture and shows Done @native-sim', async ({ page, user }) => {
    const events = watchEvents(page)
    await toAutomate(page, user, 'android', { sms: { permission: true } })
    await smsCard(page).getByRole('button', { name: 'Turn on', exact: true }).click()
    await page.getByRole('button', { name: 'Turn on SMS tracking' }).click()
    await expect(smsCard(page)).toContainText('Done', { timeout: 30_000 })
    const calls = await nativeCalls(page)
    expect(calls.some((c) => /SmsCapacitorPlugin\.(checkPermission|requestPermission)/.test(c)), calls.join(', ')).toBe(true)
    // ONB-07 pinned to today's behaviour. On the web host apiUrl('') is relative, so saveSmsToken refuses the base URL before
    // the plugin and only sets a native error; issueIngestToken still returns true, so the gate flips and Done shows with no
    // token stored (smsTracker.ts issueIngestToken / saveSmsToken, useSmsTracking.ts toggle). Unit pin:
    // src/lib/native/smsTracker.onb07.qa.test.ts. When ONB-07 is fixed: no Done, no setEnabled here (a real app has
    // NEXT_PUBLIC_API_BASE_URL, so there saveToken lands: Native verification required).
    knownBug('ONB-07', 'Done and the native gate flip although saveSmsToken refused to store the ingest token (issueIngestToken ignores the refusal)')
    expect(calls, `today: no token stored on the web host; calls: ${calls.join(', ')}`).not.toContain('SmsCapacitorPlugin.saveToken')
    expect(calls, `today: the native gate flipped anyway; calls: ${calls.join(', ')}`).toContain('SmsCapacitorPlugin.setEnabled')
    await localWait(page, (s) => s.settings?.smsTrackingEnabled === true)
    await expect.poll(() => events.find((e) => e.type === 'onboarding_permission' && e.meta?.kind === 'sms')?.meta?.granted ?? null, { timeout: 15_000 }).toBe(true)
    await expect(automateHeading(page), 'turning SMS on keeps the person on the step for the push card').toBeVisible()
  })

  test('N3 Android "Turn on" with the SMS permission denied stays off: no Done, Turn on offered again @native-sim', async ({ page, user }) => {
    const events = watchEvents(page)
    await toAutomate(page, user, 'android', { sms: { permission: false } })
    await smsCard(page).getByRole('button', { name: 'Turn on', exact: true }).click()
    await page.getByRole('button', { name: 'Turn on SMS tracking' }).click()
    await expect(smsCard(page).getByRole('button', { name: 'Turn on', exact: true })).toBeEnabled({ timeout: 30_000 })
    await expect(smsCard(page)).not.toContainText('Done')
    expect(await nativeCalls(page), 'no token is stored after a denial').not.toContain('SmsCapacitorPlugin.saveToken')
    const s = await localWait(page, (st) => st.settings)
    expect(s.smsTrackingEnabled ?? false).toBe(false)
    await expect.poll(() => events.find((e) => e.type === 'onboarding_permission' && e.meta?.kind === 'sms')?.meta?.granted ?? null, { timeout: 15_000 }).toBe(false)
  })

  for (const platform of ['ios', 'android'] as const) {
    // ONB-04 pinned to today's behaviour: when it is fixed, the push card stays (or push is recorded); flip these assertions then.
    test(`N4-${platform} ONB-04: the SMS card's "Not now" leaves the whole step, so the push question is never answered (known bug) @native-sim`, async ({ page, user }) => {
      await toAutomate(page, user, platform)
      const before = (await nativeCalls(page)).length
      await smsCard(page).getByRole('button', { name: 'Not now', exact: true }).click()
      knownBug('ONB-04', 'the SMS card\'s Not now is chrome.next (StepAutomate.tsx:101): it leaves the step, the push card is never answered and the 30-day push suppression is not stored')
      await expectStep(page, 'budget')
      await expect(stepBar(page)).toHaveAttribute('aria-label', 'Step 6 of 6')
      const r = await record(user.id, (x) => x.step === 5)
      expect(r.push ?? null, 'today: push left unset').toBeNull()
      expect(r.pushLaterAt ?? null).toBeNull()
      const calls = await nativeCalls(page)
      // NativeBootstrap's async status read (checkPermissions) can land after the click; it asks nothing.
      expect(calls.slice(before).filter((c) => c.startsWith('PushNotifications.') && c !== 'PushNotifications.checkPermissions'), 'nothing asked of push after Not now (status reads aside)').toEqual([])
      expect(calls.filter((c) => /^PushNotifications\.(requestPermissions|register)$/.test(c)), 'push never asked or registered in the whole run').toEqual([])
    })
  }

  test('N5 iOS push "Allow reminders" with the OS permission granted records push allowed and shows Done @native-sim', async ({ page, user }) => {
    const events = watchEvents(page)
    await toAutomate(page, user, 'ios', { push: 'granted' })
    await pushCard(page).getByRole('button', { name: 'Allow reminders', exact: true }).click()
    const r = await record(user.id, (x) => x.push === 'allowed')
    expect(r.pushLaterAt ?? null).toBeNull()
    await expect(page.getByText('Done', { exact: true }).last()).toBeVisible()
    await expect(page.getByRole('button', { name: 'Allow reminders', exact: true })).toHaveCount(0)
    expect(await nativeCalls(page)).toEqual(expect.arrayContaining(['PushNotifications.requestPermissions', 'PushNotifications.register']))
    await expect.poll(() => events.find((e) => e.type === 'onboarding_permission' && e.meta?.kind === 'push')?.meta?.granted ?? null, { timeout: 15_000 }).toBe(true)
  })

  test('N6 Android push "Not now" records push later with a time, and asks nothing of the OS @native-sim', async ({ page, user }) => {
    await toAutomate(page, user, 'android')
    const before = (await nativeCalls(page)).length
    await pushCard(page).getByRole('button', { name: 'Not now', exact: true }).click()
    const r = await record(user.id, (x) => x.push === 'later')
    expect(Date.parse(r.pushLaterAt), 'pushLaterAt is a time').toBeGreaterThan(Date.now() - 10 * 60_000)
    // laterPush makes no native call. NativeBootstrap's async status read (checkPermissions) can land after the click; it asks nothing.
    const calls = await nativeCalls(page)
    expect(calls.slice(before).filter((c) => c.startsWith('PushNotifications.') && c !== 'PushNotifications.checkPermissions'), 'nothing asked of push after Not now (status reads aside)').toEqual([])
    expect(calls.filter((c) => /^PushNotifications\.(requestPermissions|register)$/.test(c)), 'push never asked or registered in the whole run').toEqual([])
    await expect(automateHeading(page), 'the push card\'s Not now stays on the step').toBeVisible()
  })

  test('N7 iOS push with the OS permission denied records push later and re-enables the button @native-sim', async ({ page, user }) => {
    const events = watchEvents(page)
    await toAutomate(page, user, 'ios', { push: 'denied' })
    await pushCard(page).getByRole('button', { name: 'Allow reminders', exact: true }).click()
    await record(user.id, (x) => x.push === 'later' && !!x.pushLaterAt)
    await expect(pushCard(page).getByRole('button', { name: 'Allow reminders', exact: true })).toBeEnabled({ timeout: 15_000 })
    expect(await nativeCalls(page), 'a denial never registers').not.toContain('PushNotifications.register')
    await expect.poll(() => events.find((e) => e.type === 'onboarding_permission' && e.meta?.kind === 'push')?.meta?.granted ?? null, { timeout: 15_000 }).toBe(false)
  })

  test('N8 Android push plugin that rejects: recorded as later, the button is not left busy (UI-06 path not reachable) @native-sim', async ({ page, user }) => {
    await toAutomate(page, user, 'android', { push: 'reject' })
    await pushCard(page).getByRole('button', { name: 'Allow reminders', exact: true }).click()
    await record(user.id, (x) => x.push === 'later')
    await expect(pushCard(page).getByRole('button', { name: 'Allow reminders', exact: true }), 'not stuck busy').toBeEnabled({ timeout: 15_000 })
    note('UI-06', 'registerPushNotifications catches a plugin rejection and returns false (pushNotifications.ts:124-130), so this path recovers. The stuck-busy path needs getSession() itself to reject (StepAutomate.tsx:49-58), which the browser cannot force: Native verification required')
  })

  test('N9 iOS armed but no bank SMS seen yet shows "Not confirmed yet", not Done and not Turn on @native-sim', async ({ page, user }) => {
    await toAutomate(page, user, 'ios', { sms: { enabled: true, setupCompleted: true } })
    await expect(smsCard(page)).toContainText('Not confirmed yet', { timeout: 30_000 })
    await expect(smsCard(page)).not.toContainText('Done')
    await expect(smsCard(page).getByRole('button', { name: 'Turn on', exact: true })).toHaveCount(0)
    note('finding', 'the "Not confirmed yet" state offers no action to reopen the guide (StepAutomate.tsx:96-97, discovery onboarding 5f)')
  })

  test('N10 a record saved in the app at Automate resumes on the web at the budget step (5 of 5) @native-sim', async ({ page, context, user }) => {
    await toAutomate(page, user, 'android')
    await record(user.id, (x) => x.step === 4)
    // A second tab without the fake bridge is the web app on the same account (cookie session).
    const web = await context.newPage()
    await web.goto('/start', { waitUntil: 'domcontentloaded' })
    expect(await web.evaluate(() => (window as any).Capacitor?.isNativePlatform?.() ?? false)).toBe(false)
    await expectStep(web, 'budget')
    await expect(stepBar(web)).toHaveAttribute('aria-label', 'Step 5 of 5')
    await expect(web.getByRole('heading', { name: 'Let your messages do the typing' })).toHaveCount(0)
  })
})
