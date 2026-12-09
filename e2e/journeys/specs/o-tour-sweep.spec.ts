/* eslint-disable @typescript-eslint/no-explicit-any -- test code reads the untyped persisted store */
import type { Page } from '@playwright/test'
import { appendFileSync } from 'node:fs'
import { expect, localState, test } from '../lib/fixtures'
import { SHOTS, frame } from '../lib/tourProbe'

/**
 * Onboarding v5 tour sweep: every stop's first beat plus the start screens in one environment (language, theme, viewport,
 * reduced motion), walked with the bar's Skip so no data is needed. Set QA_LANG=ar, QA_THEME=dark, QA_VP=320x568|1440x900,
 * QA_RM=1. Measured frames go to the shots folder under a tag naming the variant.
 */
const LANG = process.env.QA_LANG === 'ar' ? 'ar' : 'en'
const THEME = process.env.QA_THEME === 'dark' ? 'dark' : 'light'
const VP = process.env.QA_VP ?? '390x844'
const RM = process.env.QA_RM === '1'
const TAG = `sw-${LANG}-${THEME}-${VP}${RM ? '-rm' : ''}__`
const [W, H] = VP.split('x').map(Number)
const t = { go: /^(Let's go|لنبدأ)$/, cont: /^(Continue|متابعة)$/, notNow: /^(Not right now|ليس الآن)$/, noDebts: /^(No debts|لا ديون)$/, dark: /^(Dark|داكن)$/ }
const note = (id: string, msg: string) => appendFileSync(`${SHOTS}/${TAG}findings.log`, `${id}\t${msg}\n`)
const record = async (page: Page): Promise<any> => (await localState(page))?.profile?.financialProfile?.onboarding

test.describe('O3 sweep', () => {
  test.use({ tour: true, viewport: { width: W, height: H }, reducedMotion: RM ? 'reduce' : 'no-preference' })

  test(`O3 sweep ${TAG}`, async ({ page, user }) => {
    void user
    test.setTimeout(540_000)
    page.setDefaultTimeout(10_000)
    const look = async (id: string) => { const f = await frame(page, id, TAG); for (const i of f.issues) note(id, i); return f }
    await expect(page).toHaveURL(/\/start$/, { timeout: 90_000 })
    if (LANG === 'ar') { await page.getByRole('radio', { name: 'عربي' }).click(); await page.waitForTimeout(800) }
    await look('s1-welcome')
    await page.getByRole('button', { name: t.go }).click()
    const name = page.getByRole('textbox').first()
    if (!(await name.inputValue())) await name.fill('Qa Tester')
    if (THEME === 'dark') { await page.getByRole('radio', { name: t.dark }).or(page.getByRole('button', { name: t.dark })).first().click().catch(() => note('s2-prefs', 'dark choice not found')); await page.waitForTimeout(600) }
    await look('s2-prefs')
    await page.getByRole('button', { name: t.cont }).click()
    await look('s3-vision')
    await page.getByRole('button', { name: t.go }).click()
    await look('s4-goal')
    await page.getByRole('button', { name: t.notNow }).click()
    await look('s5-debt')
    await page.getByRole('button', { name: t.noDebts }).click()
    await look('s6-debt-none')
    await page.getByRole('button', { name: t.cont }).click()
    await page.waitForTimeout(2500)
    // Walk the stops with Skip; the first beat of each stop is measured.
    for (let i = 0; i < 9; i++) {
      const stop = (await record(page))?.tour?.stop
      await look(`t${i + 1}-${stop}`)
      if (RM) {
        const anim = await page.evaluate(() => Array.from(document.querySelectorAll('.tour-say,[data-tour-hole],.tour-hole,.tour-bar *')).map((e) => getComputedStyle(e).animationName).filter((n) => n && n !== 'none'))
        if (anim.length) note(`t${i + 1}-${stop}`, `animations running under reduced motion: ${[...new Set(anim)].join(',')}`)
      }
      if (!(await page.locator('.tour-bar').count())) break
      await page.locator('.tour-bar button').first().click()
      await page.waitForTimeout(1800)
      if (!(await page.locator('.tour-bar').count())) { await look(`t${i + 2}-finish`); break }
    }
    await look('t99-end')
  })
})
