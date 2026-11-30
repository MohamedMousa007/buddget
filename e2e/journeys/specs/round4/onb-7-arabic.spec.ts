/* eslint-disable no-empty-pattern -- Playwright fixture functions take an empty first argument */
// Round 5: the onboarding journey in Arabic, switched on step 1 with its own language control (R5 found that a stored
// language or the bdg-lang cookie does not localise onboarding). Selectors are the Arabic copy from
// src/lib/i18n/onboardingCopy.ts (onboardingCopyAr), dictionaries/ar.ts (account sheet) and budgetPage/studioCopy.ts (opener).
import type { Page } from '@playwright/test'
import { blur } from '../../lib/ui'
import { expect, test } from './guard'
import { dayOfMonthToday, expectedDays, serverIncome, serverMethods, serverProfile, startJourney } from './onb-helpers'
import { aiMode, callsOf, draftState, resetAi, stuAi } from './stu-helpers'

const ai = aiMode()
test.use({ onboarding: true, ai: async ({}, provide) => { await provide(stuAi(ai)) } })
test.describe.configure({ timeout: 300_000 })
test.beforeEach(() => resetAi(ai))

const AR = {
  aboutTitle: 'أهلًا، أنا بادجي. ماذا أناديك؟',
  name: 'اسمك',
  egypt: 'مصر',
  cont: 'متابعة',
  back: 'رجوع',
  skip: 'تخطَّ',
  goalsTitle: (n: string) => `تشرفت بمعرفتك يا ${n}. ما الذي أتى بك؟`,
  save: 'أدخر لشيء ما',
  accountsTitle: 'أين يوجد مالك؟',
  cash: 'نقد',
  balance: 'الرصيد اليوم',
  addAccount: 'إضافة الحساب',
  startingPoint: 'نقطة البداية',
  inOne: 'في حساب واحد',
  incomeTitle: 'متى يصلك المال؟',
  amount: 'الصافي الذي تتسلمه شهريًا',
  otherDay: 'يوم آخر',
  budgetTitle: 'هل أبني ميزانيتك الآن؟',
  build: 'ابنِ ميزانيتي',
  opener: 'احكِ لي عن نفسك',
  looksRight: 'صحيح، تابع',
}
const ARABIC = /[؀-ۿ]/
const main = (page: Page) => page.locator('main')
const text = async (page: Page) => ((await main(page).innerText()) ?? '').replace(/\s+/g, ' ')
const heading = (page: Page, name: string) => page.getByRole('heading', { name, exact: true })
const cont = (page: Page) => page.getByRole('button', { name: AR.cont, exact: true })
const stepBar = (page: Page) => page.getByRole('img', { name: /^الخطوة \d+ من \d+$/ })

/** Step 1 in English, then the step's own language control switches the whole journey to Arabic. The layout stays LTR by
 * design (src/lib/i18n/index.tsx: Arabic is language + text alignment only), so `dir` stays `ltr`. */
async function toArabic(page: Page, userId: string) {
  await startJourney(page, userId)
  await page.getByRole('radio', { name: 'العربية' }).click()
  await expect(page.locator('html')).toHaveAttribute('lang', 'ar')
  await expect(page.locator('html')).toHaveAttribute('dir', 'ltr')
  await expect(heading(page, AR.aboutTitle)).toBeVisible()
  await expect(stepBar(page)).toHaveAttribute('aria-label', 'الخطوة 1 من 5')
  await expect(page.getByRole('button', { name: AR.skip, exact: true })).toBeVisible()
}

test.describe('ONB-7 Arabic journey', () => {
  test('A1 the whole journey in Arabic: LTR layout, Arabic copy, an Arabic name, Arabic-digit amounts saved as numbers, reveal maths, then the Studio opener in Arabic', async ({ page, user }) => {
    ai.situation = { incomeType: 'salary' }
    await toArabic(page, user.id)

    // Step 1: Arabic name, Egypt.
    await page.getByRole('textbox', { name: AR.name }).fill('مريم')
    await page.getByRole('button', { name: AR.egypt, exact: true }).click()
    await expect(main(page)).toContainText('العملة EGP')
    await cont(page).click()
    await expect(heading(page, AR.goalsTitle('مريم'))).toBeVisible({ timeout: 30_000 })
    await serverProfile(user.id, (p) => p.name === 'مريم' && p.country === 'EG' && p.base_currency === 'EGP')
    await expect(stepBar(page)).toHaveAttribute('aria-label', 'الخطوة 2 من 5')

    // Step 2: one goal by its Arabic label.
    await page.getByRole('button', { name: AR.save }).click()
    await expect(page.getByRole('button', { name: AR.save })).toHaveAttribute('aria-pressed', 'true')
    await cont(page).click()
    await expect(heading(page, AR.accountsTitle)).toBeVisible({ timeout: 30_000 })

    // Step 3: cash with an Arabic-digit balance (٣٠٠٠), saved as 3000; the reveal reads it back.
    await page.getByRole('button', { name: AR.cash, exact: true }).click()
    const sheet = page.getByRole('dialog').filter({ has: page.getByRole('textbox', { name: AR.balance }) })
    await sheet.getByRole('textbox', { name: AR.balance }).fill('٣٠٠٠')
    await blur(page)
    await sheet.getByRole('button', { name: AR.addAccount, exact: true }).click()
    await expect(sheet).toBeHidden()
    await serverMethods(user.id, (m) => m.some((y) => y.type === 'cash' && Number(y.opening_balance) === 3000))
    await cont(page).click()
    await expect(main(page)).toContainText(AR.startingPoint, { timeout: 30_000 })
    expect(await text(page)).toMatch(new RegExp(`${AR.startingPoint}\\s*3,000\\s*EGP`))
    expect(await text(page)).toContain(AR.inOne)
    await cont(page).click()

    // Step 4: Arabic-digit income (٥٠٠٠), payday five days out so the chip shows a number ("5 أيام").
    await expect(heading(page, AR.incomeTitle)).toBeVisible({ timeout: 30_000 })
    await page.getByRole('textbox', { name: AR.amount }).fill('٥٠٠٠')
    await blur(page)
    const day = await dayOfMonthToday(page, 5)
    await page.getByRole('textbox', { name: AR.otherDay, exact: true }).fill(String(day))
    await cont(page).click()
    await expect(main(page)).toContainText('حتى الراتب', { timeout: 30_000 })
    const reveal = await text(page)
    const days = await expectedDays(page, day)
    const chip = reveal.match(/(\d+)\s*(?:أيام|يومًا|يوم)\s*حتى الراتب/)
    expect(chip, `day chip in: ${reveal.slice(0, 240)}`).not.toBeNull()
    expect(Number(chip![1])).toBe(days)
    const perDay = reveal.match(/([\d,]+)\s*EGP في اليوم/)
    expect(perDay, `per-day figure in: ${reveal.slice(0, 240)}`).not.toBeNull()
    expect(Number(perDay![1].replace(/,/g, ''))).toBe(Math.floor(3000 / days))
    expect(reveal).toMatch(/الرصيد\s*3,000/)
    expect(reveal).toMatch(/الدخل\s*5,000/)
    const inc = await serverIncome(user.id, (r) => r.length === 1)
    expect(Number(inc[0].amount), 'Arabic digits persisted as 5000').toBe(5000)
    expect(inc[0].day_of_month).toBe(day)
    await cont(page).click()

    // Step 5 (web): the summary in Arabic, then the Studio.
    await expect(heading(page, AR.budgetTitle)).toBeVisible({ timeout: 30_000 })
    await expect(stepBar(page)).toHaveAttribute('aria-label', 'الخطوة 5 من 5')
    expect(await text(page)).toMatch(/الدخل\s*(E£\s*)?5,000/)
    await page.getByRole('button', { name: AR.build, exact: true }).click()
    await expect(page).toHaveURL(/\/budget-setup/, { timeout: 30_000 })

    // The Studio opener in Arabic, layout still LTR by design; Arabic text is sent as typed.
    const opener = page.getByRole('textbox', { name: AR.opener })
    await expect(opener).toBeVisible({ timeout: 30_000 })
    await expect(page.locator('html')).toHaveAttribute('dir', 'ltr')
    const said = 'أعمل براتب ثابت ٥٠٠٠ جنيه في الشهر وأعيش وحدي'
    await opener.fill(said)
    await main(page).getByRole('button', { name: AR.cont, exact: true }).click()
    await expect(page.getByRole('heading', { name: /^التقطتُ/ })).toBeVisible({ timeout: 40_000 })
    expect(String(callsOf(ai, 'situation')[0]?.body.text ?? '')).toBe(said)
    await page.getByRole('button', { name: AR.looksRight, exact: true }).click()
    await expect.poll(async () => (await draftState(page))?.opener ?? null).toBe('done')
    await expect.poll(async () => ((await main(page).locator('h2').first().textContent()) ?? '').trim(), { message: 'next Studio card in Arabic' }).toMatch(ARABIC)
  })

  test('A2 in Arabic the Back chevron sits on the left and points left as in English (LTR by design), walks back with values kept, and is absent on step 1', async ({ page, user }) => {
    await toArabic(page, user.id)
    await page.getByRole('textbox', { name: AR.name }).fill('سارة')
    await cont(page).click()
    await expect(heading(page, AR.goalsTitle('سارة'))).toBeVisible({ timeout: 30_000 })
    await page.getByRole('button', { name: AR.save }).click()
    await cont(page).click()
    await expect(heading(page, AR.accountsTitle)).toBeVisible({ timeout: 30_000 })

    const back = page.getByRole('button', { name: AR.back, exact: true })
    const box = await back.boundingBox()
    const width = page.viewportSize()?.width ?? 390
    expect(box, 'Back on screen').not.toBeNull()
    expect(box!.x + box!.width / 2, 'LTR by design: Back is on the left, as in English').toBeLessThan(width / 2)
    // JourneyFrame: <ChevronLeft className="rtl:rotate-180" />. Tailwind v4 emits the `rotate` property (not `transform`), and only
    // under dir=rtl; the document stays dir=ltr, so the chevron is not rotated and points left. If the owner ever asks for RTL, flip this.
    const rotate = await back.locator('svg').first().evaluate((el) => getComputedStyle(el).rotate)
    expect(rotate, 'chevron not rotated (LTR)').toBe('none')

    await back.click()
    await expect(heading(page, AR.goalsTitle('سارة'))).toBeVisible()
    await expect(page.getByRole('button', { name: AR.save })).toHaveAttribute('aria-pressed', 'true')
    await expect(stepBar(page)).toHaveAttribute('aria-label', 'الخطوة 2 من 5')
    await back.click()
    await expect(heading(page, AR.aboutTitle)).toBeVisible()
    await expect(page.getByRole('textbox', { name: AR.name })).toHaveValue('سارة')
    await expect(back).toHaveCount(0)
    await expect(page.locator('html')).toHaveAttribute('dir', 'ltr')
  })
})
