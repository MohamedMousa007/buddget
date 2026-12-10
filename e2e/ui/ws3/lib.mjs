// WS3 design check helpers: synthetic users (qa-e2e-ws3-*), service-role seeding, cookie sign-in on a hosted preview.
import { appendFileSync } from 'node:fs'
import { randomUUID } from 'node:crypto'
import { chromium } from 'playwright'
import { createServerClient } from '@supabase/ssr'

export const BASE = process.env.QA_BASE ?? 'https://buddget-git-integration-ws3-open-prs-mohameds-projects-cf1ee104.vercel.app'
const SB = process.env.NEXT_PUBLIC_SUPABASE_URL, KEY = process.env.SUPABASE_SECRET_KEY, PUB = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
export const PW = 'Qa-E2e-Ws3-Design-2026!x'
const DOMAIN = '@buddget-qa.test'
const LEDGER = process.env.QA_USER_LEDGER ?? new URL('../../.qa-users.local.txt', import.meta.url).pathname
const H = { apikey: KEY, Authorization: `Bearer ${KEY}`, 'Content-Type': 'application/json' }

async function call(path, init = {}) {
  const r = await fetch(SB + path, { ...init, headers: { ...H, ...(init.headers ?? {}) } })
  const t = await r.text(); let b = t; try { b = JSON.parse(t) } catch {}
  if (!r.ok) throw new Error(`${init.method ?? 'GET'} ${path.split('?')[0]} -> ${r.status} ${typeof b === 'string' ? b.slice(0, 300) : JSON.stringify(b).slice(0, 300)}`)
  return b
}
export async function newUser(tag) {
  const email = `qa-e2e-${process.env.QA_TAG_PREFIX ?? ''}ws3-${tag}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}${DOMAIN}`
  appendFileSync(LEDGER, email + '\n')
  const u = await call('/auth/v1/admin/users', { method: 'POST', body: JSON.stringify({ email, password: PW, email_confirm: true }) })
  return { email, id: u.id }
}
export async function deleteUser(id) { await call(`/auth/v1/admin/users/${id}`, { method: 'DELETE' }) }
export async function insert(table, userId, rows) {
  // PostgREST bulk inserts need identical keys; rows with different shapes go one by one.
  const keys = (r) => Object.keys(r).sort().join(',')
  if (rows.some((r) => keys(r) !== keys(rows[0]))) { const out = []; for (const r of rows) out.push(...await insert(table, userId, [r])); return out }
  return call(`/rest/v1/${table}`, { method: 'POST', headers: { Prefer: 'return=representation' }, body: JSON.stringify(rows.map((r) => ({ id: randomUUID(), ...r, user_id: userId }))) })
}
export async function patch(table, col, val, body) {
  return call(`/rest/v1/${table}?${col}=eq.${val}`, { method: 'PATCH', headers: { Prefer: 'return=representation' }, body: JSON.stringify(body) })
}
export async function upsert(table, rows, onConflict) {
  return call(`/rest/v1/${table}?on_conflict=${onConflict}`, { method: 'POST', headers: { Prefer: 'resolution=merge-duplicates,return=representation' }, body: JSON.stringify(rows) })
}
export async function rows(table, userId, q = '') { return call(`/rest/v1/${table}?user_id=eq.${userId}${q ? '&' + q : ''}`) }

export async function browser() {
  return chromium.launch({ executablePath: process.env.PW_CHROMIUM_EXECUTABLE ?? '/opt/pw-browsers/chromium', args: ['--no-sandbox'] })
}
export async function context(b, { width = 390, height = 844, scheme = 'light', locale = 'en-US' } = {}) {
  const ctx = await b.newContext({ viewport: { width, height }, deviceScaleFactor: 2, colorScheme: scheme, timezoneId: 'Africa/Cairo', locale, baseURL: BASE })
  // onboarding_v1 is a rollout flag: keep it off so it never steals the screen.
  await ctx.route(/\/api\/flags(\?|$)/, async (route) => {
    let base = {}
    try { const res = await route.fetch(); if (res.ok()) base = (await res.json()).flags ?? {} } catch {}
    await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ flags: { ...base, onboarding_v1: false } }) })
  })
  return ctx
}
export async function signIn(ctx, email) {
  const jar = []
  const sb = createServerClient(SB, PUB, { cookies: { getAll: () => [], setAll: (l) => { for (const c of l) jar.push(c) } } })
  const { error } = await sb.auth.signInWithPassword({ email, password: PW })
  if (error || !jar.length) throw new Error('cookie sign-in failed: ' + (error?.message ?? 'no cookies'))
  await ctx.addCookies(jar.filter((c) => c.value).map((c) => ({ name: c.name, value: c.value, url: BASE, sameSite: 'Lax', secure: true })))
  const page = await ctx.newPage(); page.setDefaultTimeout(30000)
  await page.goto('/flow', { waitUntil: 'domcontentloaded' })
  await page.getByRole('button', { name: /^Profile menu/ }).first().waitFor({ timeout: 90000 })
  for (let i = 0; i < 60; i++) {
    const ok = await page.evaluate(() => { try { return !!JSON.parse(localStorage.getItem('buddget-storage') ?? 'null')?.state?.profile?.id } catch { return false } })
    if (ok) break; await page.waitForTimeout(1000)
  }
  await page.waitForTimeout(1500)
  return page
}
export async function go(page, path) {
  await page.goto(path, { waitUntil: 'domcontentloaded' })
  // The page holds a hidden `main` too; waiting on the first one stalls each load for the full timeout.
  await page.locator('main').filter({ visible: true }).first().waitFor()
  await page.waitForLoadState('networkidle', { timeout: 15000 }).catch(() => {})
  await page.waitForTimeout(1200)
}
