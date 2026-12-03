/* eslint-disable @typescript-eslint/no-explicit-any -- test code reads the untyped persisted store */
import type { Page } from '@playwright/test'
import { appendFileSync, mkdirSync } from 'node:fs'
import { expect, localState, test } from '../lib/fixtures'

/** Onboarding v5 tour pause, resume, back and skip with a sheet open. Each check is soft: the outcome is logged to evidence/pause.log so one defect does not hide the next. */
const LOG = 'e2e/journeys/evidence/pause.log'
const out = (id: string, ok: boolean, msg: string) => { mkdirSync('e2e/journeys/evidence', { recursive: true }); appendFileSync(LOG, `${ok ? 'PASS' : 'FAIL'}\t${id}\t${msg}\n`); expect.soft(ok, `${id}: ${msg}`).toBe(true) }
const record = async (page: Page): Promise<any> => (await localState(page))?.profile?.financialProfile?.onboarding
const bar = (p: Page) => p.locator('.tour-bar')
const say = async (p: Page) => (await p.locator('.tour-say').first().innerText().catch(() => '')).replace(/\s+/g, ' ')
const xbtn = (p: Page) => p.locator('.tour-bar').getByRole('button', { name: 'Pause the tour' })
const btn = (p: Page, name: string | RegExp) => p.getByRole('button', { name }).first()

test.describe('O4 pause, resume, back, skip with a sheet open', () => {
  test.use({ tour: true })

  test('O4 pause matrix', async ({ page, user }) => {
    void user
    await expect(page).toHaveURL(/\/start$/, { timeout: 90_000 })
    page.setDefaultTimeout(10_000)
    test.setTimeout(420_000)
    await btn(page, "Let's go").click()
    const name = page.getByRole('textbox', { name: 'Your name' })
    if (!(await name.inputValue())) await name.fill('Qa Tester')
    await btn(page, 'Continue').click()
    await btn(page, "Let's go").click()
    await btn(page, 'Not right now').click()
    await page.waitForTimeout(800)
    await btn(page, 'No debts').click()
    await page.waitForTimeout(1200)
    await btn(page, 'Continue').click()
    await page.waitForTimeout(2500)
    for (let i = 0; i < 6 && !(await bar(page).innerText()).includes('Income'); i++) { await btn(page, 'Skip').click(); await page.waitForTimeout(1500) }
    await page.getByRole('link', { name: /^Income/ }).or(page.getByRole('menuitem', { name: /^Income/ })).first().click()
    await page.waitForTimeout(2500)
    await btn(page, 'Add my salary').click()
    await page.waitForTimeout(1500)
    await btn(page, /^Salary/).click()
    await page.waitForTimeout(1500)
    const sheetOpen = () => page.getByText('Add income source', { exact: true }).first().isVisible().catch(() => false)
    out('P0 salary sheet open', await sheetOpen(), 'precondition')
    const beatBefore = await say(page)

    // P1: with a real sheet open the bar must stay usable (X pauses, Skip skips)
    const inert = (label: string) => page.evaluate((l) => { const b = Array.from(document.querySelectorAll('.tour-bar button')).find((x) => (x.getAttribute('aria-label') || x.textContent || '').trim().startsWith(l)); return !!b?.closest('[inert]') || (b as any)?.inert === true }, label)
    out('P1a X is usable while a sheet is open', !(await inert('Pause the tour')), 'tour bar X is inert behind the open sheet')
    out('P1b Skip is usable while a sheet is open', !(await inert('Skip')), 'tour bar Skip is inert behind the open sheet')
    // close the sheet so the rest of the matrix can run
    await page.getByRole('dialog').last().getByRole('button', { name: 'Close' }).click().catch(() => page.keyboard.press('Escape'))
    await page.waitForTimeout(1200)
    await xbtn(page).click()
    await page.waitForTimeout(800)
    const confirm = await say(page)
    out('P1 X shows the pause confirm', /Pause the tour/i.test(confirm), confirm.slice(0, 80))
    await btn(page, 'Keep going').click()
    await page.waitForTimeout(800)
    out('P1 Keep going keeps the beat', !!(await say(page)), `beat after Keep going: "${(await say(page)).slice(0, 60)}" (was "${beatBefore.slice(0, 60)}")`)

    await xbtn(page).click()
    await page.waitForTimeout(600)
    // P3: Pause lands on Flow with progress; record keeps stop and paused
    await page.locator('.tour-say').getByRole('button', { name: 'Pause', exact: true }).click()
    await page.waitForTimeout(2500)
    let rec = await record(page)
    out('P3 Pause lands on Flow', /\/flow/.test(page.url()), page.url().replace(/^.*buddget.app/, ''))
    out('P3 record paused at income', rec?.tour?.paused === true && rec?.tour?.stop === 'income', JSON.stringify(rec?.tour))

    // P4: Resume the tour returns to the same beat (the sheet cannot reopen, so the beat before the sheet is accepted)
    await page.getByRole('button', { name: 'Resume later' }).click().catch(() => {})
    await page.waitForTimeout(800)
    await page.getByRole('button', { name: /Resume/ }).first().click().catch(() => {})
    await page.waitForTimeout(2500)
    const resumed = await say(page)
    out('P4 Resume goes back to Income', (await bar(page).innerText().catch(() => '')).includes('Income'), (await bar(page).innerText().catch(() => '')).replace(/\s+/g, ' '))
    out('P4 Resume returns to the paused beat (salary sheet beat)', resumed === beatBefore, `paused on "${beatBefore.slice(0, 50)}", resumed on "${resumed.slice(0, 50)}"`)

    // P5: Skip with a sheet open closes the sheet and moves on
    await btn(page, 'Add my salary').click().catch(() => {})
    await page.waitForTimeout(1200)
    await btn(page, /^Salary/).click().catch(() => {})
    await page.waitForTimeout(1200)
    await page.getByRole('dialog').last().getByRole('button', { name: 'Close' }).click().catch(() => {})
    await page.waitForTimeout(800)
    await btn(page, 'Skip').click()
    await page.waitForTimeout(2000)
    out('P5 Skip moves to Subscriptions', (await bar(page).innerText().catch(() => '')).includes('Subscriptions'), (await bar(page).innerText().catch(() => '')).replace(/\s+/g, ' '))

    // P6: the Later row (a skipped stop) on the Finish setup card resumes the tour at that stop
    await xbtn(page).click()
    await page.waitForTimeout(600)
    await page.locator('.tour-say').getByRole('button', { name: 'Pause', exact: true }).click()
    await page.waitForTimeout(2500)
    const later = page.getByRole('button', { name: /Income.*Later|Later.*Income/ }).or(page.getByText('Income', { exact: true }).first())
    await later.first().click().catch(() => {})
    await page.waitForTimeout(2500)
    out('P6 Later row resumes the tour at Income', (await bar(page).innerText().catch(() => '')).includes('Income'), `bar: ${(await bar(page).innerText().catch(() => 'none')).replace(/\s+/g, ' ')}, url ${page.url().replace(/^.*buddget.app/, '')}`)
    // reopen the tour for P2
    await page.goto('/flow'); await page.waitForTimeout(2500)
    await page.getByRole('button', { name: /Resume/ }).first().click().catch(() => {})
    await page.waitForTimeout(2500)
    // P2: Android back (history back) while the confirm is open should dismiss it, not navigate
    await xbtn(page).click()
    await page.waitForTimeout(600)
    const urlBefore = page.url()
    await page.goBack().catch(() => {})
    await page.waitForTimeout(1200)
    const stillConfirm = /Pause the tour/i.test(await say(page))
    out('P2 Back with the confirm open dismisses it', !stillConfirm, `confirm still shown: ${stillConfirm}, url ${urlBefore.replace(/^.*buddget.app/, '')} -> ${page.url().replace(/^.*buddget.app/, '')}`)
    if (!/Pause the tour/i.test(await say(page))) await xbtn(page).click().catch(() => {})
    await page.waitForTimeout(600)

  })
})