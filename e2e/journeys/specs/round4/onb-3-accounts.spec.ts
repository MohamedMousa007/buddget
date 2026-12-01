/* eslint-disable @typescript-eslint/no-explicit-any -- test code reads untyped store and PostgREST JSON */
// Onboarding step 3 (accounts): kinds, balances, reveal screen, later path, mixed currency, duplicates.
import { systemCashId } from '../../../../src/lib/accounts/systemCash'
import { expect, test } from './guard'
import { accountsReveal, addAcct, cont, expectStep, knownBug, mainText, note, serverMethods, toStep, watchEvents } from './onb-helpers'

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

  test('C2 ONB-05: "I\'ll add balances later" reports step_complete and no step_skip (known bug)', async ({ page, user }) => {
    const events = watchEvents(page)
    await toStep(page, user.id, 'accounts')
    await later(page).click()
    await expectStep(page, 'income')
    await expect.poll(() => events.some((e) => e.type === 'onboarding_step_complete' && e.meta?.step === 'accounts'), { timeout: 15_000 }).toBe(true)
    knownBug('ONB-05', 'onboarding_step_skip is declared but never emitted; every skip path calls chrome.next, which reports step_complete (events.ts:6,24)')
    expect(events.some((e) => e.type === 'onboarding_step_skip'), `today: no step_skip; ${JSON.stringify(events.map((e) => e.type))}`).toBe(false)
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
    await toStep(page, user.id, 'accounts')
    await addAcct(page, { kind: 'bank', provider: /^QNB Alahli/, balance: 1000 })
    await addAcct(page, { kind: 'bank', provider: 'first', balance: 100, currency: 'USD' })
    // Every account also has the untracked system Cash row (fixed id per user, base currency; systemCash.ts, R2b C8): not one of these two.
    const cash = systemCashId(user.id)
    const m = await serverMethods(user.id, (x) => x.some((y) => y.currency === 'USD'))
    const added = m.filter((y) => y.id !== cash)
    expect(added.map((y) => y.currency).sort(), JSON.stringify(m)).toEqual(['EGP', 'USD'])
    await cont(page).click()
    const r = await accountsReveal(page)
    expect(r.total, 'raw sum would be 1,100').not.toBe(1100)
    // The app converts with its live table (currency.ts convertVia: a direct USD_EGP pair first, then the reverse).
    const rate = await page.evaluate(() => {
      const t = (JSON.parse(localStorage.getItem('buddget-storage') ?? '{}').state?.exchangeRates ?? {}) as Record<string, number>
      return t.USD_EGP > 0 ? t.USD_EGP : t.EGP_USD > 0 ? 1 / t.EGP_USD : null
    })
    note('fx', `headline ${r.total}, USD_EGP ${rate ?? 'not in the table (bridged rate)'}`)
    if (rate) expect(Math.abs(r.total - Math.round(1000 + 100 * rate)), `1,000 EGP + 100 USD at ${rate}`).toBeLessThanOrEqual(1)
    else {
      expect(r.total, 'USD 100 converted at a plausible EGP rate (20-200)').toBeGreaterThanOrEqual(1000 + 100 * 20)
      expect(r.total).toBeLessThanOrEqual(1000 + 100 * 200)
    }
  })

  // ONB-06 pinned to today's behaviour (R2, R2b): Playwright's dblclick lands both clicks within milliseconds.
  test('C9a a dblclick on Add account taps through to "I\'ll add balances later" (known bug, harness-speed taps)', async ({ page, user }) => {
    await toStep(page, user.id, 'accounts')
    await addAcct(page, { kind: 'bank', provider: /^QNB Alahli/, balance: 700 }, { doubleClickSave: true })
    knownBug('ONB-06', 'the second click of a dblclick reaches "I\'ll add balances later" under the closing sheet, so the journey skips the accounts reveal (needs a device confirm; C9b is the human-speed check)')
    await expectStep(page, 'income')
    const m = await serverMethods(user.id, (x) => x.some((y) => y.type === 'bank_account'))
    expect(m.filter((y) => y.type === 'bank_account'), JSON.stringify(m)).toHaveLength(1)
  })

  test('C9b two real taps 150 ms apart on Add account save one account and stay on the accounts step', async ({ page, user }) => {
    await toStep(page, user.id, 'accounts')
    await addAcct(page, { kind: 'bank', provider: /^QNB Alahli/, balance: 700 }, {
      save: async (add) => {
        const box = await add.boundingBox()
        expect(box, 'Add account button on screen').not.toBeNull()
        const x = box!.x + box!.width / 2
        const y = box!.y + box!.height / 2
        await page.touchscreen.tap(x, y)
        await page.waitForTimeout(150)
        await page.touchscreen.tap(x, y)
      },
    })
    note('finding', 'a red step check here means a human-speed double tap also triggers ONB-06 (tap-through to "I\'ll add balances later")')
    await expectStep(page, 'accounts')
    await expect(page.locator('main')).toContainText('QNB Alahli')
    const m = await serverMethods(user.id, (x) => x.some((y) => y.type === 'bank_account'))
    expect(m.filter((y) => y.type === 'bank_account'), JSON.stringify(m)).toHaveLength(1)
    expect(((await mainText(page)).match(/QNB Alahli/g) ?? []).length).toBe(1)
  })
})
