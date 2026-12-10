/* eslint-disable @typescript-eslint/no-explicit-any -- test code reads untyped PostgREST JSON */
// WS3 council fixes (QA round 3, dev 258dfff):
// V1 (5870745) a fresh sign-in by a user with budget plans opens the Budget page straight on its plans: the "Build your
//    budget" chooser (shown only to a user with no plans) never flashes while the plans are still loading. Five fresh
//    sign-ins, since it was a race. /budget redirecting to /budget-setup is by design (src/app/(app)/budget/page.tsx).
// V2 (e6040c7) pending rows that load late (a held top-up, a merge question) never move the bank list.
// V3 (d5036ba) the top-up "My account" default is the account in the card's currency with a known balance and the most
//    free money, never the newest account with no balance.
// V4 (c2796b7) the Debts hero says "You owe".
import { randomUUID } from 'node:crypto'
import type { Page } from '@playwright/test'
import { insertRows } from '../lib/admin'
import { env } from '../lib/env'
import { expect, goto, signIn, test } from '../lib/fixtures'
import { dialog } from '../lib/ui'

const H = () => ({ apikey: env('SUPABASE_SECRET_KEY'), Authorization: `Bearer ${env('SUPABASE_SECRET_KEY')}`, 'Content-Type': 'application/json', Prefer: 'return=representation' })
const rest = (path: string, init: RequestInit) => fetch(`${env('NEXT_PUBLIC_SUPABASE_URL')}/rest/v1/${path}`, { ...init, headers: H() }).then(async (r) => {
  if (!r.ok) throw new Error(`${init.method} ${path} -> ${r.status} ${await r.text()}`)
  return r.json()
})
const ago = (days: number) => new Date(Date.now() - days * 86_400_000).toISOString()
/** One row per insert: PostgREST bulk inserts need the same keys in every row. */
const method = (userId: string, r: Record<string, unknown>) => insertRows('payment_methods', userId, [{ id: randomUUID(), color: '#1f6feb', ...r }])
const smsOn = (userId: string) => rest(`user_settings?user_id=eq.${userId}`, { method: 'PATCH', body: JSON.stringify({ sms_tracking_enabled: true }) })
const heldTopUp = (userId: string, amount: number, last4: string) => rest('sms_parse_log', { method: 'POST', body: JSON.stringify([{
  user_id: userId, source: 'sms', parsed_ok: true, awaiting_confirmation: true, failure_code: 'top_up_source', status: 'logged', amount, currency: 'EGP',
  bank_name: 'CIB', account_last4: last4, kind: 'income', received_at: new Date().toISOString(), raw_body: `QA: EGP ${amount} loaded on your prepaid card ${last4}`, clean_title: 'Top up',
}]) })

test('V1 a fresh sign-in with budget plans opens Budget on its plans, never the create-a-budget chooser (5 runs)', async ({ page, user, browser }) => {
  await insertRows('budget_plans', user.id, [{ id: randomUUID(), name: 'QA V1 Plan A' }])
  await insertRows('budget_plans', user.id, [{ id: randomUUID(), name: 'QA V1 Plan B' }])
  void page
  for (let run = 1; run <= 5; run++) {
    await test.step(`run ${run}: fresh context, sign in, open /budget`, async () => {
      const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, timezoneId: 'Africa/Cairo', locale: 'en-US', baseURL: process.env.QA_BASE })
      const p = await ctx.newPage()
      try {
        await signIn(p, user.email)
        // Cold start: the session cookie stays, the cached store goes, so /budget renders before the plans are pulled.
        await p.evaluate(() => { localStorage.clear(); sessionStorage.clear() })
        // Watch every frame for the chooser from the first byte of the Budget page on.
        await p.addInitScript(() => {
          const w = window as any
          w.__chooserSeen = false
          const check = () => { if (/Build your budget/.test(document.body?.innerText ?? '')) w.__chooserSeen = true }
          new MutationObserver(check).observe(document, { subtree: true, childList: true, characterData: true })
        })
        await p.goto('/budget', { waitUntil: 'domcontentloaded' })
        await expect(p).toHaveURL(/\/budget-setup$/)
        await expect(p.locator('main').getByRole('button', { name: /^QA V1 Plan A, / })).toBeVisible({ timeout: 60_000 })
        await p.waitForTimeout(3000)
        expect(await p.evaluate(() => (window as any).__chooserSeen), `run ${run}: "Build your budget" flashed`).toBe(false)
        await expect(p.getByRole('heading', { name: 'Build your budget' })).toHaveCount(0)
      } finally {
        await ctx.close()
      }
    })
  }
})

async function banksY(page: Page) {
  return Math.round((await page.locator('main').getByRole('heading', { name: 'Banks' }).boundingBox())?.y ?? -1)
}

test('V2 late pending rows (a held top-up, a merge question) never move the bank list', async ({ page, user }) => {
  await smsOn(user.id)
  await method(user.id, { name: 'CIB', type: 'bank_account', currency: 'EGP', opening_balance: 2000, opening_at: ago(2) })
  await method(user.id, { name: 'CIB', type: 'bank_account', currency: 'EGP', last4: '5521', provisional: true })
  await method(user.id, { name: 'CIB Prepaid', type: 'prepaid_card', currency: 'EGP', opening_balance: 0, opening_at: ago(2), last4: '3344' })
  await heldTopUp(user.id, 500, '3344')
  await page.reload({ waitUntil: 'domcontentloaded' })
  // A cold load: the bank list paints from the store, the held messages arrive afterwards.
  await page.goto('/accounts', { waitUntil: 'domcontentloaded' })
  await page.locator('main').getByRole('heading', { name: 'Banks' }).waitFor({ timeout: 60_000 })
  const first = await banksY(page)
  const ys: number[] = []
  for (let i = 0; i < 16; i++) { ys.push(await banksY(page)); await page.waitForTimeout(500) }
  await expect(page.locator('main').getByRole('button', { name: /^500 loaded on CIB Prepaid/ })).toBeVisible()
  await expect(page.locator('main').getByRole('button', { name: /^Is CIB ••5521 / })).toBeVisible()
  test.info().annotations.push({ type: 'evidence', description: `Banks heading y over 8 s: ${[first, ...ys].join(',')}` })
  expect(new Set([first, ...ys]).size, 'the bank list moved while pending rows arrived').toBe(1)
  expect(await banksY(page)).toBe(first)
})

test('V3 top-up "My account" defaults to the card-currency account with the most free money, not the newest', async ({ page, user }) => {
  await smsOn(user.id)
  await method(user.id, { name: 'CIB', type: 'bank_account', currency: 'EGP', opening_balance: 18100, opening_at: ago(5), created_at: ago(5) })
  await method(user.id, { name: 'NBE', type: 'bank_account', currency: 'EGP', opening_balance: 31400, opening_at: ago(4), created_at: ago(4) })
  await method(user.id, { name: 'CIB', type: 'bank_account', currency: 'USD', opening_balance: 1250, opening_at: ago(3), created_at: ago(3), last4: '9999' })
  await method(user.id, { name: 'HSBC Egypt', type: 'bank_account', currency: 'EGP', created_at: ago(0) })
  await method(user.id, { name: 'CIB Prepaid', type: 'prepaid_card', currency: 'EGP', opening_balance: 0, opening_at: ago(5), last4: '3344' })
  await heldTopUp(user.id, 500, '3344')
  await page.reload({ waitUntil: 'domcontentloaded' })
  await goto(page, '/accounts')
  await page.locator('main').getByRole('button', { name: /^500 loaded on CIB Prepaid/ }).click({ timeout: 60_000 })
  const sheet = dialog(page, 'Top up 500 EGP')
  await expect(sheet.getByRole('radio', { name: /^My account/ })).toHaveAttribute('aria-checked', 'true')
  const from = sheet.getByRole('button', { name: /^From / })
  await expect(from).toHaveAccessibleName(/^From NBE (Available )?31,400 EGP( free)?/) // BUD-119 (b6c8506c): "Available 31,400 EGP"
  await expect(from).not.toHaveAccessibleName(/HSBC/)
})

test('V4 the Debts hero says "You owe"', async ({ page, user }) => {
  await insertRows('debts', user.id, [{ name: 'QA V4 loan', person: 'Sara', amount: 1200, remaining_amount: 1200, currency: 'EGP', debt_type: 'personal', direction: 'i_owe', status: 'active' }])
  await page.reload({ waitUntil: 'domcontentloaded' })
  await goto(page, '/debts')
  await expect(page.locator('main').getByRole('button', { name: /^QA V4 loan/ }).first()).toBeVisible({ timeout: 60_000 })
  await expect(page.locator('main').getByText('You owe', { exact: true }).first()).toBeVisible()
})
