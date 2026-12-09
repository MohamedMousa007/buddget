/* eslint-disable @typescript-eslint/no-explicit-any -- test code */
import type { Page } from '@playwright/test'
import { appendFileSync } from 'node:fs'
import { expect, test } from '../lib/fixtures'
import { SHOTS, frame } from '../lib/tourProbe'
import { blur } from '../lib/ui'

/** More tour states for the mockup comparison: country picker, explore on my own, budget builder, bridge later, Pro card flipped. Soft steps. */
const note = (id: string, msg: string) => appendFileSync(`${SHOTS}/findings.log`, `${id}\t${msg}\n`)
const bar = (p: Page) => p.locator('.tour-bar')
const btn = (p: Page, name: string | RegExp) => p.getByRole('button', { name }).first()
async function step(page: Page, id: string, fn: () => Promise<void>) {
  try { await fn() } catch (e: any) { note(id, `STEP FAILED: ${String(e.message).split('\n')[0].slice(0, 200)}`); await page.screenshot({ path: `${SHOTS}/${id}-FAILED.png` }).catch(() => {}) }
}
const look = async (page: Page, id: string) => { const f = await frame(page, id); for (const i of f.issues) note(id, i) }

test.describe('O6 more tour states', () => {
  test.use({ tour: true })

  test('O6a explore on my own and country picker', async ({ page, user }) => {
    void user
    await expect(page).toHaveURL(/\/start$/, { timeout: 90_000 })
    page.setDefaultTimeout(8000)
    test.setTimeout(240_000)
    await step(page, 'a-country', async () => {
      await btn(page, "Let's go").click(); await page.waitForTimeout(800)
      await page.getByRole('combobox').first().click().catch(async () => { await page.getByText('Egypt').first().click() })
      await page.waitForTimeout(1200); await look(page, 'a-country')
      await page.keyboard.press('Escape'); await page.waitForTimeout(500)
    })
    await page.goto('/start'); await page.waitForTimeout(2500)
    await step(page, 'skip-explore', async () => {
      await btn(page, "I'll explore on my own").click(); await page.waitForTimeout(2500); await look(page, 'skip-explore')
    })
  })

  test('O6b budget builder, bridge later, Pro card flipped', async ({ page, user }) => {
    void user
    await expect(page).toHaveURL(/\/start$/, { timeout: 90_000 })
    page.setDefaultTimeout(8000)
    test.setTimeout(420_000)
    await btn(page, "Let's go").click()
    const name = page.getByRole('textbox', { name: 'Your name' })
    if (!(await name.inputValue())) await name.fill('Qa Tester')
    await btn(page, 'Continue').click()
    await btn(page, "Let's go").click()
    await btn(page, 'Not right now').click(); await page.waitForTimeout(800)
    await btn(page, 'No debts').click(); await page.waitForTimeout(1200)
    await btn(page, 'Continue').click(); await page.waitForTimeout(2500)
    for (let i = 0; i < 8 && !(await bar(page).innerText()).includes('Budget'); i++) { await btn(page, 'Skip').click(); await page.waitForTimeout(1500) }
    await step(page, 'budget-studio', async () => {
      await btn(page, 'Open it').click(); await page.waitForTimeout(2500); await look(page, 'budget-arrive2')
      await page.getByRole('button', { name: /Build|Start|Plan|Create/ }).first().click().catch(() => {}); await page.waitForTimeout(2500); await look(page, 'budget-studio')
    })
    await step(page, 'back-to-flow', async () => { await page.goto('/flow'); await page.waitForTimeout(3000); await look(page, 'budget-after-goto') })
    await step(page, 'bridge-later', async () => { await btn(page, 'Later').click(); await page.waitForTimeout(2500); await look(page, 'bridge-later') })
    await step(page, 'pro-flip', async () => {
      await btn(page, 'Start using buddget').click(); await page.waitForTimeout(2500); await look(page, 'pro-front')
      await page.getByRole('dialog').last().getByText(/flip it back|Tap the card/).click().catch(async () => { await page.getByRole('dialog').last().locator('[class*=flip], [data-flip]').first().click() })
      await page.waitForTimeout(1500); await look(page, 'pro-back')
    })
  })
})
