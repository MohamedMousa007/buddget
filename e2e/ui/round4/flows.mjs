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
const ai = { mode: 'ok', income: 9000, extra: {} } // mode: ok | fail500 | quota429 | empty; income + extra shape the canned situation reading
async function installRoutes(ctx) {
  await ctx.route((u) => EMAIL_ENDPOINTS.some((p) => u.pathname.includes(p)), (r) => { emailHits.push(new URL(r.request().url()).pathname); return r.abort('blockedbyclient') })
  await ctx.route('**/api/budget/ai', async (r) => {
    const body = r.request().postDataJSON?.() ?? {}
    const op = String(body.op ?? body.operation ?? '')
    if (op.includes('situation')) {
      if (ai.mode === 'fail500') return r.fulfill({ status: 500, contentType: 'application/json', body: '{"error":"qa"}' })
      if (ai.mode === 'quota429') return r.fulfill({ status: 429, contentType: 'application/json', body: '{"error":"quota"}' })
      if (ai.mode === 'empty') return r.fulfill({ status: 200, contentType: 'application/json', body: '{"data":{}}' })
      return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ data: { income: ai.income, incomeType: 'salary', hasDebts: false, ...ai.extra } }) })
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
  const shown = (e) => { if (!vis(e) || e.closest('[hidden],[inert]')) return false; const r = e.getBoundingClientRect(); if (r.width < 4 || r.height < 4 || r.right <= 0 || r.left >= innerWidth) return false; for (let n = e; n && n !== document.body; n = n.parentElement) if (parseFloat(getComputedStyle(n).opacity) === 0) return false; return true }
  const clipped = [...document.querySelectorAll('body *')].filter((e) => e.children.length === 0 && e.clientWidth > 0 && e.scrollWidth > e.clientWidth + 1 && ['hidden', 'clip'].includes(getComputedStyle(e).overflowX) && e.innerText?.trim() && shown(e)).slice(0, 10).map((e) => e.innerText.trim().slice(0, 50))
  if (clipped.length) v.push({ check: 'textClipped', ui: 'UI-17', detail: clipped })
  const chips = [...document.querySelectorAll('[data-slot=option-chip], button.whitespace-nowrap')].filter(vis).filter((e) => { const r = e.getBoundingClientRect(); const p = e.parentElement; return r.right > innerWidth + 1 || r.left < -1 || (p && p.scrollWidth > p.clientWidth + 1 && getComputedStyle(p).overflowX !== 'auto' && getComputedStyle(p).overflowX !== 'scroll') || e.scrollWidth > e.clientWidth + 1 })
  if (chips.length) v.push({ check: 'chipOverflow', ui: 'UI-01', detail: chips.slice(0, 5).map((e) => (e.innerText || '').trim().slice(0, 60)) })
  const rg = [...document.querySelectorAll('[role=radiogroup]')].filter(vis).filter((g) => { const rs = [...g.querySelectorAll('[role=radio]')]; return rs.length && !rs.some((r) => r.tabIndex === 0) })
  if (rg.length) v.push({ check: 'radiogroupNoTabStop', ui: 'UI-02', detail: rg.map((g) => g.getAttribute('aria-label') || '(unnamed)') })
  const slug = [...document.querySelectorAll('[aria-label]')].filter(vis).filter((e) => /^[a-z]+(-[a-z]+)*$/.test(e.getAttribute('aria-label')) && e.getAttribute('aria-label').toLowerCase() !== 'buddget').filter((e) => loc === 'ar' || /-/.test(e.getAttribute('aria-label')))
  if (slug.length) v.push({ check: 'slugAriaLabel', ui: 'UI-14', detail: slug.slice(0, 8).map((e) => e.getAttribute('aria-label')) })
  const dlgs = [...document.querySelectorAll('[role=dialog]')].filter(vis) // a sheet's own overlay/backdrop is not a page bar, and the page behind an open sheet is inert
  const fixedBars = dlgs.length ? [] : [...document.querySelectorAll('body *')].filter((e) => { const s = getComputedStyle(e); return (s.position === 'fixed' || s.position === 'sticky') && vis(e) && e.querySelector('button') && e.getBoundingClientRect().width > innerWidth * 0.4 && e.getBoundingClientRect().bottom > innerHeight * 0.6 && !e.closest('[role=dialog]') && !e.querySelector('[role=dialog]') })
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


// Primary CTA: the widest filled button lowest in the topmost dialog (or page); tags it data-qa-cta. Runs in the page.
function markCta() {
  document.querySelectorAll('[data-qa-cta]').forEach((e) => e.removeAttribute('data-qa-cta'))
  const dlg = [...document.querySelectorAll('[role=dialog]')].pop(); const scope = dlg || document
  const bs = [...scope.querySelectorAll('button')].filter((e) => { const r = e.getBoundingClientRect(); return r.width >= 200 && r.height > 0 && getComputedStyle(e).visibility !== 'hidden' && !e.closest('[aria-hidden=true]') })
  bs.sort((a, b) => b.getBoundingClientRect().bottom - a.getBoundingClientRect().bottom)
  // R5: skip ghost secondaries ("Maybe later", "I'll add balances later") that sit below the filled primary
  const filled = (e) => { const m = /rgba?\(([^)]+)\)/.exec(getComputedStyle(e).backgroundColor); const c = m ? m[1].split(',').map(Number) : [0, 0, 0, 0]; return c.length < 4 || c[3] > 0 }
  const pick = bs.find(filled) || bs[0]
  if (!pick) return { found: false, enabled: false }
  pick.setAttribute('data-qa-cta', '1'); return { found: true, enabled: !pick.disabled }
}

// Keyboard pass per state: Tab through the first 15 focusables (invisible or out of visual order) and, when the primary
// CTA is enabled, keep tabbing (max 40) to prove it is reachable. Only Tab is pressed: nothing is activated.
const FOCUS_N = 15, CTA_TABS = 40
async function focusChecks(p) {
  if (process.env.NOFOCUS) return []
  const out = []
  const cta = await p.evaluate(markCta)
  const dlg = await p.evaluate(() => !![...document.querySelectorAll('[role=dialog]')].length)
  if (!dlg) await p.evaluate(() => { const s = document.createElement('span'); s.tabIndex = -1; document.body.prepend(s); s.focus(); s.remove(); window.scrollTo(0, 0) }) // reset the sequential-focus start to the top
  const info = () => p.evaluate(() => {
    const e = document.activeElement
    if (!e || e === document.body || e === document.documentElement) return null
    const r = e.getBoundingClientRect(); const cs = getComputedStyle(e)
    let fixed = false, hid = cs.visibility === 'hidden' || cs.display === 'none' || !!e.closest('[aria-hidden=true],[hidden]')
    for (let n = e; n && n !== document.body; n = n.parentElement) { const s = getComputedStyle(n); if (s.position === 'fixed' || s.position === 'sticky') fixed = true; if (parseFloat(s.opacity) === 0) hid = true }
    const label = (e.getAttribute('aria-label') || e.innerText || e.getAttribute('placeholder') || e.tagName).replace(/\s+/g, ' ').trim().slice(0, 40)
    const skip = e.tagName === 'A' && /^#/.test(e.getAttribute('href') || '')
    return { label, x: Math.round(r.x), y: Math.round(r.y + (fixed ? 0 : scrollY)), w: Math.round(r.width), h: Math.round(r.height), fixed, hid, skip, tab: e.hasAttribute('data-qa-cta'), rtl: getComputedStyle(document.documentElement).direction === 'rtl', off: r.right <= 0 || r.left >= innerWidth }
  })
  const max = cta.found && cta.enabled ? CTA_TABS : FOCUS_N
  const seen = new Set(), steps = []; let reached = false, stop = ''
  for (let i = 0; i < max; i++) {
    await p.keyboard.press('Tab')
    const f = await info()
    if (!f) { stop = 'left-document'; break }
    const k = f.label + '@' + f.x + ',' + f.y
    if (seen.has(k)) { stop = 'loop'; break }
    seen.add(k); if (i < FOCUS_N) steps.push(f)
    if (f.tab) { reached = true; break }
  }
  const bad = steps.filter((f) => f.hid || f.off || ((f.w < 2 || f.h < 2) && !f.skip)).map((f) => `${f.label} (${f.w}x${f.h}${f.hid ? ' hidden' : ''}${f.off ? ' offscreen' : ''})`)
  if (bad.length) out.push({ check: 'focusInvisible', ui: 'a11y', detail: bad.slice(0, 6) })
  const order = []
  for (let i = 1; i < steps.length; i++) {
    const a = steps[i - 1], b = steps[i]
    if (a.fixed || b.fixed) continue
    if (b.y < a.y - 8) order.push(`${a.label} -> ${b.label} (up ${a.y - b.y}px)`)
    else if (Math.abs(b.y - a.y) <= 8 && (b.rtl ? b.x > a.x + 4 : b.x < a.x - 4)) order.push(`${a.label} -> ${b.label} (against ${b.rtl ? 'rtl' : 'ltr'} row)`)
  }
  if (order.length) out.push({ check: 'focusOrder', ui: 'a11y', detail: order.slice(0, 6) })
  if (cta.found && cta.enabled && !reached) out.push({ check: 'ctaKeyboardUnreachable', ui: 'a11y', detail: `primary CTA not focused within ${max} Tabs (${stop || 'limit'}; ${seen.size} stops)` })
  await p.evaluate(() => { document.activeElement?.blur?.(); window.scrollTo(0, 0) })
  return out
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
const gone = (u) => admin(`/auth/v1/admin/users/${u.id}`).then(() => false, (e) => /-> 404$/.test(e.message))
/** Deletes the current user and confirms it is gone (G4: a DELETE answered 500 and left it alive). Throws CleanupFailed if it stays, so no second user is made. */
async function cleanup() {
  if (!user) return
  for (let i = 0; i < 2; i++) {
    await deleteUser(user).catch((e) => console.error('DELETE FAILED', user.email, String(e).slice(0, 100)))
    if (await gone(user)) { user = null; return }
    await new Promise((r) => setTimeout(r, 2000))
  }
  throw Object.assign(new Error(`synthetic user still on the server after delete: ${user.email}`), { name: 'CleanupFailed' })
}
const lastCleanup = () => cleanup().catch((e) => console.error(String(e).slice(0, 200)))
for (const [sig, code] of [['SIGINT', 130], ['SIGTERM', 143], ['SIGHUP', 129]]) process.on(sig, async () => { await lastCleanup(); flush(); process.exit(code) }) // a killed run still deletes its user
for (const ev of ['uncaughtException', 'unhandledRejection']) process.on(ev, async (e) => { console.error(ev, String(e).slice(0, 200)); await lastCleanup(); flush(); process.exit(1) })

const SCEN_STATES = { noincome: new Set(['S06', 'S16']), conflict: new Set(['S10']), slider: new Set(['S12']) }
const SLIDER_VPS = new Set(['320', '375', '390', '430'])
// Extra scenarios (each its own synthetic user, run after the main variant, never two users alive at once):
//   noincome = 'I don't have regular income' in onboarding, then the budget build mode (S16)
//   conflict = opener reading income 20000 against tracked 5000 (S10 conflict step)
//   slider   = opener reading 'couple, partner shares costs' so the partner-share slider card appears (S12 slider), 320-430 light
const extraScenarios = (vp, theme, loc) => {
  const l = []
  if (REDUCED.has(`${vp}-${theme}-${loc}`)) l.push('noincome', 'conflict')
  if (SLIDER_VPS.has(String(vp)) && theme === 'light') l.push('slider')
  return l.filter((sc) => !only || [...SCEN_STATES[sc]].some((s) => only.has(s)))
}
async function runVariant(b, vp, theme, loc, scen = 'main') {
  const base = `${vp}-${theme}-${loc}`, reduced = REDUCED.has(base)
  const key = scen === 'main' ? base : `${base}-${scen}`
  const want = (st) => (!only || only.has(st)) && (scen === 'main' ? FULL_STATES.has(st) || reduced : SCEN_STATES[scen].has(st))
  ai.mode = 'ok'; ai.income = scen === 'conflict' ? 20000 : 9000; ai.extra = scen === 'slider' ? { household: 'couple', partnerRole: 'shares' } : {}
  const OB_INC = scen === 'conflict' ? 5000 : 9000 // onboarding income: the conflict scenario differs from the opener reading on purpose
  user = await createUser(); created.push(user.email.toLowerCase())
  const [width, height] = VPS[vp]
  const ctx = await b.newContext({ viewport: { width, height }, locale: loc === 'ar' ? 'ar-EG' : 'en-US', colorScheme: theme, timezoneId: 'Africa/Cairo' })
  try {
    await ctx.addCookies(await sessionCookies(user.email, user.password))
    await installRoutes(ctx)
    await ctx.addInitScript(([t, l]) => { try { const k = 'buddget-storage'; const j = JSON.parse(localStorage.getItem(k) || '{"state":{},"version":0}'); j.state = j.state || {}; j.state.settings = { ...(j.state.settings || {}), theme: t, language: l }; localStorage.setItem(k, JSON.stringify(j)); document.cookie = 'bdg-lang=' + l + '; path=/' } catch {} }, [theme, loc])
    const p = await ctx.newPage()
    const rec = async (state, extra) => { records.push({ tag: key, scenario: scen, state, vp, theme, loc, url: p.url().replace(BASE, ''), ...extra }); flush() }

    // capture: metrics + axe; screenshot only when flagged. marker = selector that must be visible first.
    const capture = async (state, marker, group = state.split('-')[0]) => {
      if (!want(group)) { // R9b: a skipped capture still waits for its screen, or the walk races ahead (scenarios left onboarding before Income was saved)
        if (group !== 'S12x') await p.locator(marker || 'h1, h2, [role=heading]').filter({ visible: true }).first().waitFor({ state: 'visible', timeout: 15000 }).then(() => p.waitForTimeout(700)).catch(() => undefined)
        return false
      }
      try {
        await p.locator(marker || 'h1, h2, [role=heading]').filter({ visible: true }).first().waitFor({ state: 'visible', timeout: 15000 }) // R5: first *visible* match (DOM-first can be hidden)
        await p.waitForTimeout(700)
      } catch { await rec(state, { markerMissing: marker || 'heading' }); return false }
      const violations = await p.evaluate(metrics, loc)
      violations.push(...(await focusChecks(p).catch((e) => [{ check: 'focusCheckError', ui: 'harness', detail: String(e).slice(0, 80) }])))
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
    const cta = async () => {
      // R9b: park the pointer first; a hovered ghost button ("I'll add balances later", "I don't have regular income") gets a
      // background and was picked as the primary, so the walk skipped Income and onboarding saved no income
      await p.mouse.move(1, 1); await p.waitForTimeout(300)
      const ok = (await p.evaluate(markCta)).enabled
      if (!ok) throw new Error('primary CTA missing or disabled')
      await p.locator('[data-qa-cta="1"]').click({ timeout: 8000 }); await p.waitForTimeout(900)
    }
    const byText = (re) => p.locator('button').filter({ hasText: re }).first()
    const contentButtons = () => p.locator('main button:visible, [role=main] button:visible')
    const NAME = 'main input[type=text], main input:not([type]), input[autocomplete=given-name], [role=textbox]'
    const NONE_INCOME = /^(I don't have regular income|ليس لدي دخل منتظم)$/
    const LATER = /^(Maybe later|ربما لاحقا|ربما لاحقًا|لاحقا|لاحقًا)$/
    const openBudget = async () => { await p.goto(BASE + '/budget-setup', { waitUntil: 'domcontentloaded' }); await p.waitForTimeout(1500) }
    const toOpener = async () => { await openBudget(); await contentButtons().first().click(); await p.waitForTimeout(900) }
    // R5 gap: step 1 starts in the device language; click the segmented 'العربية' so S01-S06 are measured in Arabic copy and RTL.
    const switchArabic = async () => {
      try {
        await p.getByRole('radio', { name: 'العربية' }).or(p.locator('button').filter({ hasText: /^العربية$/ })).first().click({ timeout: 8000 })
        // R9b: onboarding keeps dir=ltr in Arabic by design (owner-confirmed, a6003db), so wait for Arabic copy, not rtl
        await p.waitForFunction(() => [...document.querySelectorAll('h1, h2')].some((h) => /[؀-ۿ]/.test(h.textContent || '')), null, { timeout: 8000 })
        await p.waitForTimeout(500)
      } catch (e) { console.log(`${key} S01 ar switch failed ${String(e).slice(0, 60)}`) }
      const loc2 = await p.evaluate(() => ({ lang: document.documentElement.lang, dir: document.documentElement.dir }))
      const bad = loc2.dir !== 'rtl'
      await rec('S01-locale', { ...loc2, violations: bad ? [{ check: 'arabicNotApplied', ui: 'i18n', detail: loc2 }] : [], flagged: bad })
    }

    // S01-S04 onboarding (all scenarios); S04 takes the income path of the scenario.
    await step('S01', async () => {
      await p.goto(BASE + '/flow', { waitUntil: 'domcontentloaded', timeout: 90000 })
      await p.waitForURL(/\/start/, { timeout: 90000 })
      await p.locator(NAME).first().waitFor({ state: 'visible', timeout: 15000 })
      if (loc === 'ar') await switchArabic()
      await capture('S01-empty', NAME)
      const nm = p.locator(NAME).first()
      await nm.fill('Layla'); await capture('S01-filled', NAME)
      await nm.fill('W'.repeat(40)); await capture('S01-longname40', NAME)
      await nm.fill('Layla')
      const other = byText(/^(Other|أخرى|آخر)$/)
      if (await other.isVisible().catch(() => false)) { await other.click(); await capture('S01-other-currency', NAME); await byText(/^(Egypt|مصر)$/).click().catch(() => undefined) }
      await cta()
    })
    await step('S02', async () => {
      await capture('S02-0', 'button[aria-pressed]')
      const g = p.locator('button[aria-pressed]'); await g.nth(0).click(); await g.nth(1).click()
      await capture('S02-2', 'button[aria-pressed="true"]'); await cta()
    })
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
    await step('S04', async () => {
      await capture('S04-empty', 'input[inputmode=decimal]')
      if (scen === 'noincome') { await byText(NONE_INCOME).click(); await p.waitForTimeout(1200); return } // S16 path: no income recorded; Step 6 follows
      await p.locator('input[inputmode=decimal]').first().fill(String(OB_INC))
      const day = p.locator('input[inputmode=numeric]').first()
      if (await day.isVisible().catch(() => false)) { await day.fill('45'); await capture('S04-day45', 'input[inputmode=numeric]'); await day.fill('0'); await capture('S04-day0', 'input[inputmode=numeric]'); await day.fill('25') }
      await capture('S04-filled', 'input[inputmode=decimal]')
      await cta(); await capture('S04-reveal')
      if (scen === 'main') {
        const todayDay = String(new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Cairo', day: 'numeric' }).format(new Date()))
        const back = p.getByRole('button', { name: /^(Back|رجوع)$/ }).filter({ visible: true }).first() // R9b: by name; at 1440 the first visible button is the header's profile menu
        await back.click().catch(() => undefined); await p.waitForTimeout(700)
        // R5: Back from Step 6 returns to Income with the amount empty (Continue disabled), so fill it again
        if (await day.isVisible().catch(() => false)) { await p.locator('input[inputmode=decimal]').first().fill(String(OB_INC)); await day.fill(todayDay); await cta(); await capture('S04-reveal-today') }
      }
      // R5: advance only if Step 6 is not already on screen (otherwise the filled CTA is "Build my budget" and leaves onboarding)
      if (!(await byText(LATER).isVisible().catch(() => false))) await cta().catch(() => undefined)
    })
    if (scen === 'main') await rec('S05', { skipped: 'native only (isNative); Native verification required' })
    await step('S06', async () => { await capture(scen === 'noincome' ? 'S06-noincome-handoff' : 'S06-handoff', 'button') })
    await step('S07', async () => { // leave the journey; the Flow setup card is captured in the main scenario only
      const later = byText(LATER)
      if (await later.isVisible().catch(() => false)) await later.click(); else await p.locator('button').filter({ hasText: /./ }).last().click()
      await p.waitForTimeout(1500)
      await p.goto(BASE + '/flow', { waitUntil: 'domcontentloaded' }); await p.waitForTimeout(1500)
      await capture('S07-flow')
      const exp = p.locator('button[aria-expanded="false"]').first()
      if (want('S07') && await exp.isVisible().catch(() => false)) { await exp.click(); await capture('S07-expanded') }
    })

    // S08 chooser, S09 opener (+ offline, failure modes): main scenario
    if (scen === 'main') {
      await step('S08', async () => { await openBudget(); await capture('S08-chooser', 'main button, [role=main] button') })
      await step('S09', async () => {
        await ctx.setOffline(true)
        try { // G4: a failed click left the rest of the variant offline
          await contentButtons().first().click(); await p.waitForTimeout(900)
          await capture('S09-offline'); await ctx.setOffline(false)
        } finally { await ctx.setOffline(false).catch(() => undefined) }
        await openBudget()
        const pick = contentButtons().first(); await pick.click(); await p.waitForTimeout(900)
        const box = p.locator('textarea, main input[type=text]').first()
        await capture('S09-empty', 'textarea, main input[type=text]')
        await box.fill('Freelancer, income changes a lot'); await capture('S09-filled', 'textarea, main input[type=text]')
        for (const [mode, name] of [['fail500', 'failed'], ['quota429', 'quota'], ['empty', 'empty']]) {
          ai.mode = mode; await cta().catch(() => undefined); await p.waitForTimeout(1500); await capture('S09-' + name); }
        ai.mode = 'ok'
        await box.fill(`I earn ${ai.income} a month on the 25th, no debts`); await cta()
      })
    } else if (scen === 'conflict' || scen === 'slider') {
      await step('OPEN', async () => { // opener answered with the scenario's canned reading (conflict: income 20000 vs tracked 5000; slider: couple sharing costs)
        await toOpener()
        await p.locator('textarea, main input[type=text]').first().fill(`I earn ${ai.income} a month on the 25th, no debts`); await cta()
      })
    }

    // S10-S13 card walk. R5: card kinds from the live DOM; the walk stops when the studio sends op "build".
    // conflict scenario: stops after the conflict step is answered (S10-conflict); slider scenario: stops at the slider card (S12-slider).
    if (scen === 'main' || scen === 'conflict' || scen === 'slider') await step('S10', async () => {
      const ops = []
      p.on('request', (r) => { if (r.url().includes('/api/budget/ai')) { try { ops.push(String(JSON.parse(r.postData() || '{}').op ?? '')) } catch {} } })
      await p.waitForTimeout(1500)
      const seen = new Set(); let knownDone = false, sawConflict = false
      const maxCards = scen === 'main' ? 30 : 14
      for (let i = 0; i < maxCards && !ops.includes('build'); i++) {
        const kind = await p.evaluate(() => {
          const m = document.querySelector('main') || document
          const rg = [...m.querySelectorAll('[role=radiogroup]')]
          if (rg.length && /Keep my records for now|أبقِ سجلاتي الآن/.test(m.innerText || '')) return 'conflict'
          if (m.querySelector('input[type=range]')) return 'slider' // precedence over checkbox/pressed: the slider card may also carry chips
          if (m.querySelector('[role=checkbox]')) return 'multi'
          if (m.querySelector('input[inputmode=decimal]')) return rg.length ? 'amounttoggle' : 'amount'
          if (rg.some((g) => g.querySelectorAll('[role=radio]').length > 2)) return 'chips'
          if (rg.length) return 'toggle'
          if (m.querySelectorAll('button[aria-pressed]').length >= 2) return 'pressed'
          return 'other'
        })
        const st = kind === 'conflict' ? 'S10-conflict' : kind === 'other' ? (i === 0 ? 'S11-understood' : `S10-other-${i}`) : `S12-${kind}-${i}`
        const mk = kind === 'slider' ? 'main input[type=range]' : kind === 'conflict' ? 'main [role=radiogroup]' : undefined
        if (!seen.has(kind)) { seen.add(kind); await capture(st, mk) } else await capture(st, mk, 'S12x') // S12x never wanted by want(): cheap skip
        if (kind === 'conflict') sawConflict = true
        if (scen === 'slider' && kind === 'slider') break
        if (scen === 'conflict' && sawConflict && kind !== 'conflict') break
        if (!knownDone && kind !== 'other' && kind !== 'conflict') { // S13: the "What I know" icon button, top right of the card header
          knownDone = true
          const has = await p.evaluate(() => { const m = document.querySelector('main'); if (!m) return false; const bs = [...m.querySelectorAll('button[aria-label]')].filter((b) => { const r = b.getBoundingClientRect(); return r.width > 0 && r.top < 220 && b.querySelector('svg') && r.left > (m.getBoundingClientRect().left + m.getBoundingClientRect().width / 2) }); bs.sort((a, b) => b.getBoundingClientRect().right - a.getBoundingClientRect().right); if (!bs[0]) return false; bs[0].setAttribute('data-qa-known', '1'); return true })
          if (has && want('S13')) { await p.locator('[data-qa-known="1"]').click().catch(() => undefined); await capture('S13-known', '[role=dialog]'); await p.keyboard.press('Escape'); await lockCheck('S13-known-closed') }
        }
        const main = p.locator('main')
        const groups = main.getByRole('radiogroup')
        for (let g = 0; g < (await groups.count()); g++) { const grp = groups.nth(g); if (await grp.getByRole('radio', { checked: true }).count()) continue; await grp.getByRole('radio').first().click({ timeout: 3000 }).catch(() => undefined) }
        if (kind === 'conflict') { await p.waitForTimeout(1200); continue } // the pick settles by itself (no CTA on this step)
        if ((await main.getByRole('checkbox').count()) && !(await main.getByRole('checkbox', { checked: true }).count())) await main.getByRole('checkbox').first().click({ timeout: 3000 }).catch(() => undefined)
        if ((await main.locator('button[aria-pressed]').count()) && !(await main.locator('button[aria-pressed=true]').count())) await main.locator('button[aria-pressed]').first().click({ timeout: 3000 }).catch(() => undefined)
        const boxes = main.locator('input[inputmode=decimal]:visible')
        for (let k = 0; k < (await boxes.count()); k++) if (!(await boxes.nth(k).inputValue().catch(() => 'x'))) await boxes.nth(k).fill('100')
        await cta().catch(async () => { await p.waitForTimeout(800) })
        await p.waitForTimeout(600)
      }
      if (scen === 'conflict' && !sawConflict) await rec('S10-conflict', { note: 'conflict step never appeared (reading income 20000 vs tracked 5000)', noConflictStep: true })
      if (scen === 'slider' && !seen.has('slider')) await rec('S12-slider', { note: 'slider card never appeared (reading: couple, partner shares costs)', noSliderCard: true })
    })

    if (scen === 'noincome') {
      // S16 build mode on an account with no income: chooser, Blank (start screen, empty), Template (needIncome alert).
      await step('S16', async () => {
        const NEED = /Add your income under Flow first|أضف دخلك من صفحة التدفق/
        await openBudget(); await capture('S16-chooser', 'main button, [role=main] button')
        await byText(/Blank|فارغة/).click(); await p.waitForTimeout(1500)
        await capture('S16-blank-start', 'main')
        const empty = byText(/Start empty|ابدأ فارغًا/)
        if (await empty.isVisible().catch(() => false)) { await empty.click(); await p.waitForTimeout(1200); await capture('S16-blank-empty', 'main') }
        await openBudget()
        // R9b: once Blank made a draft, /budget-setup shows the plan overview; the chooser is behind "New plan"
        const tpl = byText(/Template|قالب/)
        if (!(await tpl.isVisible({ timeout: 3000 }).catch(() => false))) { await byText(/^\s*(New plan|خطة جديدة)/).click({ timeout: 8000 }).catch(() => undefined); await p.waitForTimeout(1200) }
        await tpl.click(); await p.waitForTimeout(1500)
        const alert = NEED.test(await p.locator('body').innerText().catch(() => ''))
        await capture('S16-template', 'main')
        const useData = byText(/Use my data|استخدم بياناتي/)
        let alertOnUse = null
        if (await useData.isVisible().catch(() => false)) {
          await capture('S16-build-start', 'main')
          // R9b: the needIncome alert is raised by "Use my data" (PlanFlow.useMyData), not by opening Template
          await useData.click({ timeout: 8000 }).catch(() => undefined); await p.waitForTimeout(1200)
          alertOnUse = NEED.test(await p.locator('body').innerText().catch(() => ''))
          if (alertOnUse) { await capture('S16-needIncome-alert', '[role=dialog], [role=alertdialog]'); await p.keyboard.press('Escape'); await lockCheck('S16-needIncome-closed') }
        }
        await rec('S16-needIncome', { needIncomeAlert: alert, needIncomeAlertOnUseMyData: alertOnUse, flagged: false })
      })
    }

    if (scen === 'main') {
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
      // UI-05 history.back from review, then from the studio opener
      for (const [name, prep] of [['review', null], ['studio', toOpener]]) {
        await step('UI05-' + name, async () => {
          if (prep) await prep()
          const before = new URL(p.url()).pathname, shot = await p.locator('main').innerText({ timeout: 3000 }).catch(() => '')
          await p.goBack({ timeout: 8000 }).catch(() => undefined); await p.waitForTimeout(1200)
          const after = new URL(p.url()).pathname, shot2 = await p.locator('main').innerText({ timeout: 3000 }).catch(() => '')
          const left = before.startsWith('/budget-setup') && !after.startsWith('/budget-setup')
          await rec('UI05-' + name, { violations: left ? [{ check: 'historyBackLeavesFlow', ui: 'UI-05', detail: { before, after, screenChanged: shot !== shot2 } }] : [], flagged: left, before, after })
          console.log(`${key} UI05-${name} ${left ? 'FLAG leaves ' + after : 'ok'}`)
        })
      }
      // S18 missing plan. Discovery found no plan-id route (the builder is client state, URL never changes), so probe the plausible
      // shapes with a random uuid and record what the app does: not-found page, redirect, or a blank page (UI-08).
      await step('S18', async () => {
        if (!want('S18')) return
        const id = crypto.randomUUID()
        const cands = [`/budget-setup?plan=${id}`, `/budget-setup/${id}`, `/budget/${id}`]
        for (const [i, u] of cands.entries()) {
          const resp = await p.goto(BASE + u, { waitUntil: 'domcontentloaded', timeout: 30000 }).catch(() => null)
          await p.waitForTimeout(1800)
          const txt = ((await p.locator('body').innerText({ timeout: 3000 }).catch(() => '')) || '').replace(/\s+/g, ' ').trim()
          const mainN = await p.locator('main').count()
          const mainTxt = mainN ? ((await p.locator('main').first().innerText({ timeout: 3000 }).catch(() => '')) || '').trim() : ''
          const blank = txt.length < 3 || (mainN > 0 && mainTxt.length < 3)
          const route = u.replace(id, ':id')
          await rec(`S18-probe-${i}`, { route, status: resp ? resp.status() : null, finalPath: new URL(p.url()).pathname, mainBlank: blank, text: txt.slice(0, 120), violations: blank ? [{ check: 'blankPage', ui: 'UI-08', detail: route }] : [], flagged: blank })
          await capture(`S18-missing-${i}`, 'body')
        }
        await rec('S18-hook', { finance: await p.evaluate(() => typeof window.__finance !== 'undefined'), note: 'no plan-id route; PlanFlow !view -> null cannot be reached by URL on hosted dev' })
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
  matrix: for (const vp of vpList) for (const theme of themes) for (const loc of locs) {
    const runs = [...(!only || [...only].some((s) => s !== 'S16') ? ['main'] : []), ...extraScenarios(vp, theme, loc)]
    for (const scen of runs) {
      try { await runVariant(b, vp, theme, loc, scen) } catch (e) {
        records.push({ tag: `${vp}-${theme}-${loc}-${scen}`, error: String(e).slice(0, 200) })
        if (e?.name === 'CleanupFailed') { console.error('STOPPING: a synthetic user could not be deleted', String(e).slice(0, 160)); exit = 3; flush(); break matrix }
        console.error('variant failed', vp, theme, loc, scen, String(e).slice(0, 120))
      }
      flush()
      if (emailHits.length) break
    }
    if (emailHits.length) { console.error('EMAIL ENDPOINT HIT', emailHits); exit = 2; break }
  }
} finally {
  await b.close().catch(() => undefined); await lastCleanup()
  const left = await stillThere(created).catch(() => -1)
  console.log(`synthetic users left: ${left} (created ${created.length}); records ${records.length}, flagged ${records.filter((r) => r.flagged).length}`)
  if (left !== 0) exit = exit || 3
  flush()
}
process.exit(emailHits.length ? 2 : exit)
