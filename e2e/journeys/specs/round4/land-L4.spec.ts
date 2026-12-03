/* eslint-disable @typescript-eslint/no-explicit-any, no-empty-pattern -- test code reads untyped store and PostgREST JSON; fixture fn */
// L4 landing lane (copied from land-local.spec.ts, L1) (QA sweep 2026-12-01): one persona per test, real onboarding UI, Studio to Activate, then every signed-in
// surface checked on three layers (UI text, persisted store, server rows), then a cold sign-in in a fresh context (UI again).
// Checks are soft so one run reports every surface; values are logged as `L1 {json}` lines for the report.
import type { BrowserContext, Page } from '@playwright/test'
import { expect, test } from './guard'
import { cont, expectStep, serverIncome, serverMethods, serverProfile, skipBtn, stepBar, toStep, type Path, type StepName } from './onb-helpers'
import { activateBtn, aiMode, checkAllFlagged, latestPlan, planLines, resetAi, skipOpener, stuAi, walk, type Answers } from './stu-helpers'
import { PASSWORD } from '../../lib/admin'
import { forceFlags, installApiShim } from '../../lib/apiShim'
import { env } from '../../lib/env'
import { localState, localWait, waitSynced } from '../../lib/fixtures'
import { rows } from '../../lib/admin'

const stu = aiMode()
test.use({ onboarding: true, ai: async ({}, provide) => { await provide(stuAi(stu)) } })
test.describe.configure({ mode: 'serial', timeout: 720_000 })
test.beforeEach(() => resetAi(stu))

const EVIDENCE = 'docs/qa/campaign-2026-12-01-45min/runs/evidence/L4'
const SURFACES: [string, string][] = [
  ['flow', '/flow'], ['budget', '/budget'], ['goals', '/goals'], ['subscriptions', '/subscriptions'], ['income', '/income'], ['paydays', '/paydays'],
  ['accounts', '/accounts'], ['debts', '/debts'], ['savings', '/savings'], ['insights', '/reports'], ['notifications', '/notifications'],
  ['profile', '/profile'], ['settings', '/settings'],
]
const fmt = (n: number) => n.toLocaleString('en-US')
const log = (o: Record<string, unknown>) => console.log('L4 ' + JSON.stringify(o))

interface Persona {
  key: string
  path: Path
  studio: Answers
  income: number | null
  day?: number
  balances: number[]
  currency: string
  country: string | null
  shots?: boolean
  finish?: 'build' | 'later'
}
const PERSONA: Record<string, Persona> = {
  // P6: Skip on every step, Continue setup from Flow each time, then finish with Maybe later (nothing typed, nothing seeded).
  P6: { key: 'P6', path: { name: '' }, studio: {} as Answers, income: null, balances: [], currency: 'EGP', country: 'EG', finish: 'later', shots: true },
  // P2: English, UAE/AED, one goal, a wallet only, income "It varies" on custom day 31, Maybe later.
  P2: {
    key: 'P2',
    path: { name: 'Qa Two', country: 'AE', goals: ['save'], accounts: [{ kind: 'wallet', balance: 3000 }], income: { amount: 8000, custom: '31', varies: true } },
    studio: {} as Answers, income: 8000, day: 31, balances: [3000], currency: 'AED', country: 'AE', finish: 'later',
  },
}

const mainText = async (page: Page) => ((await page.locator('main').first().innerText({ timeout: 5000 }).catch(() => '')) ?? '').replace(/\s+/g, ' ')

async function open(page: Page, path: string) {
  await page.goto(path, { waitUntil: 'domcontentloaded' })
  await expect(page.getByRole('button', { name: /^(Profile menu|Back to Flow)/ }).first()).toBeVisible({ timeout: 60_000 })
  await page.waitForTimeout(2500)
}

/** UI checks for one surface; returns the main text (trimmed) for the log. */
async function uiCheck(page: Page, p: Persona, surface: string, plan: { total: number; rent: number | null }, phase: string) {
  const t = await mainText(page)
  const url = new URL(page.url()).pathname
  const soft = (ok: boolean, what: string) => expect.soft(ok, `${p.key} ${phase} ${surface}: ${what} | url ${url} | text ${t.slice(0, 300)}`).toBe(true)
  soft(t.length > 0, 'main renders')
  soft(!/\bNaN\b|\bundefined\b|\bInfinity\b|\[object Object\]/.test(t), 'no NaN/undefined')
  soft(!/Something went wrong|Application error/i.test(t), 'no error boundary')
  if (surface === 'flow') soft(!/Continue setup/i.test(t), 'no Continue setup card')
  if (surface === 'budget') {
    if (p.finish !== 'later') soft(!/Build your budget/i.test(t), 'no Build-your-budget chooser after Activate')
    if (plan.rent) soft(t.includes(fmt(plan.rent)), `rent ${fmt(plan.rent)} shown`)
  }
  // /income redirects to Flow by design (F1c); the income source is shown on Paydays.
  if (surface === 'paydays' && p.income) soft(t.includes(fmt(p.income)), `income ${fmt(p.income)} shown`)
  if (surface === 'paydays' && !p.income) soft(!/Salary [\d,]+/.test(t), 'no made-up income source')
  if (surface === 'accounts') {
    for (const b of p.balances) soft(t.includes(fmt(b)), `balance ${fmt(b)} shown`)
    if (p.balances.length) soft(t.includes(fmt(p.balances.reduce((a, b) => a + b, 0))), 'headline = sum')
  }
  // MemberHead shows the full name when it fits, else the first name (MemberHead.tsx:29).
  if (surface === 'settings' && p.path.name) soft(t.includes(p.path.name!) || t.includes(p.path.name!.split(' ')[0] + ' '), `name ${p.path.name} (or first name) shown`)
  if (surface === 'settings') soft(t.includes(p.currency), `currency ${p.currency} shown`)
  log({ persona: p.key, phase, surface, url, len: t.length, text: t.slice(0, 900) })
  return t
}

async function storeCheck(page: Page, p: Persona, planId: string | null) {
  const s = await localState(page)
  const inc = (s.incomeSources ?? []).filter((i: any) => !i.deletedAt)
  const pm = (s.paymentMethods ?? []).filter((m: any) => !m.deletedAt && !m.parentId)
  const out = {
    name: s.profile?.name, country: s.profile?.country, base: s.settings?.baseCurrency, lang: s.settings?.language,
    income: inc.map((i: any) => ({ amount: i.amount, day: i.dayOfMonth, payday: i.paydayDays })),
    methods: pm.map((m: any) => ({ id: m.id, type: m.type, bal: m.openingBalance ?? m.balance ?? null, cur: m.currency, tracked: m.tracked ?? m.isTracked ?? null })),
    activePlan: s.activeBudgetPlanId, goals: (s.goals ?? []).filter((g: any) => !g.deletedAt).length,
    subs: (s.subscriptions ?? []).filter((g: any) => !g.deletedAt).length, debts: (s.debts ?? []).filter((g: any) => !g.deletedAt).length,
    stability: s.profile?.financialProfile?.incomeStability, doneAt: !!s.profile?.financialProfile?.onboarding?.doneAt,
  }
  log({ persona: p.key, layer: 'store', ...out })
  const soft = (ok: boolean, what: string) => expect.soft(ok, `${p.key} store: ${what} ${JSON.stringify(out)}`).toBe(true)
  if (p.path.name) soft(out.name === p.path.name, 'name')
  soft(out.base === p.currency, 'base currency')
  if (p.country) soft(out.country === p.country, 'country')
  soft(planId ? out.activePlan === planId : !out.activePlan, `active plan ${planId ?? 'none (Maybe later)'}`)
  soft(out.doneAt, 'onboarding doneAt')
  if (p.income) soft(inc.length === 1 && Number(inc[0].amount) === p.income && inc[0].dayOfMonth === p.day, 'one income source as entered')
  else soft(inc.length === 0, 'no income source')
  for (const b of p.balances) soft(out.methods.some((m: any) => Number(m.bal) === b), `method balance ${b}`)
  return out
}

async function serverCheck(p: Persona, userId: string, planId: string | null) {
  const prof = await serverProfile(userId)
  const inc = await serverIncome(userId)
  const pm = await serverMethods(userId)
  const act = (await rows('profiles', userId, 'select=active_budget_plan_id'))[0]
  const count = async (t: string) => (await rows(t, userId, 'select=id&deleted_at=is.null').catch(() => [] as any[])).length
  const out = {
    name: prof.name, country: prof.country, base: prof.base_currency, goalsPicked: prof.financial_profile?.onboarding?.goals, stability: prof.financial_profile?.incomeStability,
    income: inc.map((i: any) => ({ amount: Number(i.amount), day: i.day_of_month, payday: i.payday_days })),
    methods: pm.map((m: any) => ({ id: m.id, type: m.type, bal: Number(m.opening_balance), cur: m.currency })),
    activePlan: act?.active_budget_plan_id, goals: await count('goals'), subs: await count('subscriptions'), debts: await count('debts'), recurring: await count('recurring_expenses'),
    lang: (await rows('user_settings', userId, 'select=language').catch(() => [] as any[]))[0]?.language ?? null,
  }
  log({ persona: p.key, layer: 'server', ...out })
  const soft = (ok: boolean, what: string) => expect.soft(ok, `${p.key} server: ${what} ${JSON.stringify(out)}`).toBe(true)
  if (p.path.name) soft(out.name === p.path.name, 'name')
  soft(out.base === p.currency, 'base currency')
  if (p.country) soft(out.country === p.country, 'country')
  soft(planId ? out.activePlan === planId : !out.activePlan, `active plan ${planId ?? 'none (Maybe later)'}`)
  if (p.income) soft(out.income.length === 1 && out.income[0].amount === p.income && out.income[0].day === p.day, 'income')
  else soft(out.income.length === 0, 'no income')
  for (const b of p.balances) soft(out.methods.some((m: any) => m.bal === b), `opening balance ${b}`)
  return out
}

/** Fresh context, empty storage, signed in by API cookie (same method as the suite fixture). */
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
  await expect(p2.getByRole('button', { name: /^Profile menu/ })).toBeVisible({ timeout: 90_000 })
  await waitSynced(p2)
  await p2.waitForTimeout(3000)
  return { ctx, page: p2, hits }
}

async function runPersona(page: Page, user: { id: string; email: string }, p: Persona) {
  // 1. Onboarding via the real screens.
  let planId: string | null = null
  let total = 0
  let rent: number | null = null
  if (p.key === 'P6') {
    // Skip on every step: Skip -> Flow -> "Continue setup" -> same step -> move on with nothing entered.
    const order: [StepName, string][] = [['about', 'Step 1 of 5'], ['goals', 'Step 2 of 5'], ['accounts', 'Step 3 of 5'], ['income', 'Step 4 of 5'], ['budget', 'Step 5 of 5']]
    await toStep(page, user.id, 'about')
    for (const [step, label] of order) {
      await expectStep(page, step)
      await expect(stepBar(page)).toHaveAttribute('aria-label', label)
      await skipBtn(page).click()
      await expect(page).toHaveURL(/\/flow/, { timeout: 30_000 })
      await serverProfile(user.id, (x) => !!x.financial_profile?.onboarding?.skippedAt)
      await page.getByRole('button', { name: 'Continue setup' }).click({ timeout: 30_000 })
      await expect(page).toHaveURL(/\/start$/)
      await expectStep(page, step)
      log({ persona: p.key, step: 'resumed', at: step })
      if (step === 'about' || step === 'goals') {
        const enabled = await cont(page).isEnabled()
        log({ persona: p.key, step, continueEnabledEmpty: enabled })
        // Step 1 needs a name by design (Continue disabled while empty); type the minimum and keep the defaults (Egypt, English).
        if (!enabled && step === 'about') { await page.getByRole('textbox', { name: 'Your name' }).fill('Qa Six'); p.path.name = 'Qa Six' }
        else expect.soft(enabled, `P6 ${step}: Continue is usable with nothing entered`).toBe(true)
        await cont(page).click()
      } else if (step === 'accounts') {
        await page.getByRole('button', { name: "I'll add balances later" }).click()
      } else if (step === 'income') {
        const enabled = await cont(page).isEnabled()
        log({ persona: p.key, step, continueEnabledEmpty: enabled })
        if (enabled) await cont(page).click()
        else await page.getByRole('button', { name: "I don't have regular income" }).click()
        // a reveal screen may follow
        if (await page.getByText(/days? to payday/).isVisible({ timeout: 5000 }).catch(() => false)) await cont(page).click()
      } else {
        await page.getByRole('button', { name: 'Maybe later' }).click()
      }
    }
    await expect(page).toHaveURL(/\/flow/, { timeout: 30_000 })
    await serverProfile(user.id, (x) => !!x.financial_profile?.onboarding?.doneAt)
  } else if (p.finish === 'later') {
    await toStep(page, user.id, 'budget', p.path)
    await page.getByRole('button', { name: 'Maybe later' }).click()
    await expect(page).toHaveURL(/\/flow/, { timeout: 30_000 })
    await serverProfile(user.id, (x) => !!x.financial_profile?.onboarding?.doneAt)
  } else {
    await toStep(page, user.id, 'budget', p.path)
    if (!p.income) await localWait(page, (s) => s.settings?.noIncomeDeclared === true)
    await page.getByRole('button', { name: 'Build my budget' }).click()
    await expect(page).toHaveURL(/\/budget-setup/, { timeout: 30_000 })
    await skipOpener(page)
    const w = await walk(page, p.studio)
    expect(w.end).toBe('review')
    await checkAllFlagged(page)
    await expect(activateBtn(page)).toBeEnabled({ timeout: 20_000 })
    const plan = await latestPlan(page)
    const lines = await planLines(page)
    total = lines.reduce((t, l) => t + l.amount, 0)
    rent = lines.find((l) => /^Rent$/.test(l.name))?.amount ?? null
    planId = plan.id
    await activateBtn(page).click()
    await localWait(page, (s) => s.activeBudgetPlanId === plan.id, 60_000)
  }
  await page.waitForTimeout(3000)
  log({ persona: p.key, step: 'after-onboarding', url: page.url() })

  // 3. Every surface: UI (+ screenshot for the first persona), one reload mid-way, one browser back.
  for (const [surface, path] of SURFACES) {
    await open(page, path)
    if (surface === 'accounts') { await page.reload({ waitUntil: 'domcontentloaded' }); await waitSynced(page); await page.waitForTimeout(2500) }
    await uiCheck(page, p, surface, { total, rent }, 'warm')
    if (p.shots) await page.screenshot({ path: `${EVIDENCE}/${p.key}-${surface}.png`, fullPage: true })
  }
  await open(page, '/debts')
  await open(page, '/savings')
  await page.goBack({ waitUntil: 'domcontentloaded' })
  await page.waitForTimeout(2500)
  log({ persona: p.key, step: 'back', url: page.url() })
  expect.soft(new URL(page.url()).pathname, 'browser back from /savings lands on /debts').toBe('/debts')
  await uiCheck(page, p, 'debts', { total, rent }, 'after-back')

  // 4. Store and server layers.
  await storeCheck(page, p, planId)
  await serverCheck(p, user.id, planId)

  // 5. Cold sign-in: the server alone rebuilds the picture.
  const cold = await coldContext(page, user.email)
  try {
    for (const [surface, path] of SURFACES) {
      await open(cold.page, path)
      await uiCheck(cold.page, p, surface, { total, rent }, 'cold')
    }
    await storeCheck(cold.page, p, planId)
    expect(cold.hits, 'email endpoints in the cold context').toEqual([])
  } finally {
    await cold.ctx.close()
  }
}

test.describe('L4 landing', () => {
  for (const key of ['P6', 'P2']) {
    test(`L${key} ${key} onboarding lands on every surface`, async ({ page, user }) => {
      await runPersona(page, user, PERSONA[key])
    })
  }
})
