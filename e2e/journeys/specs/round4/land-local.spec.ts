/* eslint-disable @typescript-eslint/no-explicit-any, no-empty-pattern -- test code reads untyped store and PostgREST JSON; fixture fn */
// L1 landing lane (QA sweep 2026-12-01): one persona per test, real onboarding UI, Studio to Activate, then every signed-in
// surface checked on three layers (UI text, persisted store, server rows), then a cold sign-in in a fresh context (UI again).
// Checks are soft so one run reports every surface; values are logged as `L1 {json}` lines for the report.
import type { BrowserContext, Page } from '@playwright/test'
import { expect, test } from './guard'
import { serverIncome, serverMethods, serverProfile, toStep, type Path } from './onb-helpers'
import { PERSONAS, Q, activateBtn, aiMode, checkAllFlagged, latestPlan, planLines, resetAi, skipOpener, stuAi, walk, type Answers } from './stu-helpers'
import { PASSWORD } from '../../lib/admin'
import { forceFlags, installApiShim } from '../../lib/apiShim'
import { env } from '../../lib/env'
import { localState, localWait, waitSynced } from '../../lib/fixtures'
import { rows } from '../../lib/admin'
import { serverRows } from '../../lib/server'
import { blur } from '../../lib/ui'

const stu = aiMode()
test.use({ onboarding: true, ai: async ({}, provide) => { await provide(stuAi(stu)) } })
test.describe.configure({ mode: 'serial', timeout: 720_000 })
test.beforeEach(() => resetAi(stu))

const EVIDENCE = 'docs/qa/campaign-2026-12-01-45min/runs/evidence/L1'
const SURFACES: [string, string][] = [
  ['flow', '/flow'], ['budget', '/budget'], ['goals', '/goals'], ['subscriptions', '/subscriptions'], ['income', '/income'], ['paydays', '/paydays'],
  ['accounts', '/accounts'], ['debts', '/debts'], ['savings', '/savings'], ['insights', '/reports'], ['notifications', '/notifications'],
  ['profile', '/profile'], ['settings', '/settings'],
]
const fmt = (n: number) => n.toLocaleString('en-US')
const log = (o: Record<string, unknown>) => console.log('L1 ' + JSON.stringify(o))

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
}
const NAME40 = 'Qa Landing Persona One Long Name Abcdefg' // 40 chars
const PERSONA: Record<string, Persona> = {
  P1: {
    key: 'P1',
    path: { name: NAME40, country: 'EG', goals: ['save', 'debt'], accounts: [{ kind: 'bank', provider: /^QNB Alahli/, balance: 12000 }, { kind: 'cash', balance: 500 }], income: { amount: 25000, day: 25 } },
    studio: { ...PERSONAS.EG2.answers, income: 25000, payday: 25 },
    income: 25000, day: 25, balances: [12000, 500], currency: 'EGP', country: 'EG', shots: true,
  },
  P5: {
    key: 'P5',
    path: { name: 'Qa Five', country: 'EG', goals: ['budget'], accounts: 'later', income: 'none' },
    studio: { ...PERSONAS.EG8.answers, income: 0, housing: 'rent', rent: 5000, rentFreq: 'monthly', rentIncludesUtilities: false },
    income: null, balances: [], currency: 'EGP', country: 'EG',
  },
  P3: {
    key: 'P3',
    path: { name: 'Qa Three', country: 'OTHER', other: 'USD', goals: [], accounts: 'later', income: { amount: 5000, day: 25 } },
    studio: { ...PERSONAS.EG2.answers, income: 5000, payday: 25, rent: 1500 },
    income: 5000, day: 25, balances: [], currency: 'USD', country: null,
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
    soft(!/Build your budget/i.test(t), 'no Build-your-budget chooser after Activate')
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
  if (surface === 'settings') soft(t.includes(p.path.name!) || t.includes(p.path.name!.split(' ')[0] + ' '), `name ${p.path.name} (or first name) shown`)
  if (surface === 'settings') soft(t.includes(p.currency), `currency ${p.currency} shown`)
  log({ persona: p.key, phase, surface, url, len: t.length, text: t.slice(0, 900) })
  return t
}

async function storeCheck(page: Page, p: Persona, planId: string) {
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
  soft(out.name === p.path.name, 'name')
  soft(out.base === p.currency, 'base currency')
  if (p.country) soft(out.country === p.country, 'country')
  soft(out.activePlan === planId, 'active plan = activated plan')
  soft(out.doneAt, 'onboarding doneAt')
  if (p.income) soft(inc.length === 1 && Number(inc[0].amount) === p.income && inc[0].dayOfMonth === p.day, 'one income source as entered')
  else soft(inc.length === 0, 'no income source')
  for (const b of p.balances) soft(out.methods.some((m: any) => Number(m.bal) === b), `method balance ${b}`)
  return out
}

async function serverCheck(p: Persona, userId: string, planId: string) {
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
  soft(out.name === p.path.name, 'name')
  soft(out.base === p.currency, 'base currency')
  if (p.country) soft(out.country === p.country, 'country')
  soft(out.activePlan === planId, 'active plan')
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
  await toStep(page, user.id, 'budget', p.path)
  if (!p.income) await localWait(page, (s) => s.settings?.noIncomeDeclared === true)
  await page.getByRole('button', { name: 'Build my budget' }).click()
  await expect(page).toHaveURL(/\/budget-setup/, { timeout: 30_000 })
  // 2. Studio to Activate.
  await skipOpener(page)
  if (!p.income) {
    const box = page.locator('main').getByRole('textbox', { name: Q('income'), exact: true })
    if (await box.isVisible().catch(() => false)) { await box.fill('0'); await blur(page) }
  }
  const w = await walk(page, p.studio)
  log({ persona: p.key, step: 'walk', end: w.end, heads: w.heads })
  expect(w.end).toBe('review')
  await checkAllFlagged(page)
  await expect(activateBtn(page)).toBeEnabled({ timeout: 20_000 })
  const plan = await latestPlan(page)
  const lines = await planLines(page)
  const total = lines.reduce((t, l) => t + l.amount, 0)
  const rent = lines.find((l) => /^Rent$/.test(l.name))?.amount ?? null
  log({ persona: p.key, step: 'review', planId: plan.id, incomeOverride: plan.incomeOverride ?? null, basis: plan.rationale?.basis ?? null, total, lines })
  await activateBtn(page).click()
  await localWait(page, (s) => s.activeBudgetPlanId === plan.id, 60_000)
  await serverRows('profiles', user.id, 'select=active_budget_plan_id', (r: any[]) => r[0]?.active_budget_plan_id === plan.id, 60_000)
  await page.waitForTimeout(3000)
  log({ persona: p.key, step: 'after-activate', url: page.url() })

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
  await storeCheck(page, p, plan.id)
  await serverCheck(p, user.id, plan.id)

  // 5. Cold sign-in: the server alone rebuilds the picture.
  const cold = await coldContext(page, user.email)
  try {
    for (const [surface, path] of SURFACES) {
      await open(cold.page, path)
      await uiCheck(cold.page, p, surface, { total, rent }, 'cold')
    }
    await storeCheck(cold.page, p, plan.id)
    expect(cold.hits, 'email endpoints in the cold context').toEqual([])
  } finally {
    await cold.ctx.close()
  }
}

test.describe('L1 landing', () => {
  for (const key of ['P1', 'P5', 'P3']) {
    test(`L${key} ${key} onboarding, Build my budget, Activate, lands on every surface`, async ({ page, user }) => {
      await runPersona(page, user, PERSONA[key])
    })
  }
})
