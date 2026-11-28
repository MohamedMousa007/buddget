/* eslint-disable @typescript-eslint/no-explicit-any -- test code reads untyped store and PostgREST JSON */
// Owner round WS3 3e/3f (PR #64): a held "money loaded" message on a prepaid card asks "Where did the money come from?"
// with four answers, each with its own ledger effect; a provisional account from a bank message that likely is one of
// yours asks "Is CIB ••5521 your CIB?", Yes merges it (Undo puts it back), No keeps it as its own account.
// The held messages and the provisional account are seeded with the service role, as the SMS pipeline would write them.
import { randomUUID } from 'node:crypto'
import type { Page } from '@playwright/test'
import { env } from '../../lib/env'
import { expect, goto, knownBug, netWorth, test } from '../../lib/fixtures'
import { serverNow, serverRows } from '../../lib/server'
import { blur, dialog } from '../../lib/ui'
import { bank, seed } from './seed'

const H = () => ({ apikey: env('SUPABASE_SECRET_KEY'), Authorization: `Bearer ${env('SUPABASE_SECRET_KEY')}`, 'Content-Type': 'application/json', Prefer: 'return=representation' })
const rest = (path: string, init: RequestInit) => fetch(`${env('NEXT_PUBLIC_SUPABASE_URL')}/rest/v1/${path}`, { ...init, headers: H() }).then(async (r) => {
  if (!r.ok) throw new Error(`${init.method} ${path} -> ${r.status} ${await r.text()}`)
  return r.json()
})

/** Held top-ups are only fetched with SMS tracking on (useSmsConfirmations). */
const smsOn = (userId: string) => rest(`user_settings?user_id=eq.${userId}`, { method: 'PATCH', body: JSON.stringify({ sms_tracking_enabled: true }) })
/** A parsed credit on the prepaid card held for its source (failure_code top_up_source), as /api/sms/parse leaves it. */
const heldTopUp = async (userId: string, amount: number, last4: string) => (await rest('sms_parse_log', { method: 'POST', body: JSON.stringify([{
  user_id: userId, source: 'sms', parsed_ok: true, awaiting_confirmation: true, failure_code: 'top_up_source', status: 'logged', amount, currency: 'EGP',
  bank_name: 'CIB', account_last4: last4, kind: 'income', received_at: new Date().toISOString(), raw_body: `QA: EGP ${amount} loaded on your prepaid card ${last4}`, clean_title: 'Top up',
}]) }))[0]

/** The top-up legs are written by the server: reload so the app pulls them, then read the hero. */
async function pulledNetWorth(page: Page, want: number) {
  await expect.poll(async () => { await page.reload({ waitUntil: 'domcontentloaded' }); return netWorth(page) }, { timeout: 60_000, intervals: [2000, 5000, 10_000] }).toBe(want)
}

const dayAgo = () => new Date(Date.now() - 86_400_000).toISOString()

async function answer(page: Page, amount: string, choice: RegExp, fill?: (sheet: ReturnType<typeof dialog>) => Promise<void>) {
  await goto(page, '/accounts')
  await page.locator('main').getByRole('button', { name: new RegExp(`^${amount} loaded on CIB Prepaid`) }).click()
  const sheet = dialog(page, `Top up ${amount} EGP`)
  await expect(sheet.getByRole('radio')).toHaveCount(4)
  await sheet.getByRole('radio', { name: choice }).click()
  if (fill) await fill(sheet)
  await blur(page)
  await sheet.getByRole('button', { name: 'Save top up' }).click()
  await expect(sheet).toBeHidden()
  await expect(page.locator('main').getByRole('button', { name: new RegExp(`^${amount} loaded on`) })).toHaveCount(0)
}

test('T1 top-up sheet: four answers, each with its ledger effect', async ({ page, user }) => {
  await smsOn(user.id)
  // PostgREST bulk inserts need the same keys in every row: one seed per row.
  const [cib] = await seed(page, user.id, 'payment_methods', [bank('CIB', 2000, { last4: '1234', opening_at: dayAgo() })])
  const [card] = await seed(page, user.id, 'payment_methods', [bank('CIB Prepaid', 0, { type: 'prepaid_card', last4: '3344', opening_at: dayAgo() })])
  const logs = [await heldTopUp(user.id, 500, '3344'), await heldTopUp(user.id, 300, '3344'), await heldTopUp(user.id, 200, '3344'), await heldTopUp(user.id, 100, '3344')]
  await page.reload({ waitUntil: 'domcontentloaded' })
  expect(await netWorth(page)).toBe(2000)
  const legOf = async (log: any) => (await serverRows('expenses', user.id, `sms_log_id=eq.${log.id}&deleted_at=is.null`, (r) => r.length === 1))[0]

  await test.step('"My account" (CIB): a transfer CIB -> card, net worth unchanged', async () => {
    await answer(page, '500', /^My account/, async (sheet) => {
      // The only other account holding money is offered first; the picker shows it.
      await expect(sheet).toContainText('CIB')
      await expect(sheet.getByRole('button', { name: 'Save top up' })).toBeEnabled()
    })
    const leg = await legOf(logs[0])
    expect(leg).toMatchObject({ payment_method_id: cib.id, to_payment_method_id: card.id, amount: 500, category: 'Top up' })
    await pulledNetWorth(page, 2000)
  })

  await test.step('"Cash" with 1,000 on hand now: Cash starts at 1,000 after the load, the leg comes from Cash', async () => {
    await answer(page, '300', /^Cash/, async (sheet) => {
      const ask = sheet.getByRole('textbox', { name: 'How much cash do you have now?' })
      if (await ask.isVisible().catch(() => false)) await ask.fill('1000')
    })
    const leg = await legOf(logs[1])
    expect(leg.to_payment_method_id).toBe(card.id)
    const [cash] = await serverNow('payment_methods', user.id, `id=eq.${leg.payment_method_id}`)
    expect(cash).toMatchObject({ type: 'cash', opening_balance: 1000 })
    // CIB 1,500 + card 800 + Cash 1,000 (counted after the load)
    await pulledNetWorth(page, 3300)
  })

  await test.step('"Somewhere else": new money on the card, not income', async () => {
    await answer(page, '200', /^Somewhere else/)
    const leg = await legOf(logs[2])
    expect(leg).toMatchObject({ payment_method_id: null, to_payment_method_id: card.id, amount: 200 })
    expect(await serverNow('income_events', user.id, `sms_log_id=eq.${logs[2].id}`)).toHaveLength(0)
    await pulledNetWorth(page, 3500)
  })

  await test.step('"It was income": an income event on the card, no transfer leg', async () => {
    await answer(page, '100', /^It was income/)
    const [inc] = await serverRows('income_events', user.id, `sms_log_id=eq.${logs[3].id}`, (r) => r.length === 1)
    expect(Number(inc.amount)).toBe(100)
    expect(await serverNow('expenses', user.id, `sms_log_id=eq.${logs[3].id}&deleted_at=is.null`)).toHaveLength(0)
    await pulledNetWorth(page, 3600)
  })

  const left = await serverNow('sms_parse_log', user.id, `id=in.(${logs.map((l) => l.id).join(',')})&awaiting_confirmation=eq.true`)
  expect(left, 'every held top-up answered').toHaveLength(0)
})

/** A CIB with no number (the merge target) and a provisional "CIB ••5521" a bank message made, with one expense on it. */
async function seedMergeCase(page: Page, userId: string) {
  const [target] = await seed(page, userId, 'payment_methods', [bank('CIB', 2000, { opening_at: dayAgo() })])
  const [prov] = await seed(page, userId, 'payment_methods', [bank('CIB', 0, { opening_balance: null, opening_at: null, last4: '5521', provisional: true })])
  const day = new Date().toISOString().slice(0, 10)
  const [exp] = await seed(page, userId, 'expenses', [{ id: randomUUID(), amount: 150, currency: 'EGP', description: 'QA merge coffee', category: 'Food', expense_date: day, payment_method_id: prov.id }])
  return { target, prov, exp }
}
const mergeRow = (page: Page) => page.locator('main').getByRole('button', { name: /^Is CIB ••5521 your CIB\?/ })

test('T2 merge prompt: Yes merges the provisional account and its transaction; Undo puts both back', async ({ page, user }) => {
  const { target, prov, exp } = await seedMergeCase(page, user.id)
  await goto(page, '/accounts')
  await expect(mergeRow(page)).toBeVisible()
  await expect(mergeRow(page)).toContainText('1 transaction waiting')
  await mergeRow(page).click()
  const sheet = dialog(page, /^Is this your CIB account/)
  await expect(sheet.getByText('1 transaction moves to CIB')).toBeVisible()
  await sheet.getByRole('button', { name: "Yes, it's CIB" }).click()
  await expect(page.getByText('Merged into CIB')).toBeVisible()
  await serverRows('expenses', user.id, `id=eq.${exp.id}`, (r) => r[0]?.payment_method_id === target.id)
  // The store deletes the provisional row, or closes it when something still points at it (removePaymentMethod).
  const [gone] = await serverRows('payment_methods', user.id, `id=eq.${prov.id}`, (r) => r.length === 0 || !!r[0].deleted_at || !!r[0].closed_at, 60_000)
  test.info().annotations.push({ type: 'evidence', description: `provisional after Yes: ${gone ? JSON.stringify({ deleted_at: gone.deleted_at, closed_at: gone.closed_at }) : 'row removed'}` })
  const [t] = await serverRows('payment_methods', user.id, `id=eq.${target.id}`, (r) => r[0]?.last4 === '5521' || (r[0]?.last4_aliases ?? []).includes('5521'))
  expect(t.provisional).toBe(false)
  await expect(mergeRow(page)).toHaveCount(0)

  // WS3-QA-1 (found on #69): Yes closes the provisional row on the server instead of deleting it (it is still referenced
  // when the delete runs), so Undo's re-add of "CIB ••5521" is refused 409 payment_methods_provisional_identity and the
  // expense's move back fails its foreign key: the device and the server disagree from then on.
  knownBug('WS3-QA-1', 'merge Undo re-add refused 409 provisional_identity; the transaction stays on CIB on the server')
  await test.step('Undo: a provisional CIB ••5521 comes back (a new row), its transaction moves back, CIB forgets the number', async () => {
    await page.getByRole('button', { name: 'Undo' }).click()
    const [e] = await serverRows('expenses', user.id, `id=eq.${exp.id}`, (r) => !!r[0] && r[0].payment_method_id !== target.id)
    const [back] = await serverRows('payment_methods', user.id, `id=eq.${e.payment_method_id}`, (r) => r.length === 1)
    expect(back).toMatchObject({ provisional: true, last4: '5521', deleted_at: null, closed_at: null })
    await serverRows('payment_methods', user.id, `id=eq.${target.id}`, (r) => r[0]?.last4 !== '5521' && !(r[0]?.last4_aliases ?? []).includes('5521'))
    await expect(mergeRow(page)).toBeVisible()
  })
})

test('T3 merge prompt: No keeps it as its own account and stops asking', async ({ page, user }) => {
  const { target, prov, exp } = await seedMergeCase(page, user.id)
  await goto(page, '/accounts')
  await mergeRow(page).click()
  await dialog(page, /^Is this your CIB account/).getByRole('button', { name: "No, it's a different account" }).click()
  await expect(page.getByText('Kept as its own account')).toBeVisible()
  await serverRows('payment_methods', user.id, `id=eq.${prov.id}`, (r) => r[0]?.provisional === false && !r[0].deleted_at)
  expect((await serverNow('expenses', user.id, `id=eq.${exp.id}`))[0].payment_method_id).toBe(prov.id)
  expect((await serverNow('payment_methods', user.id, `id=eq.${target.id}`))[0].last4).toBeNull()
  await page.reload({ waitUntil: 'domcontentloaded' })
  await goto(page, '/accounts')
  await expect(page.locator('main').getByRole('button', { name: /^CIB, 2 accounts/ })).toBeVisible()
  await expect(mergeRow(page)).toHaveCount(0)
})
