/* eslint-disable @typescript-eslint/no-explicit-any -- test code reads untyped store and PostgREST JSON */
// Shared steps for the onboarding campaign specs (onb-*.spec.ts). English selectors only (discovery section 7).
import type { Locator, Page } from '@playwright/test'
import { PASSWORD } from '../../lib/admin'
import { env } from '../../lib/env'
import { localState, localWait } from '../../lib/fixtures'
import { serverRows } from '../../lib/server'
import { blur } from '../../lib/ui'
import { expect, test } from './guard'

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
  serverRows('payment_methods', userId, 'select=id,name,type,currency,opening_balance&deleted_at=is.null&parent_id=is.null&order=created_at.asc', ok)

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
export async function addAcct(page: Page, a: Acct, opts: { doubleClickSave?: boolean; save?: (add: Locator) => Promise<void> } = {}) {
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
  if (opts.save) await opts.save(add)
  else if (opts.doubleClickSave) await add.dblclick().catch(() => undefined)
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

/** Pins today's behaviour of a defect: the caller asserts what happens now; this records why it is a known bug (never test.fail). */
export const knownBug = (id: string, why: string) => test.info().annotations.push({ type: 'known-bug', description: `${id}: ${why}` })
export const note = (type: string, description: string) => test.info().annotations.push({ type, description })

// ---------- simulated native shell (web layer only: Native verification required) ----------
// Same pattern as round2/ios-sms-settings.spec.ts: a fake WKWebView (iOS) or androidBridge (Android) makes
// Capacitor.isNativePlatform() true, and window.Capacitor.nativePromise answers the plugins the onboarding calls.
export type NativePlatform = 'ios' | 'android'
export interface NativeOpts {
  /** This phone's SMS bridge facts (getStatus) and the OS answer to the SMS permission. */
  sms?: { enabled?: boolean; setupCompleted?: boolean; permission?: boolean }
  /** The OS dialog's answer when requestPermissions asks, or a plugin that rejects. */
  push?: 'granted' | 'denied' | 'reject'
  /** OS push state at start-up, before anything asks: 'prompt' (fresh install, iOS / Android 13+; the default), or already
   *  'granted' (Android 12 and lower, or allowed earlier) / 'denied'. When granted or denied, requestPermissions returns it without a dialog. */
  pushInitial?: 'prompt' | 'granted' | 'denied'
  osVersion?: string
}
const SMS_METHODS = ['checkPermission', 'requestPermission', 'saveToken', 'setEnabled', 'setSetupCompleted', 'setForwardMode', 'clearCredentials', 'clearState', 'setDeviceSecret', 'getDeviceSecret', 'removeDeviceSecret', 'setSecureItem', 'getSecureItem', 'removeSecureItem', 'getStatus', 'healthCheck', 'peekPendingQueue', 'removePending', 'getOsVersion']
const PUSH_METHODS = ['requestPermissions', 'checkPermissions', 'register', 'unregister', 'getDeliveredNotifications', 'removeAllDeliveredNotifications', 'createChannel', 'listChannels']

/**
 * The native app keeps its session in localStorage (src/lib/supabase/client.ts), not in cookies. The fixture's synthetic
 * user gets one through the auth API (no email, nothing typed into a page), as round2's iPhone spec does.
 */
export async function nativeSession(email: string) {
  const url = env('NEXT_PUBLIC_SUPABASE_URL')
  const r = await fetch(`${url}/auth/v1/token?grant_type=password`, {
    method: 'POST',
    headers: { apikey: env('NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY'), 'content-type': 'application/json' },
    body: JSON.stringify({ email, password: PASSWORD }),
  })
  expect(r.status, 'auth API session for the simulated app').toBe(200)
  const session = (await r.json()) as Record<string, any>
  session.expires_at ??= Math.floor(Date.now() / 1000) + Number(session.expires_in ?? 3600)
  return { session, storageKey: `sb-${new URL(url).hostname.split('.')[0]}-auth-token` }
}

/** Reopens `path` in this page as the iOS or Android app. The fake bridge stays for every later load of this page only. */
export async function asNative(page: Page, platform: NativePlatform, email: string, o: NativeOpts = {}, path = '/start') {
  const { session, storageKey } = await nativeSession(email)
  await page.addInitScript(
    ({ platform, o, smsMethods, pushMethods, session, storageKey }) => {
      const w = window as any
      w.__native = {
        calls: [] as string[],
        push: o.push ?? 'granted',
        pushInitial: o.pushInitial ?? 'prompt',
        pushAsked: false, // resets on every page load (init script): no test reloads after answering the dialog
        sms: { tokenSaved: false, tokenUserId: '', enabled: !!o.sms?.enabled, setupCompleted: !!o.sms?.setupCompleted, wired: !!o.sms?.setupCompleted, permission: o.sms?.permission ?? true },
      }
      if (platform === 'ios') w.webkit = { messageHandlers: { bridge: { postMessage() {} } } }
      else w.androidBridge = { postMessage() {} }
      const header = (name: string, methods: string[]) => ({
        name,
        methods: [...methods.map((m) => ({ name: m, rtype: 'promise' })), { name: 'addListener', rtype: 'callback' }, { name: 'removeListener', rtype: 'promise' }, { name: 'removeAllListeners', rtype: 'promise' }],
      })
      w.Capacitor = {
        PluginHeaders: [header('SmsCapacitorPlugin', smsMethods), header('PushNotifications', pushMethods)],
        nativeCallback: () => `qa-${Math.random().toString(36).slice(2)}`,
        nativePromise: async (plugin: string, method: string, options: any) => {
          const n = w.__native
          n.calls.push(`${plugin}.${method}`)
          if (plugin === 'PushNotifications') {
            if (method === 'requestPermissions' || method === 'checkPermissions') {
              if (n.push === 'reject') throw new Error('qa: push plugin rejected')
              if (n.pushInitial !== 'prompt') return { receive: n.pushInitial } // settled before this run: no dialog
              // A fresh install: the OS answers 'prompt' until the person has answered its dialog (requestPermissions).
              if (method === 'checkPermissions' && !n.pushAsked) return { receive: 'prompt' }
              n.pushAsked = true
              return { receive: n.push === 'granted' ? 'granted' : 'denied' }
            }
            return {}
          }
          if (plugin !== 'SmsCapacitorPlugin') return {}
          if (method === 'getStatus') return { ...n.sms }
          if (method === 'getOsVersion') return { version: o.osVersion ?? '18.2' }
          if (method === 'checkPermission' || method === 'requestPermission') return { granted: n.sms.permission }
          if (method === 'saveToken') { n.sms.tokenSaved = true; n.sms.tokenUserId = options?.userId ?? '' }
          if (method === 'setEnabled') n.sms.enabled = !!options?.enabled
          if (method === 'setSetupCompleted') n.sms.setupCompleted = !!options?.completed
          if (method === 'peekPendingQueue') return { items: [] }
          if (method === 'healthCheck') return { ok: true }
          return { value: null, secret: null }
        },
      }
      if (!localStorage.getItem(storageKey)) localStorage.setItem(storageKey, JSON.stringify(session))
    },
    { platform, o, smsMethods: SMS_METHODS, pushMethods: PUSH_METHODS, session, storageKey },
  )
  await page.goto(path, { waitUntil: 'domcontentloaded' })
  await expect.poll(() => page.evaluate(() => (window as any).Capacitor?.isNativePlatform?.() ?? false), { timeout: 30_000, message: 'simulated native shell' }).toBe(true)
}
export const nativeCalls = (page: Page): Promise<string[]> => page.evaluate(() => (window as any).__native?.calls ?? [])

/** A finger from the leading screen edge across the page (the iOS back swipe, EdgeSwipeBack.tsx), as real touch events. */
export async function edgeSwipe(page: Page, rtl = false) {
  const width = page.viewportSize()?.width ?? 390
  const y = 300
  const x0 = rtl ? width - 4 : 4
  const pt = (dx: number) => [{ x: x0 + (rtl ? -dx : dx), y, id: 1 }]
  const cdp = await page.context().newCDPSession(page)
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: pt(0) })
  for (const dx of [15, 40, 80, 120, 160]) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: pt(dx) })
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
  await cdp.detach()
}
