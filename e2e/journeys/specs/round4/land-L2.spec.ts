/* eslint-disable @typescript-eslint/no-explicit-any, no-empty-pattern -- test code reads untyped store and PostgREST JSON; fixture fn */
// L2 landing lane (QA sweep 2026-12-01): persona P4, Arabic from step 1 (onb-7 A1), Egypt, Arabic-digit amounts, Build my budget,
// Studio to Activate, then every signed-in surface in Arabic on three layers (UI text, store, server), reload, back, cold sign-in.
// The Studio walk helpers are English-only, so the Studio questions are answered after toggling the language to English in
// Settings; the language is toggled back to Arabic before the surface checks. Soft checks; values logged as `L2 {json}` lines.
import type { BrowserContext, Page } from '@playwright/test'
import { blur } from '../../lib/ui'
import { expect, test } from './guard'
import { serverIncome, serverMethods, serverProfile, startJourney } from './onb-helpers'
import { PERSONAS, activateBtn, aiMode, openStudio, checkAllFlagged, latestPlan, planLines, resetAi, skipOpener, stuAi, walk } from './stu-helpers'
import { PASSWORD, rows } from '../../lib/admin'
import { forceFlags, installApiShim } from '../../lib/apiShim'
import { env } from '../../lib/env'
import { localState, localWait, waitSynced } from '../../lib/fixtures'
import { serverRows } from '../../lib/server'

const stu = aiMode()
test.use({ onboarding: true, ai: async ({}, provide) => { await provide(stuAi(stu)) } })
test.describe.configure({ mode: 'serial', timeout: 900_000 })
test.beforeEach(() => resetAi(stu))

const EVIDENCE = 'docs/qa/campaign-2026-12-01-45min/runs/evidence/L2'
const SURFACES: [string, string][] = [
  ['flow', '/flow'], ['budget', '/budget'], ['goals', '/goals'], ['subscriptions', '/subscriptions'], ['income', '/income'], ['paydays', '/paydays'],
  ['accounts', '/accounts'], ['debts', '/debts'], ['savings', '/savings'], ['insights', '/reports'], ['notifications', '/notifications'],
  ['profile', '/profile'], ['settings', '/settings'],
]
const NAME = 'مريم'
const CASH = 3000
const INCOME = 5000
const DAY = 25
const log = (o: Record<string, unknown>) => console.log('L2 ' + JSON.stringify(o))
const mainText = async (page: Page) => ((await page.locator('main').first().innerText({ timeout: 5000 }).catch(() => '')) ?? '').replace(/\s+/g, ' ')
const ARABIC = /[؀-ۿ]/
const cont = (page: Page) => page.getByRole('button', { name: 'متابعة', exact: true })

async function open(page: Page, path: string) {
  await page.goto(path, { waitUntil: 'domcontentloaded' })
  await expect(page.locator('main').first()).toBeVisible({ timeout: 60_000 })
  await page.waitForTimeout(3000)
}

async function setLang(page: Page, want: 'ar' | 'en') {
  await open(page, '/settings')
  const tile = page.getByRole('button', { name: /: (العربية|English)$/ }).first()
  await expect(tile).toBeVisible({ timeout: 30_000 })
  const label = (await tile.getAttribute('aria-label')) ?? ''
  if ((want === 'ar') !== label.endsWith('العربية')) await tile.click()
  await expect(page.locator('html')).toHaveAttribute('lang', want, { timeout: 15_000 })
}

async function uiCheck(page: Page, surface: string, plan: { rent: number | null }, phase: string) {
  const t = await mainText(page)
  const url = new URL(page.url()).pathname
  const soft = (ok: boolean, what: string) => expect.soft(ok, `P4 ${phase} ${surface}: ${what} | url ${url} | text ${t.slice(0, 300)}`).toBe(true)
  soft(t.length > 0, 'main renders')
  soft(ARABIC.test(t), 'Arabic copy on the page')
  soft(!/\bNaN\b|\bundefined\b|\bInfinity\b|\[object Object\]/.test(t), 'no NaN/undefined')
  soft(!/Something went wrong|Application error/i.test(t), 'no error boundary')
  soft(!/\b[a-z]+\.[a-z]+\.[a-zA-Z_.]+\b/.test(t.replace(/buddget\.app|dev\.buddget/g, '')), 'no raw translation keys')
  if (surface === 'flow') soft(!/Continue setup|أكمل الإعداد|متابعة الإعداد/i.test(t), 'no Continue setup card')
  if (surface === 'budget') {
    soft(!/Build your budget|ابنِ ميزانيتك/i.test(t), 'no Build-your-budget chooser after Activate')
    if (plan.rent) soft(t.includes(plan.rent.toLocaleString('en-US')), `rent ${plan.rent} shown`)
  }
  if (surface === 'paydays') soft(t.includes('5,000') || t.includes('٥٬٠٠٠'), 'income 5,000 shown')
  if (surface === 'accounts') soft(t.includes('3,000') || t.includes('٣٬٠٠٠'), 'cash 3,000 shown')
  if (surface === 'settings') { soft(t.includes(NAME), `name ${NAME} shown`); soft(t.includes('EGP'), 'EGP shown') }
  const latin = (t.match(/\b[A-Za-z]{4,}\b/g) ?? []).filter((w) => !/^(EGP|Buddgy|Buddget|Visa|Mastercard|Instapay)$/i.test(w))
  log({ persona: 'P4', phase, surface, url, len: t.length, latinWords: latin.slice(0, 25), text: t.slice(0, 700) })
  return t
}

async function storeCheck(page: Page, planId: string, phase: string) {
  const s = await localState(page)
  const inc = (s.incomeSources ?? []).filter((i: any) => !i.deletedAt)
  const pm = (s.paymentMethods ?? []).filter((m: any) => !m.deletedAt && !m.parentId)
  const out = {
    name: s.profile?.name, country: s.profile?.country, base: s.settings?.baseCurrency, lang: s.settings?.language,
    income: inc.map((i: any) => ({ amount: i.amount, day: i.dayOfMonth })), methods: pm.map((m: any) => ({ type: m.type, bal: m.openingBalance ?? m.balance ?? null, cur: m.currency })),
    activePlan: s.activeBudgetPlanId, goals: (s.goals ?? []).filter((g: any) => !g.deletedAt).length, subs: (s.subscriptions ?? []).filter((g: any) => !g.deletedAt).length,
    debts: (s.debts ?? []).filter((g: any) => !g.deletedAt).length, doneAt: !!s.profile?.financialProfile?.onboarding?.doneAt,
  }
  log({ persona: 'P4', layer: 'store', phase, ...out })
  const soft = (ok: boolean, what: string) => expect.soft(ok, `P4 store ${phase}: ${what} ${JSON.stringify(out)}`).toBe(true)
  soft(out.name === NAME, 'name'); soft(out.base === 'EGP', 'base'); soft(out.country === 'EG', 'country'); soft(out.lang === 'ar', 'language ar')
  soft(out.activePlan === planId, 'active plan'); soft(out.doneAt, 'doneAt')
  soft(inc.length === 1 && Number(inc[0].amount) === INCOME && inc[0].dayOfMonth === DAY, 'income 5000 on the 25th')
  soft(out.methods.filter((m: any) => m.type === 'cash').length === 1 && out.methods.some((m: any) => Number(m.bal) === CASH), 'one cash 3000')
}

async function serverCheck(userId: string, planId: string) {
  const prof = await serverProfile(userId)
  const inc = await serverIncome(userId)
  const pm = await serverMethods(userId)
  const act = (await rows('profiles', userId, 'select=active_budget_plan_id'))[0]
  const count = async (t: string) => (await rows(t, userId, 'select=id&deleted_at=is.null').catch(() => [] as any[])).length
  const out = {
    name: prof.name, country: prof.country, base: prof.base_currency, goalsPicked: prof.financial_profile?.onboarding?.goals,
    income: inc.map((i: any) => ({ amount: Number(i.amount), day: i.day_of_month })), methods: pm.map((m: any) => ({ type: m.type, bal: Number(m.opening_balance), cur: m.currency })),
    activePlan: act?.active_budget_plan_id, goals: await count('goals'), subs: await count('subscriptions'), debts: await count('debts'),
    lang: (await rows('user_settings', userId, 'select=language').catch(() => [] as any[]))[0]?.language ?? null,
  }
  log({ persona: 'P4', layer: 'server', ...out })
  const soft = (ok: boolean, what: string) => expect.soft(ok, `P4 server: ${what} ${JSON.stringify(out)}`).toBe(true)
  soft(out.name === NAME, 'name'); soft(out.base === 'EGP', 'base'); soft(out.country === 'EG', 'country'); soft(out.activePlan === planId, 'active plan')
  soft(out.income.length === 1 && out.income[0].amount === INCOME && out.income[0].day === DAY, 'income')
  soft(out.methods.length === 1 && out.methods[0].bal === CASH, 'one cash 3000')
}

async function coldContext(page: Page, email: string): Promise<{ ctx: BrowserContext; page: Page; hits: string[] }> {
  const browser = page.context().browser()!
  const base = process.env.QA_BASE as string
  const ctx = await browser.newContext({ baseURL: base, viewport: { width: 390, height: 844 }, hasTouch: true, timezoneId: 'Africa/Cairo' })
  const hits: string[] = []
  await ctx.route((u) => ['/auth/v1/otp', '/auth/v1/recover', '/auth/v1/signup', '/auth/v1/resend', '/auth/v1/magiclink'].some((x) => u.pathname.includes(x)), (r) => { hits.push(r.request().url()); return r.abort('blockedbyclient') })
  await ctx.route('**/api/budget/ai', (r) => r.fulfill({ status: 503, contentType: 'application/json', body: '{"error":"qa stub"}' }))
  await installApiShim(ctx)
  await forceFlags(ctx, { onboarding_v1: true })
  const { createServerClient } = await import('@supabase/ssr')
  const jar: { name: string; value: string }[] = []
  const sb = createServerClient(env('NEXT_PUBLIC_SUPABASE_URL'), env('NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY'), { cookies: { getAll: () => [], setAll: (l) => { for (const c of l) jar.push(c) } } })
  const { error } = await sb.auth.signInWithPassword({ email, password: PASSWORD })
  if (error || !jar.length) throw new Error(`cold sign-in failed: ${error?.message ?? 'no cookies'}`)
  await ctx.addCookies(jar.filter((c) => c.value).map((c) => ({ name: c.name, value: c.value, url: base, sameSite: 'Lax' as const, secure: true })))
  const p2 = await ctx.newPage()
  await p2.goto('/flow', { waitUntil: 'domcontentloaded' })
  await expect(p2.locator('main').first()).toBeVisible({ timeout: 90_000 })
  await waitSynced(p2)
  await p2.waitForTimeout(3000)
  return { ctx, page: p2, hits }
}

test.describe('L2 landing', () => {
  test('LP4 Arabic from step 1, Egypt, Arabic digits, Build my budget, Activate, lands on every surface', async ({ page, user }) => {
    // 1. Onboarding in Arabic via the real screens (onb-7 A1 path; payday the 25th).
    await startJourney(page, user.id)
    await page.getByRole('radio', { name: 'العربية' }).click()
    await expect(page.locator('html')).toHaveAttribute('lang', 'ar')
    await page.getByRole('textbox', { name: 'اسمك' }).fill(NAME)
    await page.getByRole('button', { name: 'مصر', exact: true }).click()
    await cont(page).click()
    await page.getByRole('button', { name: 'أدخر لشيء ما' }).click()
    await cont(page).click()
    await page.getByRole('button', { name: 'نقد', exact: true }).click()
    const sheet = page.getByRole('dialog').filter({ has: page.getByRole('textbox', { name: 'الرصيد اليوم' }) })
    await sheet.getByRole('textbox', { name: 'الرصيد اليوم' }).fill('٣٠٠٠')
    await blur(page)
    await sheet.getByRole('button', { name: 'إضافة الحساب', exact: true }).click()
    await expect(sheet).toBeHidden()
    await cont(page).click()
    await expect(page.locator('main')).toContainText('نقطة البداية', { timeout: 30_000 })
    await cont(page).click()
    await page.getByRole('textbox', { name: 'الصافي الذي تتسلمه شهريًا' }).fill('٥٠٠٠')
    await blur(page)
    await page.getByRole('textbox', { name: 'يوم آخر', exact: true }).fill(String(DAY))
    await cont(page).click()
    await expect(page.locator('main')).toContainText('حتى الراتب', { timeout: 30_000 })
    await cont(page).click()
    await expect(page.getByRole('heading', { name: 'هل أبني ميزانيتك الآن؟', exact: true })).toBeVisible({ timeout: 30_000 })
    await page.getByRole('button', { name: 'ابنِ ميزانيتي', exact: true }).click()
    await expect(page).toHaveURL(/\/budget-setup/, { timeout: 30_000 })
    await expect(page.getByRole('textbox', { name: 'احكِ لي عن نفسك' })).toBeVisible({ timeout: 30_000 })
    await serverIncome(user.id, (r) => r.length === 1 && Number(r[0].amount) === INCOME)

    // 2. Studio to Activate (helpers are English-only: toggle to English, walk, toggle back).
    await setLang(page, 'en')
    await open(page, '/budget-setup')
    const chooser = await page.getByRole('heading', { name: 'Build your budget', exact: true }).isVisible().catch(() => false)
    log({ persona: 'P4', step: 'return-to-studio', chooserShown: chooser })
    if (chooser) await openStudio(page, 'save')
    await skipOpener(page)
    const w = await walk(page, { ...PERSONAS.EG2.answers, income: INCOME, payday: DAY, rent: 1500 })
    log({ persona: 'P4', step: 'walk', end: w.end, heads: w.heads })
    expect(w.end).toBe('review')
    await checkAllFlagged(page)
    await expect(activateBtn(page)).toBeEnabled({ timeout: 20_000 })
    const plan = await latestPlan(page)
    const lines = await planLines(page)
    const rent = lines.find((l) => /^Rent$/.test(l.name))?.amount ?? null
    log({ persona: 'P4', step: 'review', planId: plan.id, incomeOverride: plan.incomeOverride ?? null, total: lines.reduce((t, l) => t + l.amount, 0), lines })
    await activateBtn(page).click()
    await localWait(page, (s) => s.activeBudgetPlanId === plan.id, 60_000)
    await serverRows('profiles', user.id, 'select=active_budget_plan_id', (r: any[]) => r[0]?.active_budget_plan_id === plan.id, 60_000)
    await setLang(page, 'ar')

    // 3. Every surface in Arabic, screenshot each, one reload, one back.
    for (const [surface, path] of SURFACES) {
      await open(page, path)
      if (surface === 'accounts') { await page.reload({ waitUntil: 'domcontentloaded' }); await waitSynced(page); await page.waitForTimeout(2500) }
      await uiCheck(page, surface, { rent }, 'warm')
      await page.screenshot({ path: `${EVIDENCE}/P4-${surface}.png`, fullPage: true })
    }
    await open(page, '/debts')
    await open(page, '/savings')
    await page.goBack({ waitUntil: 'domcontentloaded' })
    await page.waitForTimeout(2500)
    expect.soft(new URL(page.url()).pathname, 'browser back from /savings lands on /debts').toBe('/debts')

    // 4. Store and server.
    await storeCheck(page, plan.id, 'warm')
    await serverCheck(user.id, plan.id)

    // 5. Cold sign-in.
    const cold = await coldContext(page, user.email)
    try {
      log({ persona: 'P4', step: 'cold-lang', lang: await cold.page.locator('html').getAttribute('lang') })
      for (const [surface, path] of SURFACES) {
        await open(cold.page, path)
        await uiCheck(cold.page, surface, { rent }, 'cold')
      }
      await storeCheck(cold.page, plan.id, 'cold')
      expect(cold.hits, 'email endpoints in the cold context').toEqual([])
    } finally {
      await cold.ctx.close()
    }
  })
})
