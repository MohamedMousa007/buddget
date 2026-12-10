/* eslint-disable @typescript-eslint/no-explicit-any -- test code reads untyped store and PostgREST JSON */
// Owner round WS3 3a-3d, 3g (PR #63, approved design docs/mockups/owner-round/owner-round-v2.html): Add card by bank
// account. A debit card at a bank with accounts picks one of them (nothing preselected, an other-currency account greyed
// with its reason once the card currency is set, the currency then locks to the account); at a bank with none the CTA is
// "Next: the account" and one save writes both rows; leaving at any step writes nothing; a type switch drops the pick;
// Prepaid from inside an account is saved under the bank, not the account, with an opening balance that is not a transfer;
// a credit card's payer can be left as "Decide later".
import type { Page } from '@playwright/test'
import { expect, goto, localState, netWorth, test } from '../lib/fixtures'
import { serverNow, serverRows } from '../lib/server'
import { blur, dialog, openAccount } from '../lib/ui'
import { bank, seed } from './round3/seed'

/** "Add a card"; it is titled "Add a credit card" while Credit is picked. */
const cardSheet = (page: Page) => dialog(page, /^Add a (credit )?card$/)
/** The provider picker, titled "Bank or wallet" since the WS3 design QA (was "Choose provider"). */
const providerPicker = (page: Page) => dialog(page, /^(Bank or wallet|Choose provider)$/)
const bankRow = (page: Page) => cardSheet(page).getByRole('button', { name: /^Bank or wallet/ })

/** Accounts > Add card (the bank tiles header), or the empty guide's "Card" row. */
async function openAddCard(page: Page) {
  await goto(page, '/accounts')
  const header = page.locator('main').getByRole('button', { name: 'Add card', exact: true })
  const guide = page.locator('main').getByRole('button', { name: /^Card Debit, credit or prepaid/ })
  await expect(header.or(guide).first()).toBeVisible()
  if (await header.isVisible()) await header.click()
  else await guide.click()
  await expect(cardSheet(page)).toBeVisible()
}

async function pickBank(page: Page, name: RegExp) {
  await bankRow(page).click()
  await providerPicker(page).getByRole('radio', { name }).first().click()
}

/** User-made payment methods on the server (the system Cash is left out). */
const userMethods = async (userId: string) => (await serverNow('payment_methods', userId, 'select=id,type,name,parent_id,currency,opening_balance,pays_from_payment_method_id,last4&deleted_at=is.null'))
  .filter((m: any) => m.type !== 'cash')
const localMethods = async (page: Page) => ((await localState(page))?.paymentMethods ?? []).filter((m: any) => m.type !== 'cash' && !m.deletedAt)

test('H2a debit at a bank with accounts: "N accounts", the accounts sheet, other currency greyed, currency locks', async ({ page, user }) => {
  const [egp, usd] = await seed(page, user.id, 'payment_methods', [bank('CIB', 2000, { last4: '1234' }), bank('CIB', 100, { last4: '5678', currency: 'USD' })])

  await test.step('the bank picker says "2 accounts"; the accounts sheet opens with nothing picked and both currencies open', async () => {
    await openAddCard(page)
    await bankRow(page).click()
    await expect(providerPicker(page).getByRole('radio', { name: /^CIB 2 accounts/ })).toBeVisible()
    await providerPicker(page).getByRole('radio', { name: /^CIB 2 accounts/ }).click()
    const accounts = dialog(page, 'CIB')
    await expect(accounts.getByText('Which account does this card spend from?')).toBeVisible()
    await expect(accounts.getByRole('radio')).toHaveCount(2)
    for (const r of await accounts.getByRole('radio').all()) {
      await expect(r).toHaveAttribute('aria-checked', 'false')
      await expect(r).toBeEnabled()
    }
    await expect(accounts.getByRole('button', { name: 'New CIB account' })).toBeVisible()
    await page.keyboard.press('Escape')
    await page.keyboard.press('Escape')
    await expect(page.getByRole('dialog')).toHaveCount(0)
  })

  await test.step('card currency USD first: the EGP account is greyed "EGP, the card is USD"; picking USD locks the currency', async () => {
    await openAddCard(page)
    await cardSheet(page).getByRole('button', { name: /^Currency/ }).click()
    await dialog(page, 'Currency').getByRole('button', { name: 'US Dollar USD' }).click()
    await pickBank(page, /^CIB 2 accounts/)
    const accounts = dialog(page, 'CIB')
    await expect(accounts.getByRole('radio', { name: /^CIB EGP, the card is USD/ })).toBeDisabled()
    await accounts.getByRole('radio', { name: /^CIB USD/ }).click()
    await expect(accounts).toBeHidden()
    await expect(cardSheet(page).getByText('From CIB')).toBeVisible()
    await expect(cardSheet(page).getByRole('button', { name: /^Currency/ })).toHaveCount(0)
    await expect(bankRow(page)).not.toContainText('new account')
  })

  await test.step('Add card saves one debit card under the USD account, in USD, and no new account', async () => {
    await cardSheet(page).getByRole('textbox', { name: /^(Card last 4|Last 4 digits)$/ }).fill('9012')
    await blur(page)
    await cardSheet(page).getByRole('button', { name: 'Add card', exact: true }).click()
    await expect(cardSheet(page)).toBeHidden()
    const rows = await serverRows('payment_methods', user.id, 'type=eq.debit_card&deleted_at=is.null', (r) => r.length === 1)
    expect(rows[0]).toMatchObject({ parent_id: usd.id, currency: 'USD', last4: '9012' })
    expect((await userMethods(user.id)).filter((m: any) => m.type === 'bank_account').map((m: any) => m.id).sort()).toEqual([egp.id, usd.id].sort())
  })
})

test('H2b debit at a bank with no account: "Next: the account", back keeps the card, leaving saves nothing, one save writes both', async ({ page, user }) => {
  await goto(page, '/accounts')
  const before = (await localMethods(page)).length

  async function fillCard() {
    await openAddCard(page)
    await pickBank(page, /^NBE/)
    await cardSheet(page).getByRole('textbox', { name: /^(Card last 4|Last 4 digits)$/ }).fill('4321')
    await blur(page)
    await expect(bankRow(page)).toContainText('new account')
    await expect(cardSheet(page).getByRole('button', { name: 'Next: the account' })).toBeEnabled()
  }
  const accountStep = () => dialog(page, 'NBE account')
  /** The discard guard's confirm: required when `must`, otherwise answered only if it shows. */
  const discardWhenAsked = async (must: boolean) => {
    const ask = page.getByRole('alertdialog').or(page.getByRole('dialog')).filter({ hasText: 'Discard this?' })
    const shown = await ask.first().waitFor({ timeout: must ? 10_000 : 3000 }).then(() => true, () => false)
    if (must) expect(shown, 'X on a filled card form asks "Discard this?" first').toBe(true)
    if (shown) await ask.first().getByRole('button', { name: 'Discard', exact: true }).click()
  }

  const nothingSaved = async (where: string) => {
    await page.waitForTimeout(1500)
    expect((await localMethods(page)).length, `${where}: store`).toBe(before)
    expect(await userMethods(user.id), `${where}: server`).toHaveLength(0)
  }

  await test.step('leaving the card form (X) saves nothing', async () => {
    await fillCard()
    await cardSheet(page).getByRole('button', { name: 'Close' }).first().click()
    // Wave 1 re-run: a filled sheet now asks "Discard this?" first (discard guard on sheets); Discard closes it.
    await discardWhenAsked(true)
    await expect(page.getByRole('dialog')).toHaveCount(0)
    await nothingSaved('card X')
  })

  await test.step('Next opens "NBE account" for the card; back (Escape, the Android back path) and the Back arrow return with every field kept', async () => {
    await fillCard()
    await cardSheet(page).getByRole('button', { name: 'Next: the account' }).click()
    await expect(accountStep()).toBeVisible()
    await expect(accountStep().getByRole('heading', { name: 'Cards' })).toBeVisible()
    await expect(accountStep()).toContainText(/Cards\s*NBE\s*Debit\s*••4321/)
    await expect(accountStep().getByRole('button', { name: 'Save account and card' })).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(accountStep()).toBeHidden()
    await expect(cardSheet(page)).toBeVisible()
    await expect(cardSheet(page).getByRole('textbox', { name: /^(Card last 4|Last 4 digits)$/ })).toHaveValue('4321')
    await expect(bankRow(page)).toContainText('NBE')
    await cardSheet(page).getByRole('button', { name: 'Next: the account' }).click()
    await accountStep().getByRole('button', { name: 'Back' }).click()
    await expect(accountStep()).toBeHidden()
    await expect(cardSheet(page).getByRole('textbox', { name: /^(Card last 4|Last 4 digits)$/ })).toHaveValue('4321')
    await nothingSaved('after back')
  })

  await test.step('X on the account step closes both sheets and saves nothing', async () => {
    await cardSheet(page).getByRole('button', { name: 'Next: the account' }).click()
    await accountStep().getByRole('textbox', { name: 'Balance today' }).fill('3000')
    await accountStep().getByRole('button', { name: 'Close' }).click()
    await discardWhenAsked(false)
    await expect(page.getByRole('dialog')).toHaveCount(0)
    await nothingSaved('account X')
  })

  await test.step('"Save account and card" writes the account with its balance and the card under it, once', async () => {
    await fillCard()
    await cardSheet(page).getByRole('button', { name: 'Next: the account' }).click()
    await accountStep().getByRole('textbox', { name: 'Balance today' }).fill('3000')
    await blur(page)
    await accountStep().getByRole('button', { name: 'Save account and card' }).click()
    await expect(page.getByRole('dialog')).toHaveCount(0)
    const rows = await serverRows('payment_methods', user.id, 'deleted_at=is.null&type=in.(bank_account,debit_card)', (r) => r.length === 2)
    const acct = rows.find((r: any) => r.type === 'bank_account')
    const card = rows.find((r: any) => r.type === 'debit_card')
    expect(acct).toMatchObject({ name: 'NBE', opening_balance: 3000 })
    expect(card).toMatchObject({ parent_id: acct.id, last4: '4321' })
    await goto(page, '/accounts')
    expect(await netWorth(page)).toBe(3000)
  })
})

test('H2c a type switch drops the account link', async ({ page, user }) => {
  await seed(page, user.id, 'payment_methods', [bank('CIB', 2000, { last4: '1234' })])
  await openAddCard(page)
  await pickBank(page, /^CIB 1 account/)
  await dialog(page, 'CIB').getByRole('radio', { name: /^CIB EGP/ }).click()
  await expect(cardSheet(page).getByText('From CIB')).toBeVisible()
  await expect(cardSheet(page).getByRole('button', { name: 'Add card', exact: true })).toBeVisible()
  await cardSheet(page).getByRole('radio', { name: 'Credit' }).click()
  await cardSheet(page).getByRole('radio', { name: 'Debit' }).click()
  await expect(bankRow(page)).toContainText('new account')
  await expect(cardSheet(page).getByRole('button', { name: 'Next: the account' })).toBeVisible()
  await expect(cardSheet(page).getByRole('button', { name: /^Currency/ })).toBeVisible()
})

test('H2d Prepaid from inside an account: saved under the bank, not the account; its opening balance is not a transfer', async ({ page, user }) => {
  const [cib] = await seed(page, user.id, 'payment_methods', [bank('CIB', 2000, { last4: '1234' })])
  const sheet = await openAccount(page, /^CIB/)
  await sheet.getByRole('button', { name: /^Add a card/ }).first().click()
  await expect(cardSheet(page).getByText('Account')).toBeVisible()
  await cardSheet(page).getByRole('radio', { name: 'Prepaid' }).click()
  await expect(cardSheet(page).getByText('Saved as its own card, not inside CIB')).toBeVisible()
  await expect(cardSheet(page).getByRole('button', { name: 'Add prepaid card' })).toBeDisabled()
  await cardSheet(page).getByRole('textbox', { name: 'Balance on card now' }).fill('750')
  await blur(page)
  await cardSheet(page).getByRole('button', { name: 'Add prepaid card' }).click()
  await expect(cardSheet(page)).toBeHidden()
  const toast = page.getByText('Saved under CIB as its own card')
  await expect(toast).toBeVisible()

  const [card] = await serverRows('payment_methods', user.id, 'type=eq.prepaid_card&deleted_at=is.null', (r) => r.length === 1)
  expect(card.parent_id).toBeNull()
  expect(card.opening_balance).toBe(750)
  expect(await serverNow('expenses', user.id, `or=(payment_method_id.eq.${card.id},to_payment_method_id.eq.${card.id})`)).toHaveLength(0)
  expect((await serverNow('payment_methods', user.id, `id=eq.${cib.id}`))[0].opening_balance).toBe(2000)

  await test.step('the toast\'s View opens the CIB bank page', async () => {
    await page.getByRole('button', { name: 'View', exact: true }).click()
    await expect(page.locator('main').getByText('Total here', { exact: true })).toBeVisible()
    await expect(page.locator('main').getByRole('heading', { name: 'CIB' })).toBeVisible()
  })
  await goto(page, '/accounts')
  expect(await netWorth(page)).toBe(2750)
})

test('H2e credit card with "Decide later": no payer, no account parent', async ({ page, user }) => {
  await seed(page, user.id, 'payment_methods', [bank('CIB', 2000, { last4: '1234' })])
  await openAddCard(page)
  await cardSheet(page).getByRole('button', { name: 'Credit', exact: true }).or(cardSheet(page).getByRole('radio', { name: 'Credit' })).first().click()
  await pickBank(page, /^CIB/)
  const payer = cardSheet(page).getByRole('button', { name: /^Pays this card from/ })
  await expect(payer).toContainText('Decide later')
  await cardSheet(page).getByRole('textbox', { name: /^(Card last 4|Last 4 digits)$/ }).fill('7777')
  await blur(page)
  await cardSheet(page).getByRole('button', { name: 'Add credit card' }).click()
  await expect(cardSheet(page)).toBeHidden()
  const [cc] = await serverRows('payment_methods', user.id, 'type=eq.credit_card&deleted_at=is.null', (r) => r.length === 1)
  expect(cc.parent_id).toBeNull()
  expect(cc.pays_from_payment_method_id).toBeNull()
})
