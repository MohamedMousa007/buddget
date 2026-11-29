/* eslint-disable @typescript-eslint/no-explicit-any -- test code reads the untyped persisted store and PostgREST JSON */
import { expect, goto, localWait, test } from '../lib/fixtures'
import { serverRows } from '../lib/server'
import { blur, dialog, pickCategory } from '../lib/ui'

test('S1 every user has one real, untracked Cash; tracking it shows it as an estimate (docs/SYSTEM_CASH_PLAN.md)', async ({ page, user }) => {
  const cash = await test.step('a new account gets its Cash after the first pull, untracked, and on the server', async () => {
    const c = await localWait(page, (s) => s.paymentMethods.find((m: any) => m.type === 'cash' && m.id !== 'pm_default_cash' && !m.closedAt))
    expect(c.openingBalance ?? null).toBeNull()
    await serverRows('payment_methods', user.id, `id=eq.${c.id}`, (r: any[]) => r.length === 1 && r[0].opening_balance === null)
    return c
  })
  await test.step('Cash waits on the Accounts page, even before any account exists', async () => {
    await goto(page, '/accounts')
    // WS3 (PR #63/#67): the empty Accounts page is the add guide (Bank account, Card, Wallet).
    await expect(page.getByRole('button', { name: /^Bank account Current or savings/ })).toBeVisible()
    // Light touch: the untracked Cash is the dimmed "Cash on hand · Not tracked" row with Start tracking.
    await expect(page.getByText('Cash on hand', { exact: true })).toBeVisible()
    await expect(page.getByText('Not tracked', { exact: true })).toBeVisible()
    await expect(page.getByRole('button', { name: /^(Track|Start tracking)$/ })).toBeVisible()
  })
  await test.step('the first cash expense asks once how much cash there is; the answer starts an estimate', async () => {
    await goto(page, '/flow')
    await page.getByRole('button', { name: 'Quick add' }).first().click()
    await dialog(page, 'Add').getByRole('button', { name: /^Expense/ }).click()
    const d = dialog(page, 'Add expense')
    await d.getByRole('textbox', { name: 'Amount' }).fill('50')
    await d.getByRole('textbox', { name: 'Description' }).fill('QA S1 taxi')
    await pickCategory(page, d, 'Transport')
    await blur(page)
    await d.getByRole('button', { name: 'Save expense' }).click()
    const ask = dialog(page, /^Cash on hand$/)
    await expect(ask).toBeVisible()
    await expect(ask).toContainText('Counted today')
    await ask.getByRole('textbox', { name: 'Cash on hand' }).fill('800')
    await blur(page)
    await ask.getByRole('button', { name: 'Save', exact: true }).click()
    await expect(ask).toBeHidden()
    await localWait(page, (s) => s.paymentMethods.find((m: any) => m.id === cash.id && m.openingBalance === 800))
    await serverRows('payment_methods', user.id, `id=eq.${cash.id}`, (r: any[]) => Number(r[0]?.opening_balance) === 800)
  })
  await test.step('never asked again', async () => {
    await page.getByRole('button', { name: 'Quick add' }).first().click()
    await dialog(page, 'Add').getByRole('button', { name: /^Expense/ }).click()
    const d = dialog(page, 'Add expense')
    await d.getByRole('textbox', { name: 'Amount' }).fill('20')
    await d.getByRole('textbox', { name: 'Description' }).fill('QA S1 tea')
    await pickCategory(page, d, 'Food')
    await blur(page)
    await d.getByRole('button', { name: 'Save expense' }).click()
    await expect(d).toBeHidden()
    await page.waitForTimeout(1200)
    await expect(dialog(page, /^Cash on hand$/)).toBeHidden()
  })
  await test.step('Cash is now an account row, labelled an estimate', async () => {
    await goto(page, '/accounts')
    const row = page.getByRole('button', { name: 'Cash', exact: true })
    await expect(row).toContainText('Estimate')
    const real = await localWait(page, (s) => s.paymentMethods.filter((m: any) => m.type === 'cash' && m.id !== 'pm_default_cash' && !m.closedAt))
    expect(real).toHaveLength(1)
    await row.click()
    // Light touch Cash sheet: the balance is captioned "Cash, an estimate" with "Tap the amount when you count your cash".
    await expect(page.getByRole('dialog').getByText('Cash, an estimate')).toBeVisible()
  })
})
