/* eslint-disable @typescript-eslint/no-explicit-any -- test code reads untyped store and PostgREST JSON */
// Shared steps for the onboarding campaign specs (onb-*.spec.ts). English selectors only (discovery section 7).
import type { Page } from '@playwright/test'
import { env } from '../../lib/env'
import { localState, localWait } from '../../lib/fixtures'
import { serverRows } from '../../lib/server'
import { blur } from '../../lib/ui'
import { expect } from './guard'

export type Goal = 'see' | 'runout' | 'save' | 'debt' | 'budget'
export type StepName = 'about' | 'goals' | 'accounts' | 'income' | 'budget'

export const GOAL_LABEL: Record<Goal, string> = {
  see: 'See where my money goes',
  runout: 'Stop running out before payday',
  save: 'Save for something',
  debt: 'Get out of debt',
  budget: 'Build a budget that fits my life',
}
export const GOAL_PRIORITY: Record<Goal, string[]> = { see: [], runout: ['safety'], save: ['goals'], debt: ['debt'], budget: [] }
export const prioritiesOf = (goals: Goal[]): string[] => [...new Set(goals.flatMap((g) => GOAL_PRIORITY[g]))]

export const ALL_GOALS: Goal[] = ['see', 'runout', 'save', 'debt', 'budget']
/** The 16 goal classes: none, 5 singles, 10 pairs. */
export const GOAL_CLASSES: Goal[][] = [
  [],
  ...ALL_GOALS.map((g) => [g]),
  ...ALL_GOALS.flatMap((a, i) => ALL_GOALS.slice(i + 1).map((b) => [a, b])),
]

const HEADING: Record<StepName, string | RegExp> = {
  about: /What should I call you/,
  goals: /What brings you here/,
  accounts: 'Where does your money live?',
  income: 'When does your money arrive?',
  budget: 'Want me to build your budget now\\?',
}
export const COUNTRY_LABEL = { EG: 'Egypt', AE: 'UAE', SA: 'Saudi Arabia', OTHER: 'Other' } as const
export type Country = keyof typeof COUNTRY_LABEL

export const stepBar = (page: Page) => page.getByRole('img', { name: /^Step \d+ of \d+$/ })
export const nameBox = (page: Page) => page.getByRole('textbox', { name: 'Your name' })
export const cont = (page: Page) => page.getByRole('button', { name: 'Continue', exact: true })
export const backBtn = (page: Page) => page.getByRole('button', { name: 'Back', exact: true })
export const skipBtn = (page: Page) => page.getByRole('button', { name: 'Skip', exact: true })
export const mainText = async (page: Page) => ((await page.locator('main').innerText().catch(() => '')) ?? '').replace(/\s+/g, ' ')

export async function expectStep(page: Page, step: StepName) {
  const h = HEADING[step]
  await expect(page.getByRole('heading', { name: typeof h === 'string' ? new RegExp(h) : h })).toBeVisible({ timeout: 30_000 })
}

/** The journey record on the persisted store (undefined until the journey has begun). */
export const onbRecord = (page: Page): Promise<any> => localWait(page, (s) => s.profile?.financialProfile?.onboarding)

/**
 * Fresh account lands on /start step 1. Waits until the journey record has synced to the server so a first-pull
 * reset to step 1 (seen once, see a-onboarding.spec.ts) cannot race the test.
 */
export async function startJourney(page: Page, userId: string) {
  await expect(page).toHaveURL(/\/start$/, { timeout: 90_000 })
  await expectStep(page, 'about')
  await serverRows('profiles', userId, 'select=financial_profile', (r) => !!r[0]?.financial_profile?.onboarding)
}

/** Server copy of the profile (only the columns the onboarding writes). */
export const serverProfile = (userId: string, ok: (p: any) => boolean = () => true) =>
  serverRows('profiles', userId, 'select=name,country,base_currency,financial_profile', (r) => r.length === 1 && ok(r[0])).then((r) => r[0] as any)
export const serverIncome = (userId: string, ok: (r: any[]) => boolean = () => true) =>
  serverRows('income_sources', userId, 'select=name,amount,currency,day_of_month,payday_days,is_recurring&deleted_at=is.null', ok)
export const serverMethods = (userId: string, ok: (r: any[]) => boolean = () => true) =>
  serverRows('payment_methods', userId, 'select=name,type,currency,opening_balance&deleted_at=is.null&parent_id=is.null&order=created_at.asc', ok)

/** Service-role write to the fixture user's own profile row (cross-device simulation). */
export async function patchProfile(userId: string, data: Record<string, unknown>) {
  const key = env('SUPABASE_SECRET_KEY')
  const r = await fetch(`${env('NEXT_PUBLIC_SUPABASE_URL')}/rest/v1/profiles?id=eq.${userId}`, {
    method: 'PATCH',
    headers: { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json', Prefer: 'return=minimal' },
    body: JSON.stringify(data),
  })
  expect(r.status, 'profile patch').toBeLessThan(300)
}

/** Records every funnel event the page posts to /api/analytics/onboarding. */
export function watchEvents(page: Page) {
  const events: { type: string; meta?: Record<string, unknown> }[] = []
  page.on('request', (r) => {
    if (r.method() !== 'POST' || !r.url().includes('/api/analytics/onboarding')) return
    try { events.push(JSON.parse(r.postData() ?? '{}')) } catch { /* not JSON */ }
  })
  return events
}

// ---------- step 1 ----------
export async function fillAbout(page: Page, o: { name?: string; country?: Country; other?: string } = {}) {
  if (o.name !== undefined) await nameBox(page).fill(o.name)
  if (o.country) await page.getByRole('button', { name: COUNTRY_LABEL[o.country], exact: true }).click()
  if (o.other) await page.getByRole('button', { name: o.other, exact: true }).click()
}

// ---------- step 2 ----------
const goalBtn = (page: Page, g: Goal) => page.getByRole('button', { name: GOAL_LABEL[g] })
/** Makes the pressed set exactly `want`, picking in the given order (a third pick drops the oldest, so deselect first). */
export async function setGoals(page: Page, want: Goal[]) {
  for (const g of ALL_GOALS) if ((await goalBtn(page, g).getAttribute('aria-pressed')) === 'true') await goalBtn(page, g).click()
  for (const g of want) await goalBtn(page, g).click()
  for (const g of ALL_GOALS) await expect(goalBtn(page, g)).toHaveAttribute('aria-pressed', want.slice(-2).includes(g) ? 'true' : 'false')
}
export const pressedGoals = async (page: Page): Promise<Goal[]> => {
  const out: Goal[] = []
  for (const g of ALL_GOALS) if ((await goalBtn(page, g).getAttribute('aria-pressed')) === 'true') out.push(g)
  return out
}

// ---------- step 3 ----------
export interface Acct { kind: 'cash' | 'bank' | 'wallet'; balance: number | string; provider?: RegExp | 'first'; currency?: string }
const CURRENCY_NAME: Record<string, string> = { USD: 'US Dollar', EUR: 'Euro', GBP: 'British Pound', SAR: 'Saudi Riyal', AED: 'UAE Dirham' }
const CHIP = { cash: 'Cash', bank: 'Bank account', wallet: 'Wallet' } as const

/** Opens the add-account sheet from the step-3 chip and saves one account. */
export async function addAcct(page: Page, a: Acct, opts: { doubleClickSave?: boolean } = {}) {
  await page.getByRole('button', { name: CHIP[a.kind], exact: true }).click()
  const d = page.getByRole('dialog', { name: /^(Add an account|Cash on hand)$/ })
  await d.waitFor()
  if (a.kind !== 'cash') {
    const label = a.kind === 'bank' ? 'Bank' : 'Wallet'
    const radio = d.getByRole('radio', { name: label, exact: true })
    if ((await radio.count()) && (await radio.getAttribute('aria-checked')) !== 'true') await radio.click()
    await d.getByRole('button', { name: new RegExp(`^${label} `) }).click()
    const picker = page.getByRole('dialog', { name: 'Choose provider' })
    const want = a.provider ?? (a.kind === 'bank' ? /^QNB Alahli/ : 'first')
    await (want === 'first' ? picker.getByRole('radio').first() : picker.getByRole('radio', { name: want }).first()).click()
    await expect(picker).toBeHidden()
    // AmountHero unit button is aria-label "Currency, EGP" and opens the shared CurrencySheet: a search box
    // ("Search currency") over rows that are buttons named by currency name (aria-pressed), so search by code and take the first hit.
    if (a.currency) {
      await d.getByRole('button', { name: /^Currency, [A-Z]{3}$/ }).click()
      await page.getByRole('searchbox', { name: 'Search currency' }).fill(a.currency)
      await page.getByRole('button', { name: new RegExp(`\\b${a.currency}\\b|${CURRENCY_NAME[a.currency] ?? a.currency}`) }).first().click()
    }
  }
  await d.getByRole('textbox', { name: 'Balance today' }).fill(String(a.balance))
  await blur(page)
  const add = d.getByRole('button', { name: 'Add account', exact: true })
  if (opts.doubleClickSave) await add.dblclick().catch(() => undefined)
  else await add.click()
  await expect(d).toBeHidden()
}

/** Reads "Starting point 1,400 EGP" off the accounts reveal. */
export async function accountsReveal(page: Page): Promise<{ total: number; text: string }> {
  await expect(page.locator('main')).toContainText('Starting point', { timeout: 30_000 })
  const text = await mainText(page)
  const m = text.match(/Starting point\s*(-?[\d,]+)\s*[A-Z]{3}/)
  expect(m, `accounts reveal number in: ${text.slice(0, 200)}`).not.toBeNull()
  return { total: Number(m![1].replace(/,/g, '')), text }
}

// ---------- step 4 ----------
export interface Income { amount: string | number; day?: 1 | 15 | 25 | 28; custom?: string; varies?: boolean }
export const customDay = (page: Page) => page.getByRole('textbox', { name: 'Other', exact: true })
export async function fillIncome(page: Page, i: Income) {
  await page.getByRole('textbox', { name: 'Take-home pay each month' }).fill(String(i.amount))
  await blur(page)
  if (i.day) await page.getByRole('button', { name: String(i.day), exact: true }).click()
  if (i.custom !== undefined) await customDay(page).fill(i.custom)
  if (i.varies) await page.getByRole('radio', { name: 'It varies' }).click()
}
/** Reads "<n> days to payday" and "<per day> EGP a day" off the income reveal. */
export async function incomeReveal(page: Page): Promise<{ days: number; perDay: number | null; text: string }> {
  await expect(page.locator('main')).toContainText(/days? to payday/, { timeout: 30_000 })
  const text = await mainText(page)
  const d = text.match(/(\d+) days? to payday/)
  const p = text.match(/([\d,]+)\s*[A-Z]{3} a day/)
  return { days: Number(d![1]), perDay: p ? Number(p[1].replace(/,/g, '')) : null, text }
}
/** Days from today to the next payday, same rule as the app (today counts; a short month clamps to its last day). */
export const expectedDays = (page: Page, day: number): Promise<number> =>
  page.evaluate((d) => {
    const t = new Date(); t.setHours(0, 0, 0, 0)
    const inMonth = (y: number, m: number, dd: number) => new Date(y, m, Math.min(dd, new Date(y, m + 1, 0).getDate()))
    let p = inMonth(t.getFullYear(), t.getMonth(), d)
    if (p < t) p = inMonth(t.getFullYear(), t.getMonth() + 1, d)
    return Math.round((p.getTime() - t.getTime()) / 86_400_000)
  }, day)
export const dayOfMonthToday = (page: Page, plus = 0): Promise<number> =>
  page.evaluate((n) => { const t = new Date(); t.setDate(t.getDate() + n); return t.getDate() }, plus)

// ---------- composite ----------
export interface Path {
  name?: string
  country?: Country
  other?: string
  goals?: Goal[]
  accounts?: Acct[] | 'later'
  income?: Income | 'none'
}
/** Walks the web journey up to (and showing) `to`, filling each earlier step from `p`. */
export async function toStep(page: Page, userId: string, to: StepName, p: Path = {}) {
  await startJourney(page, userId)
  if (to === 'about') return
  await fillAbout(page, { name: p.name ?? 'Qa', country: p.country, other: p.other })
  await cont(page).click()
  await expectStep(page, 'goals')
  if (to === 'goals') {
    if (p.goals) await setGoals(page, p.goals)
    return
  }
  await setGoals(page, p.goals ?? [])
  await cont(page).click()
  await expectStep(page, 'accounts')
  if (to === 'accounts') return
  if (Array.isArray(p.accounts) && p.accounts.length) {
    for (const a of p.accounts) await addAcct(page, a)
    await cont(page).click()
    await accountsReveal(page)
    await cont(page).click()
  } else {
    await page.getByRole('button', { name: "I'll add balances later" }).click()
  }
  await expectStep(page, 'income')
  if (to === 'income') return
  if (p.income === 'none') await page.getByRole('button', { name: "I don't have regular income" }).click()
  else {
    await fillIncome(page, p.income ?? { amount: 5000, day: 25 })
    await cont(page).click()
    await incomeReveal(page)
    await cont(page).click()
  }
  await expectStep(page, 'budget')
}

export const store = (page: Page) => localState(page)
