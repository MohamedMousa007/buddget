/* eslint-disable @typescript-eslint/no-explicit-any -- test code */
import type { Page } from '@playwright/test'
import { appendFileSync } from 'node:fs'
import { expect, test } from '../lib/fixtures'
import { SHOTS, frame } from '../lib/tourProbe'
import { blur } from '../lib/ui'

/** Extra tour states for the mockup comparison: goal chat and "add another", pause confirm, paused Flow, Pro on pause, resume, income none and varies, sheets. Soft steps. */
const note = (id: string, msg: string) => appendFileSync(`${SHOTS}/findings.log`, `${id}\t${msg}\n`)
const bar = (p: Page) => p.locator('.tour-bar')
const btn = (p: Page, name: string | RegExp) => p.getByRole('button', { name }).first()
async function step(page: Page, id: string, fn: () => Promise<void>) {
  try { await fn() } catch (e: any) { note(id, `STEP FAILED: ${String(e.message).split('\n')[0].slice(0, 200)}`); await page.screenshot({ path: `${SHOTS}/${id}-FAILED.png` }).catch(() => {}) }
}
const look = async (page: Page, id: string) => { const f = await frame(page, id); for (const i of f.issues) note(id, i) }

test.describe('O5 tour states', () => {
  test.use({ tour: true })
  test('O5 states', async ({ page, user }) => {
    void user
    await expect(page).toHaveURL(/\/start$/, { timeout: 90_000 })
    page.setDefaultTimeout(8000)
    test.setTimeout(420_000)
    await btn(page, "Let's go").click()
    const name = page.getByRole('textbox', { name: 'Your name' })
    if (!(await name.inputValue())) await name.fill('Qa Tester')
    await btn(page, 'Continue').click()
    await btn(page, "Let's go").click()
    await page.waitForTimeout(800)
    await step(page, 'g-chat', async () => {
      const tb = page.getByRole('textbox').first()
      await tb.fill('A new laptop'); await look(page, 'g-chat-typed')
    })
    await step(page, 'g-more', async () => {
      await btn(page, 'Trip').click(); await page.waitForTimeout(1200)
      await page.getByRole('textbox', { name: 'Goal name' }).fill('Dahab')
      await page.getByRole('textbox', { name: 'Target Amount' }).fill('15000'); await blur(page)
      await btn(page, 'Create goal').click(); await page.waitForTimeout(1500)
      await btn(page, /Add another/).click(); await page.waitForTimeout(1000); await look(page, 'g-more')
    })
    await step(page, 'g-next', async () => { await btn(page, /That's all for now/).click(); await page.waitForTimeout(1000) })
    await step(page, 'd-none', async () => { await btn(page, 'No debts').click(); await page.waitForTimeout(1200); await look(page, 'd-none'); await btn(page, 'Continue').click(); await page.waitForTimeout(2500) })
    await look(page, 'flow-intro')
    // pause confirm, pause, Pro card, paused Flow, profile menu, resume
    await step(page, 'leave-confirm', async () => { await bar(page).getByRole('button', { name: 'Pause the tour' }).click(); await page.waitForTimeout(800); await look(page, 'leave-confirm') })
    await step(page, 'pro-pause', async () => { await page.locator('.tour-say').getByRole('button', { name: 'Pause', exact: true }).click(); await page.waitForTimeout(2000); await look(page, 'pro-pause') })
    await step(page, 'paused-flow', async () => { await btn(page, 'Resume later').click(); await page.waitForTimeout(1200); await look(page, 'paused-flow') })
    await step(page, 'paused-menu', async () => { await btn(page, /^Profile menu/).click(); await page.waitForTimeout(1000); await look(page, 'paused-menu'); await page.keyboard.press('Escape'); await page.waitForTimeout(500) })
    await step(page, 'resume', async () => { await btn(page, /Resume the tour/).click(); await page.waitForTimeout(2000); await look(page, 'resume') })
    // income none + varies sheet
    for (let i = 0; i < 6 && !(await bar(page).innerText()).includes('Income'); i++) { await btn(page, 'Skip').click(); await page.waitForTimeout(1500) }
    await step(page, 'inc-none', async () => {
      await page.getByRole('link', { name: /^Income/ }).or(page.getByRole('menuitem', { name: /^Income/ })).first().click(); await page.waitForTimeout(2500)
      await btn(page, 'Add my salary').click(); await page.waitForTimeout(1500)
      await btn(page, 'No regular income').click(); await page.waitForTimeout(1500); await look(page, 'inc-varies-sheet')
      await page.getByRole('dialog').last().getByText("I'm not earning right now").click()
      await page.getByRole('dialog').last().getByRole('button', { name: 'Continue' }).click(); await page.waitForTimeout(2500); await look(page, 'inc-none-done')
    })
    await step(page, 'subs-none', async () => {
      await btn(page, /^Next/).click().catch(() => {}); await page.waitForTimeout(2000)
      await page.getByRole('link', { name: /^Subscriptions/ }).or(page.getByRole('menuitem', { name: /^Subscriptions/ })).first().click(); await page.waitForTimeout(2500)
      await btn(page, 'Add mine').click(); await page.waitForTimeout(1200); await look(page, 'subs-do-none')
    })
    await step(page, 'goals-stop', async () => {
      for (let i = 0; i < 4 && !(await bar(page).innerText()).includes('Goals'); i++) { await btn(page, 'Skip').click(); await page.waitForTimeout(1500) }
      await look(page, 'goals-go'); await btn(page, 'Open Goals').click(); await page.waitForTimeout(2500); await look(page, 'goals-see')
    })
    await step(page, 'budget', async () => {
      await btn(page, /^Continue/).click(); await page.waitForTimeout(2000); await look(page, 'budget-go')
      await btn(page, 'Open it').click(); await page.waitForTimeout(2500); await look(page, 'budget-arrive')
    })
  })
})
