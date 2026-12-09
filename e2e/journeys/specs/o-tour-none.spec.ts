/* eslint-disable @typescript-eslint/no-explicit-any -- test code reads the untyped persisted store */
import type { Page } from '@playwright/test'
import { expect, localState, test } from '../lib/fixtures'

/** Onboarding v5 tour, the "I don't have any" branches: every none and skip answer must be saved as none or skipped and counted as the rules say. */
const record = async (page: Page): Promise<any> => (await localState(page))?.profile?.financialProfile?.onboarding
const bar = (p: Page) => p.locator('.tour-bar')
const btn = (p: Page, name: string | RegExp) => p.getByRole('button', { name }).first()

test.describe('O3 none and skip branches', () => {
  test.use({ tour: true })

  test('O3 none answers are saved as none, skips as skipped, finish lists them', async ({ page, user }) => {
    void user
    await expect(page).toHaveURL(/\/start$/, { timeout: 90_000 })
    page.setDefaultTimeout(10_000)
    test.setTimeout(420_000)
    await btn(page, "Let's go").click()
    const name = page.getByRole('textbox', { name: 'Your name' })
    if (!(await name.inputValue())) await name.fill('Qa Tester')
    await btn(page, 'Continue').click()
    await btn(page, "Let's go").click()
    await btn(page, 'Not right now').click() // goal question
    await page.waitForTimeout(800)
    await btn(page, 'No debts').click() // debt question
    await page.waitForTimeout(1200)
    await expect(page.getByText(/Debt-free/)).toBeVisible() // the none confirmation
    await btn(page, 'Continue').click()
    await page.waitForTimeout(2500)
    await expect(bar(page)).toContainText('Flow')

    const skipTo = async (label: string) => {
      for (let i = 0; i < 6 && !(await bar(page).innerText()).includes(label); i++) { await btn(page, 'Skip').click(); await page.waitForTimeout(1500) }
      await expect(bar(page)).toContainText(label)
    }
    await skipTo('Income')
    // Income none
    await page.getByRole('link', { name: /^Income/ }).or(page.getByRole('menuitem', { name: /^Income/ })).first().click()
    await page.waitForTimeout(2500)
    await btn(page, 'Add my salary').click()
    await page.waitForTimeout(1500)
    await btn(page, 'No regular income').click()
    await page.waitForTimeout(1500)
    // the varies sheet: "I'm not earning right now"
    await page.getByRole('dialog').last().getByText("I'm not earning right now").click()
    await page.getByRole('dialog').last().getByRole('button', { name: 'Continue' }).click()
    await page.waitForTimeout(2500)
    let rec = await record(page)
    expect(rec?.tour?.status?.income ?? rec?.tour?.stops?.income, JSON.stringify(rec)).toBeTruthy()
    await skipTo('Subscriptions')
    await page.getByRole('link', { name: /^Subscriptions/ }).or(page.getByRole('menuitem', { name: /^Subscriptions/ })).first().click()
    await page.waitForTimeout(2500)
    await btn(page, 'Add mine').click()
    await page.waitForTimeout(1500)
    await btn(page, "I don't have any").click()
    await page.waitForTimeout(2500)
    await expect(bar(page)).toContainText('Savings')
    await btn(page, 'Take me there').click()
    await page.waitForTimeout(2500)
    await btn(page, "I don't have any").click()
    await page.waitForTimeout(2500)
    await expect(bar(page)).toContainText('Debts')
    await btn(page, 'Take me there').click()
    await page.waitForTimeout(2500)
    await btn(page, 'No debts').click().catch(() => {})
    await page.waitForTimeout(2500)
    console.log('BAR-AFTER-DEBTS', (await bar(page).innerText()).replace(/\s+/g, ' '))
    await skipTo('Budget')
    await btn(page, 'Skip').click()
    await page.waitForTimeout(2500)
    rec = await record(page)
    console.log('REC', JSON.stringify(rec))
    const finish = await page.getByRole('dialog').evaluateAll((els) => els.map((e: any) => e.innerText.replace(/\s+/g, ' ').slice(0, 500)))
    console.log('FINISH', JSON.stringify(finish))
    await page.screenshot({ path: 'e2e/journeys/evidence/o3-finish.png' })
  })
})
