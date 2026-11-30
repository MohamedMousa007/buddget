/* eslint-disable @typescript-eslint/no-explicit-any -- test code reads untyped store and PostgREST JSON */
// Onboarding step 3 (accounts): kinds, balances, reveal screen, later path, mixed currency, duplicates.
import { expect, test } from './guard'
import { accountsReveal, addAcct, cont, expectStep, mainText, serverMethods, toStep, watchEvents } from './onb-helpers'

test.use({ onboarding: true })

const later = (page: import('@playwright/test').Page) => page.getByRole('button', { name: "I'll add balances later" })

test.describe('ONB-3 accounts', () => {
  test('C1 Continue is disabled with no account; "later" skips the reveal and adds nothing', async ({ page, user }) => {
    await toStep(page, user.id, 'accounts')
    await expect(cont(page)).toBeDisabled()
    await expect(page.locator('main')).toContainText('Nothing added yet.')
    await later(page).click()
    await expectStep(page, 'income')
    await expect(page.locator('main')).not.toContainText('Starting point')
    const m = await serverMethods(user.id)
    expect(m.filter((r) => r.opening_balance !== null && Number(r.opening_balance) !== 0), 'no opening balance written').toHaveLength(0)
  })

  test('C2 ONB-05: "I\'ll add balances later" emits a step_skip event, not only step_complete', async ({ page, user }) => {
    test.fail(true, 'ONB-05: onboarding_step_skip is declared but never emitted; every skip path calls chrome.next, which reports step_complete (events.ts:6,24)')
    const events = watchEvents(page)
    await toStep(page, user.id, 'accounts')
    await later(page).click()
    await expectStep(page, 'income')
    await expect.poll(() => events.some((e) => e.type === 'onboarding_step_complete' && e.meta?.step === 'accounts'), { timeout: 15_000 }).toBe(true)
    expect(events.some((e) => e.type === 'onboarding_step_skip' && e.meta?.step === 'accounts'), JSON.stringify(events.map((e) => e.type))).toBe(true)
  })

  test('C3 cash only: reveal shows the balance, "In 1 account", one cash row on the server', async ({ page, user }) => {
    await toStep(page, user.id, 'accounts')
    await addAcct(page, { kind: 'cash', balance: 1000 })
    await expect(page.locator('main')).toContainText('Cash')
    await cont(page).click()
    const r = await accountsReveal(page)
    expect(r.total).toBe(1000)
    expect(r.text).toMatch(/In 1 account/i)
    const m = await serverMethods(user.id, (x) => x.some((y) => y.type === 'cash' && Number(y.opening_balance) === 1000))
    expect(m.filter((y) => y.type === 'cash')).toHaveLength(1)
  })

  test('C4 bank and wallet: each lands as its own type; the list names the provider; Back from reveal returns to the form', async ({ page, user }) => {
    await toStep(page, user.id, 'accounts')
    await addAcct(page, { kind: 'bank', provider: /^QNB Alahli/, balance: 2000 })
    await expect(page.locator('main')).toContainText('QNB Alahli')
    await addAcct(page, { kind: 'wallet', balance: 300 })
    await cont(page).click()
    const r = await accountsReveal(page)
    expect(r.text).toMatch(/Across 2 accounts/i)
    await page.getByRole('button', { name: 'Back', exact: true }).click()
    await expectStep(page, 'accounts')
    await expect(page.locator('main')).toContainText('QNB Alahli')
    const m = await serverMethods(user.id, (x) => x.some((y) => y.type === 'bank_account') && x.some((y) => y.type === 'wallet'))
    expect(Number(m.find((y) => y.type === 'bank_account')?.opening_balance)).toBe(2000)
    expect(Number(m.find((y) => y.type === 'wallet')?.opening_balance)).toBe(300)
  })

  test('C5 amount edge cases: zero, decimal and a 12-digit balance are accepted and shown', async ({ page, user }) => {
    await toStep(page, user.id, 'accounts')
    await addAcct(page, { kind: 'cash', balance: 0 })
    await cont(page).click()
    expect((await accountsReveal(page)).total).toBe(0)
    await page.getByRole('button', { name: 'Back', exact: true }).click()
    await expectStep(page, 'accounts')
    // Cash is one fixed account: adding it again overwrites its opening balance, never a second row.
    await addAcct(page, { kind: 'cash', balance: '100.55' })
    await cont(page).click()
    expect((await accountsReveal(page)).total).toBe(101)
    await page.getByRole('button', { name: 'Back', exact: true }).click()
    await expectStep(page, 'accounts')
    await addAcct(page, { kind: 'cash', balance: '999999999999' })
    await cont(page).click()
    expect((await accountsReveal(page)).total).toBe(999_999_999_999)
    const m = await serverMethods(user.id, (x) => x.some((y) => y.type === 'cash' && Number(y.opening_balance) === 999_999_999_999))
    expect(m.filter((y) => y.type === 'cash'), 'cash is id-stable: one row').toHaveLength(1)
  })

  test('C6 a negative opening balance cannot be typed: the minus is dropped', async ({ page, user }) => {
    await toStep(page, user.id, 'accounts')
    await page.getByRole('button', { name: 'Bank account', exact: true }).click()
    const d = page.getByRole('dialog', { name: 'Add an account' })
    const box = d.getByRole('textbox', { name: 'Balance today' })
    await box.fill('-250')
    await expect(box).not.toHaveValue(/-/)
    await expect(box).toHaveValue(/250/)
  })

  test('C7 three kinds together: "Across 3 accounts" and one of each in the cells', async ({ page, user }) => {
    await toStep(page, user.id, 'accounts')
    await addAcct(page, { kind: 'cash', balance: 200 })
    await addAcct(page, { kind: 'bank', provider: /^QNB Alahli/, balance: 900 })
    await addAcct(page, { kind: 'wallet', balance: 50 })
    await cont(page).click()
    const r = await accountsReveal(page)
    expect(r.text).toMatch(/Across 3 accounts/i)
    expect(r.total).toBe(1150)
    expect(r.text).toMatch(/Bank account\s*1/i)
    expect(r.text).toMatch(/Wallet\s*1/i)
    expect(r.text).toMatch(/Cash\s*1/i)
  })

  test('C8 mixed currency: a USD account is converted into the EGP headline, not summed raw', async ({ page, user }) => {
    // Selector for the sheet currency control is unverified (see onb-helpers addAcct).
    await toStep(page, user.id, 'accounts')
    await addAcct(page, { kind: 'bank', provider: /^QNB Alahli/, balance: 1000 })
    await addAcct(page, { kind: 'bank', provider: 'first', balance: 100, currency: 'USD' })
    const m = await serverMethods(user.id, (x) => x.some((y) => y.currency === 'USD'))
    expect(m.map((y) => y.currency).sort()).toEqual(['EGP', 'USD'])
    await cont(page).click()
    const r = await accountsReveal(page)
    expect(r.total, 'raw sum would be 1,100; a converted USD 100 is far larger').toBeGreaterThan(1100)
  })

  test('C9 double-tapping Add account saves one account, not two', async ({ page, user }) => {
    test.info().annotations.push({ type: 'known-bug', description: 'ONB-06 (needs device confirm): double tap on Add account taps through to "I\'ll add balances later"' })
    await toStep(page, user.id, 'accounts')
    await addAcct(page, { kind: 'bank', provider: /^QNB Alahli/, balance: 700 }, { doubleClickSave: true })
    await expect(page.locator('main')).toContainText('QNB Alahli')
    const m = await serverMethods(user.id, (x) => x.length >= 1)
    expect(m.filter((y) => y.type === 'bank_account'), JSON.stringify(m)).toHaveLength(1)
    const text = await mainText(page)
    expect((text.match(/QNB Alahli/g) ?? []).length).toBe(1)
  })
})
