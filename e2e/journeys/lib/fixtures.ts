/* eslint-disable @typescript-eslint/no-explicit-any, react-hooks/rules-of-hooks -- test code: untyped store/PostgREST JSON; Playwright fixtures call use() */
import { test as base, expect, type Page } from '@playwright/test'
import { PASSWORD, createConfirmedUser, deleteUser, makeStaff, qaEmail, removeStaff } from './admin'
import { forceFlags, installApiShim } from './apiShim'
import { env } from './env'

export interface QaUser { email: string; id: string }

/** Every journey gets its own synthetic account (created confirmed via the admin API, no email sent), signed in through the UI. */
export const test = base.extend<{ shim: void; user: QaUser; keepUser: boolean; onboarding: boolean; tour: boolean; planner: boolean }>({
  keepUser: [false, { option: true }],
  onboarding: [false, { option: true }],
  /** The v2 guided tour (`onboarding_v2`) forced on; the v1 journey stays off so it never takes the screen. */
  tour: [false, { option: true }],
  /** The v3 Budget Builder (`planner_v3`) forced on. */
  planner: [false, { option: true }],
  shim: [async ({ context, onboarding, tour, planner }, use) => {
    await installApiShim(context)
    // Dev-only Next.js overlay badge sits on top of the bottom-left tab at phone width; hide it so clicks reach the app.
    await context.addInitScript(() => {
      const s = document.createElement('style'); s.textContent = 'nextjs-portal{display:none!important}'
      document.addEventListener('DOMContentLoaded', () => document.head.appendChild(s))
    })
    // Onboarding is a 10% rollout. Journeys that are not about onboarding switch it off so it never steals the screen.
    // QA_REAL_FLAGS=1: `planner_v3` and `onboarding_v2` come from the server for real (the user fixture makes the user staff);
    // only the onboarding journeys a spec does not test are still switched off here.
    if (process.env.QA_REAL_FLAGS) await forceFlags(context, tour ? { onboarding_v1: false } : { onboarding_v1: onboarding, onboarding_v2: false })
    else await forceFlags(context, { ...(tour ? { onboarding_v1: false, onboarding_v2: true } : { onboarding_v1: onboarding }), planner_v3: planner })
    await use()
  }, { auto: true }],
  user: async ({ page, context, keepUser, tour, planner }, use, info) => {
    const email = qaEmail(info.title.match(/^([A-Z][0-9]?)/)?.[1]?.toLowerCase() ?? 'j')
    const id = await createConfirmedUser(email)
    info.annotations.push({ type: 'qa-user', description: `${email} ${id}` })
    const staffId = process.env.QA_REAL_FLAGS && (tour || planner) ? await makeStaff(email, id) : null
    try {
      await signIn(page, email)
      await use({ email, id })
    } finally {
      if (staffId) await removeStaff(email, staffId)
    }
    if (keepUser || process.env.QA_KEEP_USERS) return
    // The open page keeps pushing writes; a delete that races them fails with a 500. Stop the app first, then retry.
    await context.close()
    let failure: unknown
    for (const waitMs of [0, 1000, 3000, 6000]) {
      await new Promise((r) => setTimeout(r, waitMs))
      failure = await deleteUser(email).then(() => undefined, (e) => e)
      if (!failure) return
    }
    throw new Error(`synthetic user ${email} (${id}) was not deleted, remove it by hand: ${failure}`)
  },
})
export { expect }

/** A deployed preview (QA_BASE not localhost): never type a password into the hosted page (CLAUDE.md, preview rule 3). */
export const HOSTED = !/^https?:\/\/(localhost|127\.0\.0\.1)(:|\/|$)/.test(process.env.QA_BASE ?? 'http://localhost:3100')

/** Hosted runs: sign in through the auth API and let @supabase/ssr write its own auth cookies into the context. */
async function signInWithCookie(page: Page, email: string, password: string) {
  const base = process.env.QA_BASE as string
  const { createServerClient } = await import('@supabase/ssr')
  const jar: { name: string; value: string }[] = []
  const sb = createServerClient(env('NEXT_PUBLIC_SUPABASE_URL'), env('NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY'), { cookies: { getAll: () => [], setAll: (list) => { for (const c of list) jar.push(c) } } })
  const { error } = await sb.auth.signInWithPassword({ email, password })
  if (error || !jar.length) throw new Error(`cookie sign-in failed: ${error?.message ?? 'no cookies written'}`)
  await page.context().addCookies(jar.filter((c) => c.value).map((c) => ({ name: c.name, value: c.value, url: base, sameSite: 'Lax' as const, secure: base.startsWith('https') })))
  await page.goto('/flow', { waitUntil: 'domcontentloaded' })
  await expect(page.getByRole('button', { name: /^Profile menu/ }).or(page.getByRole('heading', { name: /What should I call you/ })).or(page.getByRole('button', { name: "I'll explore on my own" })).first()).toBeVisible({ timeout: 90_000 })
  await waitSynced(page)
  // The auth session is written to storage asynchronously; give it a beat before the first full navigation.
  await page.waitForTimeout(1500)
}

export async function signIn(page: Page, email: string, password = PASSWORD) {
  if (HOSTED) return signInWithCookie(page, email, password)
  await page.goto('/flow', { waitUntil: 'domcontentloaded' })
  // The dev server sometimes serves a blank first paint while it compiles (or after it restarts on its memory threshold); reload once.
  if (!(await page.getByRole('textbox', { name: 'Email' }).isVisible({ timeout: 30_000 }).catch(() => false))) await page.reload({ waitUntil: 'domcontentloaded' })
  await page.getByRole('textbox', { name: 'Email' }).fill(email, { timeout: 60_000 })
  await page.getByRole('button', { name: 'Continue', exact: true }).click()
  await page.getByRole('textbox', { name: 'Password' }).fill(password)
  await page.getByRole('button', { name: 'Sign me in' }).click()
  // New accounts may be sent to the onboarding journey (/start), which has no tab bar.
  await expect(page.getByRole('button', { name: /^Profile menu/ }).or(page.getByRole('heading', { name: /What should I call you/ }))).toBeVisible({ timeout: 60_000 })
  await waitSynced(page)
}

/** The first server pull has finished (the store holds this account's profile). */
export async function waitSynced(page: Page) {
  await expect.poll(async () => (await localState(page))?.profile?.id ?? null, { timeout: 60_000 }).not.toBeNull()
}

/** The persisted finance store (`localStorage['buddget-storage']`). */
export async function localState(page: Page): Promise<any> {
  return page.evaluate(() => {
    const raw = localStorage.getItem('buddget-storage')
    return raw ? JSON.parse(raw).state : null
  })
}

/** Parses "1,400.00 EGP", "E£ 1,000", "-15,220" etc. */
export function money(text: string | null | undefined): number {
  const m = (text ?? '').replace(/[−–]/g, '-').match(/-?\s?[\d,]+(\.\d+)?/)
  if (!m) return NaN
  return Number(m[0].replace(/[\s,]/g, ''))
}

/** Number shown next to a label (hero tiles render the label and value as siblings under one parent). */
export async function tile(page: Page, label: string, scope = page.locator('main')): Promise<number> {
  // WS3 hero (PR #65): Accounts' "Available now" is now "Free to spend", a button whose name carries the exact amount.
  if (label === 'Available now' || label === 'Free to spend') return freeToSpend(page, scope)
  const lab = scope.getByText(label, { exact: true }).first()
  await lab.waitFor()
  const txt = await lab.evaluate((el, label) => {
    let n: HTMLElement | null = el as HTMLElement
    for (let i = 0; i < 4 && n; i++) {
      const rest = (n.textContent ?? '').replace(label, '')
      if (/\d/.test(rest)) return rest
      n = n.parentElement
    }
    return ''
  }, label)
  return money(txt)
}

export async function goto(page: Page, path: string) {
  await page.goto(path, { waitUntil: 'domcontentloaded' })
  await expect(page.getByRole('button', { name: /^(Profile menu|Back to Flow)/ }).first()).toBeVisible({ timeout: 60_000 })
}

/** Waits until `pick(localState)` returns something truthy (the store persists on a short debounce) and returns it. */
export async function localWait<T>(page: Page, pick: (s: any) => T, timeout = 15_000): Promise<NonNullable<T>> {
  let out: T | undefined
  await expect.poll(async () => { const s = await localState(page); out = s ? pick(s) : undefined; return !!out }, { timeout }).toBe(true)
  return out as NonNullable<T>
}

/**
 * Known defect: everything before this call must pass (setup, UI, local store); from here on the test is expected
 * to fail on the defect's own assertion. A broken setup therefore still shows red instead of a false "expected failure".
 */
export function knownBug(id: string, why: string) {
  test.info().annotations.push({ type: 'known-bug', description: `${id}: ${why}` })
  test.fail(true, `${id}: ${why}`)
}

/** The app's tab bar (phone) or sidebar (desktop): the navigation landmark that links to Flow. */
export const appNav = (page: Page) => page.getByRole('navigation').filter({ has: page.getByRole('link', { name: 'Accounts', exact: true }) }).first()

/** WS3 hero (PR #65): the figure is a button named "Net worth, 5,000 EGP" (tap swaps in the exact amount). */
export async function netWorth(page: Page): Promise<number> {
  if (!/\/accounts(\?|$)/.test(page.url())) await goto(page, '/accounts')
  const b = page.locator('main').getByRole('button', { name: /^Net worth, / }).first()
  await b.waitFor()
  return money(((await b.getAttribute('aria-label')) ?? '').replace(/^Net worth,/, ''))
}

/** WS3 hero: "Free to spend, 400 EGP" (Accounts) as a button; the name always holds the exact amount. */
export async function freeToSpend(page: Page, scope = page.locator('main')): Promise<number> {
  const b = scope.getByRole('button', { name: /^Free to spend, / }).first()
  await b.waitFor()
  return money(((await b.getAttribute('aria-label')) ?? '').replace(/^Free to spend,/, ''))
}

/** Light touch: Flow's hero shows money in as "↓ 3,000 in" or "+5,000 in" (no "Money in" tile). */
export async function moneyIn(page: Page): Promise<number> {
  if (!/\/flow(\?|$)/.test(page.url())) await goto(page, '/flow')
  let txt = ''
  await expect.poll(async () => {
    txt = await page.locator('main').evaluate((m) => {
      for (const el of Array.from(m.querySelectorAll('*'))) {
        const t = (el.textContent ?? '').replace(/\s+/g, ' ').trim()
        if (/^[↓+]?\s*[\d,.]+\s*in$/.test(t)) return t
      }
      return ''
    })
    return txt
  }, { timeout: 30_000, message: 'Flow hero "… in" figure' }).not.toBe('')
  return money(txt.replace(/[↓+]/g, ''))
}

/** WS3 Accounts hero: the note "1,000 set aside" is a button (it opens the set-aside list); no button means 0. */
export async function setAside(page: Page): Promise<number> {
  if (!/\/accounts(\?|$)/.test(page.url())) await goto(page, '/accounts')
  await page.locator('main').getByRole('button', { name: /^Free to spend, / }).first().waitFor()
  const note = page.locator('main').getByRole('button', { name: /^[\d,.]+ set aside$/ }).first()
  return (await note.count()) ? money(await note.getAttribute('aria-label') ?? await note.textContent()) : 0
}

/**
 * What the tracked accounts hold. The light-touch hero no longer has an "In accounts" tile: it shows what is free
 * ("Available now") and what is set aside, and the accounts hold the two together.
 */
export async function inAccounts(page: Page): Promise<number> {
  if (!/\/accounts(\?|$)/.test(page.url())) await goto(page, '/accounts')
  return (await freeToSpend(page)) + (await setAside(page))
}
