// Campaign 2026-11-30 UI sweep for onboarding (S01-S07) and the budget builder (S08-S18). Hosted dev only.
// Run: QA_BASE=https://dev.buddget.app node e2e/ui/round4/flows.mjs   (see README.md; filters VPS THEMES LOCS STATES)
import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import { fileURLToPath } from 'node:url'
import { chromium } from '../lib.mjs'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(HERE, '../../..')
const BASE = (process.env.QA_BASE || '').replace(/\/$/, '')
if (!BASE.startsWith('https://dev.buddget.app')) { console.error('round4 flows run only against QA_BASE=https://dev.buddget.app'); process.exit(1) }

const env = { ...process.env }
for (const f of [path.join(ROOT, '.env.local'), process.env.QA_ENV_FILE].filter(Boolean)) if (fs.existsSync(f)) for (const l of fs.readFileSync(f, 'utf8').split(/\r?\n/)) { const m = /^([A-Z_][A-Z0-9_]*)=(.*)$/.exec(l); if (m && !env[m[1]]) env[m[1]] = m[2].trim() }
const SB = env.NEXT_PUBLIC_SUPABASE_URL, SECRET = env.SUPABASE_SECRET_KEY, PUB = env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || env.NEXT_PUBLIC_SUPABASE_ANON_KEY
if (!SB || !SECRET || !PUB) { console.error('NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SECRET_KEY and the publishable key are required'); process.exit(1) }

const OUT_JSON = path.join(HERE, 'out/flows.json')
const EVID = path.join(ROOT, 'docs/qa/campaign-2026-11-30-onboarding-budget/runs/ui-evidence')
const LEDGER = process.env.QA_USER_LEDGER ?? path.join(ROOT, 'e2e/.qa-users.local.txt')
fs.mkdirSync(path.dirname(OUT_JSON), { recursive: true }); fs.mkdirSync(EVID, { recursive: true })
const axeSrc = fs.readFileSync(path.join(ROOT, 'node_modules/axe-core/axe.min.js'), 'utf8')

// ---- synthetic users (admin API, no email sent, one alive at a time) ----
const AH = { apikey: SECRET, Authorization: `Bearer ${SECRET}`, 'Content-Type': 'application/json' }
async function admin(p, init = {}) {
  const r = await fetch(`${SB}${p}`, { ...init, headers: { ...AH, ...(init.headers ?? {}) } })
  const t = await r.text(); let j = t; try { j = JSON.parse(t) } catch {}
  if (!r.ok) throw new Error(`${init.method ?? 'GET'} ${p.split('?')[0]} -> ${r.status}`)
  return j
}
const guardEmail = (e) => { if (!/^qa-e2e-ui-[a-z0-9]+@buddget-qa\.test$/.test(e)) throw new Error('refusing non-synthetic email') }
async function createUser() {
  const email = `qa-e2e-ui-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}@buddget-qa.test`
  guardEmail(email)
  const password = 'Qa-Ui-' + crypto.randomBytes(8).toString('hex') + '!x'
  try { fs.appendFileSync(LEDGER, email + '\n') } catch {}
  const u = await admin('/auth/v1/admin/users', { method: 'POST', body: JSON.stringify({ email, password, email_confirm: true }) })
  return { id: u.id, email, password }
}
const deleteUser = async (u) => { guardEmail(u.email); await admin(`/auth/v1/admin/users/${u.id}`, { method: 'DELETE' }) }
async function stillThere(emails) {
  let n = 0
  for (let page = 1; page < 50; page++) {
    const r = await admin(`/auth/v1/admin/users?page=${page}&per_page=200`)
    const us = r.users ?? []
    n += us.filter((x) => emails.includes((x.email || '').toLowerCase())).length
    if (us.length < 200) break
  }
  return n
}
async function sessionCookies(email, password) {
  const { createServerClient } = await import('@supabase/ssr')
  const jar = []
  const sb = createServerClient(SB, PUB, { cookies: { getAll: () => [], setAll: (l) => { for (const c of l) jar.push(c) } } })
  const { error } = await sb.auth.signInWithPassword({ email, password })
  if (error || !jar.length) throw new Error('cookie sign-in failed: ' + (error?.message ?? 'no cookies'))
  return jar.filter((c) => c.value).map((c) => ({ name: c.name, value: c.value, url: BASE, sameSite: 'Lax', secure: true }))
}

// ---- network guards (same contract as e2e/journeys/specs/round4/guard.ts) ----
const EMAIL_ENDPOINTS = ['/auth/v1/otp', '/auth/v1/recover', '/auth/v1/signup', '/auth/v1/resend', '/auth/v1/magiclink']
const emailHits = []
const ai = { mode: 'ok' } // ok | fail500 | quota429 | empty
async function installRoutes(ctx) {
  await ctx.route((u) => EMAIL_ENDPOINTS.some((p) => u.pathname.includes(p)), (r) => { emailHits.push(new URL(r.request().url()).pathname); return r.abort('blockedbyclient') })
  await ctx.route('**/api/budget/ai', async (r) => {
    const body = r.request().postDataJSON?.() ?? {}
    const op = String(body.op ?? body.operation ?? '')
    if (op.includes('situation')) {
      if (ai.mode === 'fail500') return r.fulfill({ status: 500, contentType: 'application/json', body: '{"error":"qa"}' })
      if (ai.mode === 'quota429') return r.fulfill({ status: 429, contentType: 'application/json', body: '{"error":"quota"}' })
      if (ai.mode === 'empty') return r.fulfill({ status: 200, contentType: 'application/json', body: '{"data":{}}' })
      return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ data: { income: 9000, incomeType: 'salary', hasDebts: false } }) })
    }
    return r.fulfill({ status: 503, contentType: 'application/json', body: '{"error":"qa stub: AI off"}' })
  })
  await ctx.route(/\/api\/flags(\?|$)/, async (r) => { // same effect as apiShim.forceFlags({ onboarding_v1: true })
    let flags = {}
    try { const res = await r.fetch(); if (res.ok()) flags = (await res.json()).flags ?? {} } catch {}
    await r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ flags: { ...flags, onboarding_v1: true } }) })
  })
}

// ---- in-page metrics ----
function metrics(loc) {
  const v = []
  const de = document.documentElement
  const vis = (e) => { const r = e.getBoundingClientRect(); const s = getComputedStyle(e); return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none' && !e.closest('[aria-hidden=true]') }
  if (de.scrollWidth > de.clientWidth + 1) v.push({ check: 'hOverflow', ui: 'UI-17', detail: `${de.scrollWidth}>${de.clientWidth}` })
  const eff = (el) => {
    const r = el.getBoundingClientRect(); const cx = r.x + r.width / 2, cy = r.y + r.height / 2
    const hit = (x, y) => { const t = document.elementFromPoint(x, y); return t && (t === el || el.contains(t) || t.contains(el) && t !== document.body && t.tagName !== 'MAIN' && t.getBoundingClientRect().width <= r.width + 80) }
    let l = 0; while (l < 30 && hit(r.x - l - 1, cy)) l++; let rr = 0; while (rr < 30 && hit(r.right + rr + 1, cy)) rr++
    let u = 0; while (u < 30 && hit(cx, r.y - u - 1)) u++; let d = 0; while (d < 30 && hit(cx, r.bottom + d + 1)) d++
    return [Math.round(r.width + l + rr), Math.round(r.height + u + d)]
  }
  const small = [...document.querySelectorAll('button,a[href],[role=button],[role=switch],[role=tab],[role=radio],input:not([type=hidden])')].filter((e) => { const r = e.getBoundingClientRect(); return vis(e) && r.y < innerHeight * 3 && !e.closest('nextjs-portal') && (r.width < 44 || r.height < 44) })
    .map((e) => { const r = e.getBoundingClientRect(); const [ew, eh] = eff(e); return { t: (e.getAttribute('aria-label') || e.innerText || e.tagName).replace(/\s+/g, ' ').slice(0, 40), w: Math.round(r.width), h: Math.round(r.height), ew, eh } }).filter((x) => x.ew < 44 || x.eh < 44)
  if (small.length) v.push({ check: 'hitTarget44', ui: 'a11y', detail: small.slice(0, 6) })
  const clipped = [...document.querySelectorAll('body *')].filter((e) => e.children.length === 0 && e.clientWidth > 0 && e.scrollWidth > e.clientWidth + 1 && ['hidden', 'clip'].includes(getComputedStyle(e).overflowX) && e.innerText?.trim()).slice(0, 10).map((e) => e.innerText.trim().slice(0, 50))
  if (clipped.length) v.push({ check: 'textClipped', ui: 'UI-17', detail: clipped })
  const chips = [...document.querySelectorAll('[data-slot=option-chip], button.whitespace-nowrap')].filter(vis).filter((e) => { const r = e.getBoundingClientRect(); const p = e.parentElement; return r.right > innerWidth + 1 || r.left < -1 || (p && p.scrollWidth > p.clientWidth + 1 && getComputedStyle(p).overflowX !== 'auto' && getComputedStyle(p).overflowX !== 'scroll') || e.scrollWidth > e.clientWidth + 1 })
  if (chips.length) v.push({ check: 'chipOverflow', ui: 'UI-01', detail: chips.slice(0, 5).map((e) => (e.innerText || '').trim().slice(0, 60)) })
  const rg = [...document.querySelectorAll('[role=radiogroup]')].filter(vis).filter((g) => { const rs = [...g.querySelectorAll('[role=radio]')]; return rs.length && !rs.some((r) => r.tabIndex === 0) })
  if (rg.length) v.push({ check: 'radiogroupNoTabStop', ui: 'UI-02', detail: rg.map((g) => g.getAttribute('aria-label') || '(unnamed)') })
  const slug = [...document.querySelectorAll('[aria-label]')].filter(vis).filter((e) => /^[a-z]+(-[a-z]+)*$/.test(e.getAttribute('aria-label'))).filter((e) => loc === 'ar' || /-/.test(e.getAttribute('aria-label')))
  if (slug.length) v.push({ check: 'slugAriaLabel', ui: 'UI-14', detail: slug.slice(0, 8).map((e) => e.getAttribute('aria-label')) })
  const fixedBars = [...document.querySelectorAll('body *')].filter((e) => { const s = getComputedStyle(e); return (s.position === 'fixed' || s.position === 'sticky') && vis(e) && e.querySelector('button') && e.getBoundingClientRect().width > innerWidth * 0.4 && e.getBoundingClientRect().bottom > innerHeight * 0.6 && !e.closest('[role=dialog]') })
  if (fixedBars.length) {
    const sc = [...document.querySelectorAll('main, body *')].filter((e) => e.scrollHeight > e.clientHeight + 4 && ['auto', 'scroll'].includes(getComputedStyle(e).overflowY)).sort((a, b) => b.clientHeight - a.clientHeight)[0] ?? document.scrollingElement
    sc.scrollTop = sc.scrollHeight
    const bar = fixedBars[0].getBoundingClientRect()
    const hit = [...document.querySelectorAll('body *')].filter((e) => e.children.length === 0 && e.innerText?.trim() && vis(e) && !fixedBars[0].contains(e) && !e.closest('nextjs-portal')).filter((e) => { const r = e.getBoundingClientRect(); return r.bottom > bar.top + 2 && r.top < bar.bottom - 2 && r.right > bar.left && r.left < bar.right })
    if (hit.length) v.push({ check: 'stickyCtaOverlap', ui: 'UI-20', detail: hit.slice(0, 4).map((e) => e.innerText.trim().slice(0, 40)) })
    sc.scrollTop = 0
  }
  if (de.dir === 'rtl' || loc === 'ar') {
    const flip = (e) => { for (let n = e, i = 0; n && i < 4; n = n.parentElement, i++) { const s = getComputedStyle(n); const m = /matrix\(([-\d.e]+)/.exec(s.transform); if ((m && parseFloat(m[1]) < 0) || /180|3\.14/.test(s.rotate || '')) return true } return false }
    const ch = [...document.querySelectorAll('svg.lucide-chevron-right')].filter(vis).filter((e) => !flip(e))
    if (ch.length) v.push({ check: 'rtlChevron', ui: 'UI-11', detail: `${ch.length} chevron-right not flipped` })
    const nd = [...document.querySelectorAll('body *')].filter((e) => e.children.length === 0 && /^[\d.,\s٠-٩]+$/.test((e.innerText || '').trim()) && vis(e) && (e.innerText || '').trim().length > 1).filter((e) => {
      const p = e.parentElement; if (!p || !/flex/.test(getComputedStyle(p).display) || e.closest('[dir=ltr]')) return false
      const unit = [...p.children].find((c) => c !== e && /[A-Za-z]{2,}|ج\.?م/.test(c.innerText || '')); if (!unit) return false
      return unit.getBoundingClientRect().left < e.getBoundingClientRect().left
    })
    if (nd.length) v.push({ check: 'numberDir', ui: 'UI-13', detail: nd.slice(0, 4).map((e) => e.innerText.trim()) })
  }
  return v
}
async function axeRun(p) {
  if (!(await p.evaluate(() => typeof window.axe !== 'undefined'))) await p.addScriptTag({ content: axeSrc })
  return p.evaluate(async () => (await axe.run(document, { resultTypes: ['violations'], exclude: [['nextjs-portal']] })).violations.map((x) => ({ id: x.id, impact: x.impact, n: x.nodes.length, ex: x.nodes.slice(0, 2).map((n) => n.target.join(' ').slice(0, 90)) })))
}

// ---- matrix ----
const VPS = { 320: [320, 568], 375: [375, 812], 390: [390, 844], 430: [430, 932], 1440: [1440, 900] }
const vpList = (process.env.VPS || '320,375,390,430,1440').split(','), themes = (process.env.THEMES || 'light,dark').split(','), locs = (process.env.LOCS || 'en,ar').split(',')
const REDUCED = new Set(['375-light-en', '375-dark-ar', '1440-light-en'])
const FULL_STATES = new Set(['S01', 'S02', 'S03', 'S04', 'S08', 'S09', 'S12', 'S15'])
const only = process.env.STATES ? new Set(process.env.STATES.split(',')) : null

const records = []
let user = null
const flush = () => fs.writeFileSync(OUT_JSON, JSON.stringify({ base: BASE, at: new Date().toISOString(), emailHits, records }, null, 1))
const created = []
async function cleanup() { if (user) { try { await deleteUser(user) } catch (e) { console.error('DELETE FAILED', user.email, String(e).slice(0, 100)) } user = null } }
process.on('SIGINT', async () => { await cleanup(); flush(); process.exit(130) })

async function runVariant(b, vp, theme, loc) {
  const key = `${vp}-${theme}-${loc}`, reduced = REDUCED.has(key)
  const want = (st) => (!only || only.has(st)) && (FULL_STATES.has(st) || reduced)
  user = await createUser(); created.push(user.email.toLowerCase())
  const [width, height] = VPS[vp]
  const ctx = await b.newContext({ viewport: { width, height }, locale: loc === 'ar' ? 'ar-EG' : 'en-US', colorScheme: theme, timezoneId: 'Africa/Cairo' })
  try {
    await ctx.addCookies(await sessionCookies(user.email, user.password))
    await installRoutes(ctx)
    await ctx.addInitScript(([t, l]) => { try { const k = 'buddget-storage'; const j = JSON.parse(localStorage.getItem(k) || '{"state":{},"version":0}'); j.state = j.state || {}; j.state.settings = { ...(j.state.settings || {}), theme: t, language: l }; localStorage.setItem(k, JSON.stringify(j)); document.cookie = 'bdg-lang=' + l + '; path=/' } catch {} }, [theme, loc])
    const p = await ctx.newPage()
    const rec = async (state, extra) => { records.push({ tag: key, state, vp, theme, loc, url: p.url().replace(BASE, ''), ...extra }); flush() }

    // capture: metrics + axe; screenshot only when flagged. marker = selector that must be visible first.
    const capture = async (state, marker, group = state.split('-')[0]) => {
      if (!want(group)) return false
      try {
        await p.locator(marker || 'h1, h2, [role=heading]').filter({ visible: true }).first().waitFor({ state: 'visible', timeout: 15000 }) // R5: first *visible* match (DOM-first can be hidden)
        await p.waitForTimeout(700)
      } catch { await rec(state, { markerMissing: marker || 'heading' }); return false }
      const violations = await p.evaluate(metrics, loc)
      const axeV = await axeRun(p).catch((e) => [{ id: 'axe-error', impact: 'n/a', n: 0, ex: [String(e).slice(0, 80)] }])
      const flagged = violations.length > 0 || axeV.some((x) => x.impact === 'serious' || x.impact === 'critical')
      let shot
      if (flagged) { shot = path.join(EVID, `${key}-${state}.png`); await p.screenshot({ path: shot, fullPage: false }).catch(() => { shot = undefined }) }
      await rec(state, { violations, axe: axeV, flagged, shot: shot && path.relative(ROOT, shot) })
      console.log(`${key} ${state} ${flagged ? 'FLAG ' + violations.map((x) => x.check).join(',') + (axeV.length ? ' axe:' + axeV.map((x) => x.id).join(',') : '') : 'ok'}`)
      return true
    }
    const lockCheck = async (state) => {
      if (!want(state.split('-')[0])) return
      await p.waitForTimeout(500)
      const s = await p.evaluate(() => ({ open: !!document.querySelector('[role=dialog]'), bo: getComputedStyle(document.body).overflow, ho: getComputedStyle(document.documentElement).overflow, bp: getComputedStyle(document.body).position }))
      const leaked = !s.open && (s.bo === 'hidden' || s.ho === 'hidden' || s.bp === 'fixed')
      await rec(state + '-scrolllock', { violations: leaked ? [{ check: 'scrollLockLeak', ui: 'scroll-lock', detail: s }] : [], flagged: leaked })
      if (leaked) console.log(`${key} ${state} FLAG scrollLockLeak`)
    }
    const step = async (state, fn) => { try { return await fn() } catch (e) { await rec(state, { reachFailed: String(e).slice(0, 200) }); console.log(`${key} ${state} REACH-FAILED ${String(e).slice(0, 80)}`); return false } }
    // Primary CTA: the widest enabled-or-not button lowest in the topmost dialog (or page). Works in en and ar.
    const cta = async () => {
      const ok = await p.evaluate(() => {
        document.querySelectorAll('[data-qa-cta]').forEach((e) => e.removeAttribute('data-qa-cta'))
        const dlg = [...document.querySelectorAll('[role=dialog]')].pop(); const scope = dlg || document
        const bs = [...scope.querySelectorAll('button')].filter((e) => { const r = e.getBoundingClientRect(); return r.width >= 200 && r.height > 0 && getComputedStyle(e).visibility !== 'hidden' && !e.closest('[aria-hidden=true]') })
        bs.sort((a, b) => b.getBoundingClientRect().bottom - a.getBoundingClientRect().bottom)
        // R5: skip ghost secondaries ("Maybe later", "I'll add balances later") that sit below the filled primary
        const filled = (e) => { const m = /rgba?\(([^)]+)\)/.exec(getComputedStyle(e).backgroundColor); const c = m ? m[1].split(',').map(Number) : [0, 0, 0, 0]; return c.length < 4 || c[3] > 0 }
        const pick = bs.find(filled) || bs[0]
        if (!pick) return false; pick.setAttribute('data-qa-cta', '1'); return !pick.disabled
      })
      if (!ok) throw new Error('primary CTA missing or disabled')
      await p.locator('[data-qa-cta="1"]').click({ timeout: 8000 }); await p.waitForTimeout(900)
    }
    const byText = (re) => p.locator('button').filter({ hasText: re }).first()
    const contentButtons = () => p.locator('main button:visible, [role=main] button:visible')
    const NAME = 'main input[type=text], main input:not([type]), input[autocomplete=given-name], [role=textbox]'

    // S01 About
    await step('S01', async () => {
      await p.goto(BASE + '/flow', { waitUntil: 'domcontentloaded', timeout: 90000 })
      await p.waitForURL(/\/start/, { timeout: 90000 })
      await capture('S01-empty', NAME)
      const nm = p.locator(NAME).first()
      await nm.fill('Layla'); await capture('S01-filled', NAME)
      await nm.fill('W'.repeat(40)); await capture('S01-longname40', NAME)
      await nm.fill('Layla')
      const other = byText(/^(Other|أخرى|آخر)$/)
      if (await other.isVisible().catch(() => false)) { await other.click(); await capture('S01-other-currency', NAME); await byText(/^(Egypt|مصر)$/).click().catch(() => undefined) }
      await cta()
    })
    // S02 Goals
    await step('S02', async () => {
      await capture('S02-0', 'button[aria-pressed]')
      const g = p.locator('button[aria-pressed]'); await g.nth(0).click(); await g.nth(1).click()
      await capture('S02-2', 'button[aria-pressed="true"]'); await cta()
    })
    // S03 Accounts
    await step('S03', async () => {
      await capture('S03-empty')
      const cash = byText(/^(Cash|نقد|كاش|نقدي)$/); const first = (await cash.isVisible().catch(() => false)) ? cash : contentButtons().first()
      await first.click(); await p.locator('[role=dialog]').first().waitFor({ timeout: 8000 })
      await capture('S03-sheet-cash', '[role=dialog]')
      const radios = p.locator('[role=dialog] [role=radio]')
      for (const [i, n] of [[0, 'bank'], [1, 'wallet']]) { if (await radios.nth(i).isVisible().catch(() => false)) { await radios.nth(i).click(); await capture('S03-sheet-' + n, '[role=dialog]') } }
      const prov = p.locator('[role=dialog] button').filter({ hasText: /^(Bank or wallet|البنك أو المحفظة)/ }).first()
      if (await prov.isVisible().catch(() => false)) { await prov.click(); await capture('S03-provider-picker', '[role=dialog]'); await p.keyboard.press('Escape'); await p.waitForTimeout(500) }
      if (await radios.nth(2).isVisible().catch(() => false)) await radios.nth(2).click()
      await p.locator('[role=dialog] input[inputmode=decimal]').first().fill('5000')
      await cta(); await lockCheck('S03-sheet-closed')
      await capture('S03-list'); await cta()
      await capture('S03-reveal')
      if (!(await p.locator('input[inputmode=decimal]').first().isVisible({ timeout: 3000 }).catch(() => false))) await cta()
    })
    // S04 Income
    await step('S04', async () => {
      await capture('S04-empty', 'input[inputmode=decimal]')
      await p.locator('input[inputmode=decimal]').first().fill('9000')
      const day = p.locator('input[inputmode=numeric]').first()
      if (await day.isVisible().catch(() => false)) { await day.fill('45'); await capture('S04-day45', 'input[inputmode=numeric]'); await day.fill('0'); await capture('S04-day0', 'input[inputmode=numeric]'); await day.fill('25') }
      await capture('S04-filled', 'input[inputmode=decimal]')
      await cta(); await capture('S04-reveal')
      const todayDay = String(new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Cairo', day: 'numeric' }).format(new Date()))
      const back = p.locator('button:visible').first() // R5: DOM-first button can be hidden; Back is the first visible
      await back.click().catch(() => undefined); await p.waitForTimeout(700)
      // R5: Back from Step 6 returns to Income with the amount empty (Continue disabled), so fill it again
      if (await day.isVisible().catch(() => false)) { await p.locator('input[inputmode=decimal]').first().fill('9000'); await day.fill(todayDay); await cta(); await capture('S04-reveal-today') }
      // R5: advance only if Step 6 is not already on screen (otherwise the filled CTA is "Build my budget" and leaves onboarding)
      if (!(await byText(/^(Maybe later|ربما لاحقا|ربما لاحقًا)$/).isVisible().catch(() => false))) await cta().catch(() => undefined)
    })
    await rec('S05', { skipped: 'native only (isNative); Native verification required' })
    // S06 hand-off
    await step('S06', async () => { await capture('S06-handoff', 'button'); })
    // S07 flow setup state: leave the journey, open /flow
    await step('S07', async () => {
      const later = byText(/^(Maybe later|ربما لاحقا|ربما لاحقًا|لاحقا|لاحقًا)$/)
      if (await later.isVisible().catch(() => false)) await later.click(); else await p.locator('button').filter({ hasText: /./ }).last().click()
      await p.waitForTimeout(1500)
      await p.goto(BASE + '/flow', { waitUntil: 'domcontentloaded' }); await p.waitForTimeout(1500)
      await capture('S07-flow')
      const exp = p.locator('button[aria-expanded="false"]').first()
      if (await exp.isVisible().catch(() => false)) { await exp.click(); await capture('S07-expanded') }
    })

    // S08 chooser, S09 opener (+ offline, failure modes)
    const openBudget = async () => { await p.goto(BASE + '/budget-setup', { waitUntil: 'domcontentloaded' }); await p.waitForTimeout(1500) }
    await step('S08', async () => { await openBudget(); await capture('S08-chooser', 'main button, [role=main] button') })
    await step('S09', async () => {
      await ctx.setOffline(true)
      await contentButtons().first().click(); await p.waitForTimeout(900)
      await capture('S09-offline'); await ctx.setOffline(false)
      await openBudget()
      const pick = contentButtons().first(); await pick.click(); await p.waitForTimeout(900)
      const box = p.locator('textarea, main input[type=text]').first()
      await capture('S09-empty', 'textarea, main input[type=text]')
      await box.fill('Freelancer, income changes a lot'); await capture('S09-filled', 'textarea, main input[type=text]')
      for (const [mode, name] of [['fail500', 'failed'], ['quota429', 'quota'], ['empty', 'empty']]) {
        ai.mode = mode; await cta().catch(() => undefined); await p.waitForTimeout(1500); await capture('S09-' + name); }
      ai.mode = 'ok'
      await box.fill('I earn 9000 a month on the 25th, no debts'); await cta()
    })
    // S10-S12: walk cards after the opener answers.
    // R5: card kinds from the live DOM (role=radio in a radiogroup, role=checkbox multi, decimal amount, input[type=range]);
    // the walk stops when the studio sends op "build" (the app's fixed tab bar made the old sticky-bar stop fire on card 2).
    await step('S10', async () => {
      const ops = []
      p.on('request', (r) => { if (r.url().includes('/api/budget/ai')) { try { ops.push(String(JSON.parse(r.postData() || '{}').op ?? '')) } catch {} } })
      await p.waitForTimeout(1500)
      const seen = new Set(); let knownDone = false
      for (let i = 0; i < 30 && !ops.includes('build'); i++) {
        const kind = await p.evaluate(() => {
          const m = document.querySelector('main') || document
          const rg = [...m.querySelectorAll('[role=radiogroup]')]
          if (m.querySelector('input[type=range]')) return 'slider'
          if (m.querySelector('[role=checkbox]')) return 'multi'
          if (m.querySelector('input[inputmode=decimal]')) return rg.length ? 'amounttoggle' : 'amount'
          if (rg.some((g) => g.querySelectorAll('[role=radio]').length > 2)) return 'chips'
          if (rg.length) return 'toggle'
          if (m.querySelectorAll('button[aria-pressed]').length >= 2) return 'pressed'
          return 'other'
        })
        const st = kind === 'other' ? (i === 0 ? 'S11-understood' : `S10-other-${i}`) : `S12-${kind}-${i}`
        if (!seen.has(kind)) { seen.add(kind); await capture(st) } else await capture(st, undefined, 'S12x') // S12x never wanted by want(): cheap skip
        if (!knownDone && kind !== 'other') { // S13: the "What I know" icon button, top right of the card header
          knownDone = true
          const has = await p.evaluate(() => { const m = document.querySelector('main'); if (!m) return false; const bs = [...m.querySelectorAll('button[aria-label]')].filter((b) => { const r = b.getBoundingClientRect(); return r.width > 0 && r.top < 220 && b.querySelector('svg') && r.left > (m.getBoundingClientRect().left + m.getBoundingClientRect().width / 2) }); bs.sort((a, b) => b.getBoundingClientRect().right - a.getBoundingClientRect().right); if (!bs[0]) return false; bs[0].setAttribute('data-qa-known', '1'); return true })
          if (has) { await p.locator('[data-qa-known="1"]').click().catch(() => undefined); await capture('S13-known', '[role=dialog]'); await p.keyboard.press('Escape'); await lockCheck('S13-known-closed') }
        }
        const main = p.locator('main')
        const groups = main.getByRole('radiogroup')
        for (let g = 0; g < (await groups.count()); g++) { const grp = groups.nth(g); if (await grp.getByRole('radio', { checked: true }).count()) continue; await grp.getByRole('radio').first().click({ timeout: 3000 }).catch(() => undefined) }
        if ((await main.getByRole('checkbox').count()) && !(await main.getByRole('checkbox', { checked: true }).count())) await main.getByRole('checkbox').first().click({ timeout: 3000 }).catch(() => undefined)
        if ((await main.locator('button[aria-pressed]').count()) && !(await main.locator('button[aria-pressed=true]').count())) await main.locator('button[aria-pressed]').first().click({ timeout: 3000 }).catch(() => undefined)
        const boxes = main.locator('input[inputmode=decimal]:visible')
        for (let k = 0; k < (await boxes.count()); k++) if (!(await boxes.nth(k).inputValue().catch(() => 'x'))) await boxes.nth(k).fill('100')
        await cta().catch(async () => { await p.waitForTimeout(800) })
        await p.waitForTimeout(600)
      }
    })
    await step('S14', async () => { await capture('S14-building') })
    await step('S15', async () => {
      // R5: review is ready when a wide button sits in a fixed/sticky bar outside a dialog ("Check N flagged" / activate)
      await p.waitForFunction(() => [...document.querySelectorAll('button')].some((b) => { const r = b.getBoundingClientRect(); if (r.width < 200 || !r.height || b.closest('[role=dialog]')) return false; for (let n = b; n; n = n.parentElement) { const ps = getComputedStyle(n).position; if (ps === 'fixed' || ps === 'sticky') return true } return false }), null, { timeout: 40000 }).catch(() => undefined)
      await capture('S15-review')
      const adj = p.locator('main button:visible').filter({ hasText: /Ask Buddgy to change|اطلب من بادجي التعديل|adjust/i }).first()
      if (await adj.isVisible().catch(() => false)) { await adj.click().catch(() => undefined); await capture('S17-adjust', '[role=dialog]'); await p.keyboard.press('Escape'); await lockCheck('S17-adjust-closed') }
      // R5: segment rows ("Open <segment>") open a segment page, not a sheet; pick one with a non-zero amount so it has lines
      const seg = p.locator('main button[aria-label]:visible').filter({ hasText: /[1-9]/ }).first()
      if (await seg.isVisible().catch(() => false)) {
        await seg.click(); await p.waitForTimeout(1000); await capture('S17-segment', 'main')
        const line = p.locator('main button:visible').filter({ hasText: /[1-9]/ }).first()
        if (await line.isVisible().catch(() => false)) { await line.click().catch(() => undefined); await capture('S17-line', '[role=dialog]'); await p.keyboard.press('Escape'); await lockCheck('S17-line-closed') }
        const add = p.locator('main button:visible').filter({ hasText: /^\s*(\+\s*)?(Add to|أضف إلى)/ }).first()
        if (await add.isVisible().catch(() => false)) { await add.click().catch(() => undefined); await capture('S17-addline', '[role=dialog]'); await p.keyboard.press('Escape'); await lockCheck('S17-addline-closed') }
        await p.locator('main button:visible').first().click().catch(() => undefined); await p.waitForTimeout(1000) // "< Budget" back to the overview
      }
    })
    await rec('S16', { skipped: 'build mode needs an account with no income (second seed); not covered by this script' })
    await rec('S18', { skipped: 'missing plan needs the __finance QA hook; not covered by this script' })
    // UI-05 history.back from review, then from the studio opener
    for (const [name, prep] of [['review', null], ['studio', async () => { await openBudget(); await contentButtons().first().click(); await p.waitForTimeout(900) }]]) {
      await step('UI05-' + name, async () => {
        if (prep) await prep()
        const before = new URL(p.url()).pathname, shot = await p.locator('main').innerText().catch(() => '')
        await p.goBack({ timeout: 8000 }).catch(() => undefined); await p.waitForTimeout(1200)
        const after = new URL(p.url()).pathname, shot2 = await p.locator('main').innerText().catch(() => '')
        const left = before.startsWith('/budget-setup') && !after.startsWith('/budget-setup')
        await rec('UI05-' + name, { violations: left ? [{ check: 'historyBackLeavesFlow', ui: 'UI-05', detail: { before, after, screenChanged: shot !== shot2 } }] : [], flagged: left, before, after })
        console.log(`${key} UI05-${name} ${left ? 'FLAG leaves ' + after : 'ok'}`)
      })
    }
  } finally {
    await ctx.close().catch(() => undefined)
    await cleanup()
  }
}

const b = await chromium.launch()
let exit = 0
try {
  for (const vp of vpList) for (const theme of themes) for (const loc of locs) {
    try { await runVariant(b, vp, theme, loc) } catch (e) { records.push({ tag: `${vp}-${theme}-${loc}`, error: String(e).slice(0, 200) }); console.error('variant failed', vp, theme, loc, String(e).slice(0, 120)) }
    flush()
    if (emailHits.length) { console.error('EMAIL ENDPOINT HIT', emailHits); exit = 2; break }
  }
} finally {
  await b.close().catch(() => undefined); await cleanup()
  const left = await stillThere(created).catch(() => -1)
  console.log(`synthetic users left: ${left} (created ${created.length}); records ${records.length}, flagged ${records.filter((r) => r.flagged).length}`)
  if (left !== 0) exit = exit || 3
  flush()
}
process.exit(emailHits.length ? 2 : exit)
