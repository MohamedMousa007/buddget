/* eslint-disable @typescript-eslint/no-explicit-any -- test code reads untyped store and PostgREST JSON */
import type { Page } from '@playwright/test'
import { expect, goto, localWait, test, tile, netWorth } from '../lib/fixtures'
import { serverRows } from '../lib/server'
import { addAccount, addBorrow, blur, dialog, pickPocket, withdrawFor, pickPocketHome, openAddMoney, openPocketSheet } from '../lib/ui'

const netWorthFlow = async (page: Page) => { await goto(page, '/flow'); return netWorth(page) }
const qnbBalance = async (page: Page) => {
  await goto(page, '/accounts')
  // Light touch row: "QNB Alahli · 1 account · 0 cards · 5,000 EGP · 500 set aside"; the balance is the EGP amount.
  const t = await page.getByRole('button', { name: /QNB Alahli/ }).first().textContent()
  return Number((t ?? '').match(/(-?[\d,]+(?:\.\d+)?) EGP/)?.[1].replace(/,/g, ''))
}

async function newPocket(page: Page, o: { kind: RegExp; name?: string; amount: number }) {
  await goto(page, '/wealth')
  await page.getByRole('button', { name: /^(Add pocket$|Pocket\s*Money for later)/ }).first().click()
  const add = dialog(page, 'Add pocket')
  await pickPocketHome(page, add, o.kind)
  await add.getByRole('button', { name: 'Add pocket', exact: true }).click()
  const form = dialog(page, /^New /)
  if (o.name) await form.getByRole('textbox').first().fill(o.name)
  await form.getByRole('textbox', { name: 'Amount' }).fill(String(o.amount))
  await blur(page)
  await form.getByRole('button', { name: 'Add pocket', exact: true }).click()
  await expect(form).toBeHidden()
}

test('D savings pocket allocate > withdraw > balances > net worth', async ({ page, user }) => {
  await addAccount(page, { kind: 'Bank', provider: /^QNB Alahli/, balance: 5000 })
  const qnb = await localWait(page, (s) => s.paymentMethods.find((m: any) => m.name === 'QNB Alahli' && m.openingBalance === 5000))
  expect(await netWorthFlow(page)).toBe(5000)

  const pocket = await test.step('create an empty cash pocket', async () => {
    await newPocket(page, { kind: /^Cash At home/, name: 'QA Pocket', amount: 0 })
    return localWait(page, (s) => s.savingsAccounts.find((a: any) => a.name === 'QA Pocket'))
  })

  await test.step('allocate 1,000 from QNB: QNB 4,000, pocket 1,000, net worth unchanged', async () => {
    await goto(page, '/wealth')
    await openAddMoney(page)
    const d = dialog(page, 'Add money')
    await pickPocket(page, d, 'Into', /QA Pocket/)
    await d.getByRole('textbox', { name: 'Amount' }).fill('1000')
    await expect(d.getByRole('button', { name: 'From: QNB Alahli' })).toBeVisible()
    await blur(page)
    await d.getByRole('button', { name: 'Add money', exact: true }).click()
    await expect(d).toBeHidden()
    await expect(page.getByRole('button', { name: /QA Pocket/ }).first()).toContainText('1,000')
    expect(await qnbBalance(page)).toBe(4000)
    expect(await netWorthFlow(page)).toBe(5000)
    const tx = await localWait(page, (s) => s.savingsTransactions.find((t: any) => t.accountId === pocket.id && t.amount === 1000))
    expect(tx.paymentMethodId).toBe(qnb.id)
    await serverRows('savings_transactions', user.id, `id=eq.${tx.id}`, (r: any[]) => r.length === 1 && r[0].payment_method_id === qnb.id && Number(r[0].amount) === 1000)
    await serverRows('savings_accounts', user.id, `id=eq.${pocket.id}`, (r: any[]) => Number(r[0]?.current_balance) === 1000)
  })

  await test.step('withdraw 300 back to QNB: QNB 4,300, pocket 700, net worth unchanged', async () => {
    await (await openPocketSheet(page, /^QA Pocket/)).getByRole('button', { name: 'Withdraw', exact: true }).click()
    const d = dialog(page, 'Withdraw')
    await pickPocket(page, d, 'From', /QA Pocket/)
    await d.getByRole('textbox', { name: 'Amount' }).fill('300')
    // 'Income: back into this month' is the purpose that returns money to an account (AccountLegRow 'to account').
    await withdrawFor(page, d, /^Income Back into this month/)
    await expect(d).toContainText('QNB')
    await blur(page)
    await d.getByRole('button', { name: /^Withdraw( 300)?$/ }).click()
    await expect(d).toBeHidden()
    await expect(page.getByRole('button', { name: /QA Pocket/ }).first()).toContainText('700')
    expect(await qnbBalance(page)).toBe(4300)
    expect(await netWorthFlow(page)).toBe(5000)
    await serverRows('savings_accounts', user.id, `id=eq.${pocket.id}`, (r: any[]) => Number(r[0]?.current_balance) === 700)
  })
})

test('D2 pocket created from an account you already have keeps net worth [QA-013]', async ({ page, user }) => {
  await addAccount(page, { kind: 'Bank', provider: /^QNB Alahli/, balance: 5000 })
  await localWait(page, (s) => s.paymentMethods.find((m: any) => m.name === 'QNB Alahli' && m.openingBalance === 5000))
  expect(await netWorthFlow(page)).toBe(5000)
  await newPocket(page, { kind: /^QNB Alahli/, amount: 500 })
  const pocket = await localWait(page, (s) => s.savingsAccounts.find((a: any) => (a.linkedPaymentMethodId || a.heldInPaymentMethodId) && a.currentBalance === 500))
  await serverRows('savings_accounts', user.id, `id=eq.${pocket.id}`, (r) => r.length === 1)
  test.info().annotations.push({ type: 'evidence', description: `pocket ${pocket.id} linkedPaymentMethodId=${pocket.linkedPaymentMethodId} heldIn=${pocket.heldInPaymentMethodId ?? 'none'} balance=${pocket.currentBalance}` })
  expect(await qnbBalance(page)).toBe(5000)
  expect(await netWorthFlow(page)).toBe(5000)
})

test('D3 money leaving a pocket held in an account moves the account [S-2]', async ({ page, user }) => {
  // WS3 (7c24b6e): a pocket held in an account offers only Add money and Release (its menu: Edit, Delete), so spending or
  // paying a debt from it has no entry point. Open question for the owner (docs/qa/ws3/journeys-report-2.md).
  test.fixme(true, 'S-2 spend/pay-debt from a held pocket is not offered in the WS3 pocket sheet (only Release)')
  await addAccount(page, { kind: 'Bank', provider: /^QNB Alahli/, balance: 5000 })
  await localWait(page, (s) => s.paymentMethods.find((m: any) => m.name === 'QNB Alahli' && m.openingBalance === 5000))
  await newPocket(page, { kind: /^QNB Alahli/, name: 'QA Held Pocket', amount: 500 })
  const pocket = await localWait(page, (s) => s.savingsAccounts.find((a: any) => a.heldInPaymentMethodId && a.currentBalance === 500))
  expect(await netWorthFlow(page)).toBe(5000)

  const withdraw = async (purpose: string, amount: number, cta: RegExp) => {
    await goto(page, '/wealth')
    await page.getByRole('button', { name: 'Withdraw' }).first().click()
    const d = page.getByRole('dialog').filter({ has: page.getByRole('textbox', { name: 'Amount' }) }).last()
    // The app-seeded Monthly Savings vault is listed too: pick the test's pocket by its own name (pickPocket checks the pick took).
    await pickPocket(page, d, 'From', /QA Held Pocket/)
    await d.getByRole('textbox', { name: 'Amount' }).fill(String(amount))
    await withdrawFor(page, d, new RegExp(`^${purpose}`))
    return { d, cta }
  }

  await test.step('Spending 200: net worth and the account drop by 200, free stays', async () => {
    const { d, cta } = await withdraw('Spending', 200, /^Withdraw 200$/)
    await blur(page)
    await d.getByRole('button', { name: cta }).click()
    await expect(d).toBeHidden()
    expect(await qnbBalance(page)).toBe(4800)
    expect(await netWorthFlow(page)).toBe(4800)
    await localWait(page, (s) => s.savingsAccounts.find((a: any) => a.id === pocket.id && a.currentBalance === 300))
    await serverRows('savings_accounts', user.id, `id=eq.${pocket.id}`, (r: any[]) => Number(r[0]?.current_balance) === 300)
  })

  await test.step('Pay a debt 100 from the pocket: net worth unchanged, the account drops by 100', async () => {
    await addBorrow(page, { person: 'Ahmed', what: 'QA D loan', amount: 1000 })
    const before = await netWorthFlow(page)
    const accountBefore = await qnbBalance(page)
    const { d } = await withdraw('Pay a debt', 100, /^Withdraw 100$/)
    await d.getByRole('button', { name: /^Debt / }).click()
    await page.getByRole('dialog').last().getByRole('radio', { name: /QA D loan/ }).click()
    await blur(page)
    await d.getByRole('button', { name: 'Withdraw 100' }).click()
    await expect(d).toBeHidden()
    expect(await qnbBalance(page)).toBe(accountBefore - 100)
    expect(await netWorthFlow(page)).toBe(before)
    await serverRows('savings_accounts', user.id, `id=eq.${pocket.id}`, (r: any[]) => Number(r[0]?.current_balance) === 200)
  })
})

test('D4 Add pocket from Add money keeps the amount and selects the new pocket [BDG-026]', async ({ page, user }) => {
  void user
  await addAccount(page, { kind: 'Bank', provider: /^QNB Alahli/, balance: 5000 })
  await goto(page, '/wealth')
  await openAddMoney(page)
  const d = dialog(page, 'Add money')
  await d.getByRole('textbox', { name: 'Amount' }).fill('250')
  await blur(page)
  await d.getByRole('button', { name: /^Into/ }).click()
  const picker = dialog(page, 'Which pocket?')
  await picker.getByRole('button', { name: 'New pocket' }).click()
  await expect(picker).toBeHidden()
  const add = dialog(page, 'Add pocket')
  await add.getByRole('radio', { name: /^Cash At home/ }).click()
  await add.getByRole('button', { name: 'Add pocket', exact: true }).click()
  const form = dialog(page, /^New /)
  await form.getByRole('textbox').first().fill('QA New Pocket')
  await blur(page)
  await form.getByRole('button', { name: 'Add pocket', exact: true }).click()
  await expect(form).toBeHidden()
  await expect(add).toBeHidden()
  await expect(d.getByRole('button', { name: /^Into: QA New Pocket/ })).toBeVisible()
  await expect(d.getByRole('textbox', { name: 'Amount' })).toHaveValue(/250/)
  await d.getByRole('button', { name: 'Add money', exact: true }).click()
  await expect(d).toBeHidden()
  const pocket = await localWait(page, (s) => s.savingsAccounts.find((a: any) => a.name === 'QA New Pocket'))
  await localWait(page, (s) => s.savingsTransactions.find((t: any) => t.accountId === pocket.id && Number(t.amount) === 250))
})

const availableNow = async (page: Page) => { await goto(page, '/accounts'); return tile(page, 'Available now') }

test('D5 reserve cap: setting aside more than the account has free is refused with the amount, up to free is allowed [Phase 0.2]', async ({ page, user }) => {
  await addAccount(page, { kind: 'Bank', provider: /^QNB Alahli/, balance: 5000 })
  await localWait(page, (s) => s.paymentMethods.find((m: any) => m.name === 'QNB Alahli' && m.openingBalance === 5000))
  await newPocket(page, { kind: /^QNB Alahli/, name: 'QA Cap Pocket', amount: 500 })
  const pocket = await localWait(page, (s) => s.savingsAccounts.find((a: any) => a.name === 'QA Cap Pocket' && a.heldInPaymentMethodId && a.currentBalance === 500))
  expect(await availableNow(page)).toBe(4500)

  await goto(page, '/wealth')
  await openAddMoney(page)
  const d = dialog(page, 'Add money')
  await pickPocket(page, d, 'Into', /QA Cap Pocket/)
  await d.getByRole('textbox', { name: 'Amount' }).fill('4501')
  await blur(page)
  await expect(d.getByRole('alert')).toHaveText(/^Only 4,500(\.00)? EGP is available in QNB Alahli\.$/)
  await expect(d.getByRole('button', { name: 'Add money', exact: true })).toBeDisabled()

  await d.getByRole('textbox', { name: 'Amount' }).fill('4500')
  await blur(page)
  await expect(d.getByRole('alert')).toHaveCount(0)
  await d.getByRole('button', { name: 'Add money', exact: true }).click()
  await expect(d).toBeHidden()
  await serverRows('savings_accounts', user.id, `id=eq.${pocket.id}`, (r: any[]) => Number(r[0]?.current_balance) === 5000)
  expect(await qnbBalance(page)).toBe(5000)
  expect(await availableNow(page)).toBe(0)
  expect(await netWorthFlow(page)).toBe(5000)
})

test('D6 release at zero available: taking money back from a pocket that holds all of the account is allowed [R8]', async ({ page, user }) => {
  await addAccount(page, { kind: 'Bank', provider: /^QNB Alahli/, balance: 5000 })
  await localWait(page, (s) => s.paymentMethods.find((m: any) => m.name === 'QNB Alahli' && m.openingBalance === 5000))
  await newPocket(page, { kind: /^QNB Alahli/, name: 'QA Full Pocket', amount: 5000 })
  const pocket = await localWait(page, (s) => s.savingsAccounts.find((a: any) => a.name === 'QA Full Pocket' && a.heldInPaymentMethodId && a.currentBalance === 5000))
  expect(await availableNow(page)).toBe(0)

  // WS3: a pocket held in an account is given back with Release (it stays in QNB, back to Free to spend).
  await (await openPocketSheet(page, /^QA Full Pocket/)).getByRole('button', { name: 'Release', exact: true }).click()
  const d = dialog(page, 'Release')
  await d.getByRole('textbox', { name: 'Amount' }).fill('1000')
  await blur(page)
  await expect(d.getByRole('alert')).toHaveCount(0)
  await d.getByRole('button', { name: 'Release 1,000' }).click()
  await expect(d).toBeHidden()
  await serverRows('savings_accounts', user.id, `id=eq.${pocket.id}`, (r: any[]) => Number(r[0]?.current_balance) === 4000)
  expect(await qnbBalance(page)).toBe(5000)
  expect(await availableNow(page)).toBe(1000)
  expect(await netWorthFlow(page)).toBe(5000)
})
