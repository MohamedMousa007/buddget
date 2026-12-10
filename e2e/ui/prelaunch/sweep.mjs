// Pre-launch wave 1C: every app route (src/app/(app)) signed in as the seeded WS3 "full" user, on a hosted build.
// Per language x theme: one sign-in, every route loaded once; at 360x800, 393x852 and 430x932 a screenshot plus layout checks
// (horizontal overflow, controls off-screen, overlapping controls, clipped or truncated text, touch targets under 44px,
// mixed Arabic and digits samples); axe WCAG 2.1 AA at 393; console errors and page errors with stacks per route.
// Usage: QA_BASE=https://dev.buddget.app node e2e/ui/ws3/seed.mjs w1c && QA_BASE=https://dev.buddget.app node e2e/ui/prelaunch/sweep.mjs
// Env: LANGS=en,ar THEMES=light,dark ROUTES=flow,accounts OUT=<dir>. Theme and language go through user_settings (a pull overwrites
// the local setting). Needs e2e/ui/ws3/.user.json; the seed's user is deleted by the caller (cleanup.ts --mine).
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import * as L from '../ws3/lib.mjs'

const OUT = process.env.OUT ?? new URL('./out/', import.meta.url).pathname
mkdirSync(OUT + 'shots', { recursive: true })
const ALL = ['flow', 'accounts', 'wealth', 'savings', 'debts', 'goals', 'budget', 'budget-setup', 'budget-history', 'paydays', 'subscriptions',
  'expenses', 'income', 'investment', 'reports', 'notifications', 'profile', 'settings', 'settings/about', 'settings/ai', 'settings/data',
  'settings/founders', 'settings/help', 'settings/invite', 'settings/memory', 'settings/notifications', 'settings/privacy', 'settings/pro',
  'settings/pro/usage', 'settings/profile', 'settings/rewards', 'settings/security', 'settings/sms', 'start', 'offline', 'privacy', 'terms',
  'legal/privacy', 'legal/terms', 'reset-password/confirm', 'admin', 'admin/accept', 'i/QATEST1', 'qa-no-such-page']
const ROUTES = process.env.ROUTES ? process.env.ROUTES.split(',') : ALL
const VPS = [[360, 800], [393, 852], [430, 932]]
const LANGS = (process.env.LANGS ?? 'en,ar').split(',')
const THEMES = (process.env.THEMES ?? 'light,dark').split(',')
const axeSrc = readFileSync(new URL('../../../node_modules/axe-core/axe.min.js', import.meta.url), 'utf8')
const u = JSON.parse(readFileSync(new URL('../ws3/.user.json', import.meta.url)))
const out = []

// Runs in the page: layout findings for the current viewport.
const measure = () => {
  const W = innerWidth, H = innerHeight, de = document.documentElement
  const vis = (e) => { const r = e.getBoundingClientRect(); const s = getComputedStyle(e); return r.width > 1 && r.height > 1 && s.visibility !== 'hidden' && s.opacity !== '0' && !e.closest('[aria-hidden=true],[inert]') }
  const label = (e) => (e.getAttribute('aria-label') || e.innerText || e.getAttribute('placeholder') || e.tagName).replace(/\s+/g, ' ').trim().slice(0, 40)
  const inScrollerX = (e) => { for (let n = e.parentElement; n && n !== document.body; n = n.parentElement) { const ox = getComputedStyle(n).overflowX; if ((ox === 'auto' || ox === 'scroll') && n.scrollWidth > n.clientWidth) return true } return false }
  const ctl = [...document.querySelectorAll('button,a[href],[role=button],[role=switch],[role=tab],[role=menuitem],[role=radio],[role=checkbox],input:not([type=hidden]),select,textarea')].filter(vis)
  // touch targets: the box plus any padding area that still hits the element (same idea as e2e/ui/sweep.mjs)
  const eff = (el) => {
    const r = el.getBoundingClientRect(); const cx = r.x + r.width / 2, cy = r.y + r.height / 2
    const hit = (x, y) => { const t = document.elementFromPoint(x, y); return !!t && (t === el || el.contains(t)) }
    let l = 0; while (l < 30 && hit(r.x - l - 1, cy)) l++
    let rr = 0; while (rr < 30 && hit(r.right + rr + 1, cy)) rr++
    let up = 0; while (up < 30 && hit(cx, r.y - up - 1)) up++
    let d = 0; while (d < 30 && hit(cx, r.bottom + d + 1)) d++
    return [Math.round(r.width + l + rr), Math.round(r.height + up + d)]
  }
  const small = ctl.filter((e) => { const r = e.getBoundingClientRect(); return r.y >= 0 && r.bottom <= H && (r.width < 44 || r.height < 44) && !(e.tagName === 'A' && getComputedStyle(e).display === 'inline') })
    .map((e) => { const r = e.getBoundingClientRect(); const [ew, eh] = eff(e); return { t: label(e), w: Math.round(r.width), h: Math.round(r.height), ew, eh } })
    .filter((x) => x.ew < 43 || x.eh < 43) // 1px tolerance: the hit probe steps in whole pixels
  const offscreen = ctl.filter((e) => { const r = e.getBoundingClientRect(); return (r.right > W + 1 || r.left < -1) && !inScrollerX(e) }).map((e) => { const r = e.getBoundingClientRect(); return { t: label(e), l: Math.round(r.left), r: Math.round(r.right) } }).slice(0, 10)
  const onScreen = ctl.filter((e) => { const r = e.getBoundingClientRect(); return r.bottom > 0 && r.top < H })
  // content scrolling under a fixed or sticky bar is normal: compare only controls in the same layer
  const layer = (e) => { for (let n = e; n && n !== document.body; n = n.parentElement) { const p = getComputedStyle(n).position; if (p === 'fixed' || p === 'sticky') return n } return null }
  const overlap = []
  for (let i = 0; i < onScreen.length; i++) for (let j = i + 1; j < onScreen.length; j++) {
    const a = onScreen[i], b = onScreen[j]
    if (a.contains(b) || b.contains(a) || layer(a) !== layer(b)) continue
    const A = a.getBoundingClientRect(), B = b.getBoundingClientRect()
    const ix = Math.min(A.right, B.right) - Math.max(A.left, B.left), iy = Math.min(A.bottom, B.bottom) - Math.max(A.top, B.top)
    if (ix <= 2 || iy <= 2) continue
    const frac = (ix * iy) / Math.min(A.width * A.height, B.width * B.height)
    if (frac < 0.2) continue
    // which one wins a tap at the overlap's centre: the loser is covered
    const x = Math.max(A.left, B.left) + ix / 2, y = Math.max(A.top, B.top) + iy / 2, t = document.elementFromPoint(x, y)
    const top = t && (a.contains(t) ? 'a' : b.contains(t) ? 'b' : 'other')
    overlap.push({ a: label(a), b: label(b), frac: +frac.toFixed(2), top })
    if (overlap.length > 12) break
  }
  const leaves = [...document.querySelectorAll('main *, header *, nav *, [role=dialog] *')].filter((e) => e.children.length === 0 && (e.innerText || '').trim() && vis(e))
  const trunc = leaves.filter((e) => { const s = getComputedStyle(e); return e.scrollWidth > e.clientWidth + 1 && e.clientWidth > 0 && (s.textOverflow === 'ellipsis' || ['hidden', 'clip'].includes(s.overflowX)) })
    .map((e) => ({ t: e.innerText.trim().slice(0, 50), sw: e.scrollWidth, cw: e.clientWidth, ell: getComputedStyle(e).textOverflow === 'ellipsis' })).slice(0, 15)
  const clippedBtn = ctl.filter((e) => e.scrollWidth > e.clientWidth + 2 || e.scrollHeight > e.clientHeight + 4).filter((e) => ['hidden', 'clip'].includes(getComputedStyle(e).overflow) || ['hidden', 'clip'].includes(getComputedStyle(e).overflowX)).map((e) => ({ t: label(e), sw: e.scrollWidth, cw: e.clientWidth, sh: e.scrollHeight, ch: e.clientHeight })).slice(0, 10)
  const bidi = [...new Set(leaves.map((e) => e.innerText.trim()).filter((s) => /[؀-ۿ]/.test(s) && /[0-9٠-٩]/.test(s)))].slice(0, 12)
  return { lang: de.lang, dir: de.dir, dark: de.classList.contains('dark'), hOverflow: de.scrollWidth > de.clientWidth + 1 ? de.scrollWidth - de.clientWidth : 0, small, offscreen, overlap, trunc, clippedBtn, bidi,
    h1: document.querySelectorAll('h1').length, title: document.title, empty: !(document.querySelector('main')?.innerText || '').trim() }
}

const b = await L.browser()
try {
  for (const lang of LANGS) for (const theme of THEMES) {
    const combo = `${lang}-${theme}`
    // L.signIn waits for the English "Profile menu": sign in in English, then switch the account's language and reload (the pull applies it).
    await L.patch('user_settings', 'user_id', u.id, { theme, language: 'en' })
    const ctx = await b.newContext({ viewport: { width: 393, height: 852 }, deviceScaleFactor: 1, colorScheme: theme, timezoneId: 'Africa/Cairo', locale: lang === 'ar' ? 'ar-EG' : 'en-US', baseURL: L.BASE, hasTouch: true })
    await ctx.route(/\/api\/flags(\?|$)/, async (route) => {
      let base = {}; try { const r = await route.fetch(); if (r.ok()) base = (await r.json()).flags ?? {} } catch {}
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ flags: { ...base, onboarding_v1: false, onboarding_v2: false } }) })
    })
    const page = await L.signIn(ctx, u.email)
    page.setDefaultTimeout(15000)
    if (lang !== 'en') {
      await L.patch('user_settings', 'user_id', u.id, { language: lang })
      for (let i = 0; i < 3; i++) {
        await L.go(page, '/flow')
        if ((await page.evaluate(() => document.documentElement.lang)) === lang) break
      }
    }
    let errs = []
    page.on('console', (m) => { if (m.type() === 'error') errs.push({ kind: 'console', text: m.text().slice(0, 500), loc: m.location()?.url ? `${m.location().url}:${m.location().lineNumber}` : '' }) })
    page.on('pageerror', (e) => errs.push({ kind: 'pageerror', text: String(e.message).slice(0, 500), stack: (e.stack || '').slice(0, 1200) }))
    page.on('response', (r) => { if (r.status() >= 400 && !r.url().includes('/_next/static')) errs.push({ kind: 'http', text: `${r.status()} ${r.request().method()} ${r.url().replace(/^https:\/\/[^/]+/, '').split('?')[0]}` }) })
    // Stop before any capture unless the seeded data is on screen (CLAUDE.md preview rule 4).
    await L.go(page, '/flow')
    if (!(await page.getByText('Carrefour').filter({ visible: true }).first().waitFor({ timeout: 30000 }).then(() => true, () => false))) throw new Error(`${combo}: seeded data not on screen; stopping before any capture`)
    for (const r of ROUTES) {
      errs = []
      const rec = { combo, route: r, vps: {} }
      const t0 = Date.now()
      try {
        await page.goto('/' + r, { waitUntil: 'domcontentloaded', timeout: 45000 })
        await page.locator('main, h1, [role=dialog]').filter({ visible: true }).first().waitFor({ timeout: 20000 }).catch(() => {})
        await page.waitForLoadState('networkidle', { timeout: 6000 }).catch(() => {})
        await page.waitForTimeout(1200)
        rec.loadMs = Date.now() - t0
        rec.url = page.url().replace(L.BASE, '')
        for (const [w, h] of VPS) {
          await page.setViewportSize({ width: w, height: h }); await page.waitForTimeout(500)
          const shot = `shots/${combo}-${w}x${h}-${r.replace(/\W+/g, '_')}.png`
          await page.screenshot({ path: OUT + shot })
          rec.vps[`${w}x${h}`] = { shot, ...(await page.evaluate(measure)) }
          if (w === 393) {
            await page.addScriptTag({ content: axeSrc }).catch(() => {})
            rec.axe = await page.evaluate(async () => {
              const res = await window.axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] }, resultTypes: ['violations'] })
              return res.violations.map((v) => ({ id: v.id, impact: v.impact, help: v.help, n: v.nodes.length, ex: v.nodes.slice(0, 3).map((n) => ({ t: n.target.join(' ').slice(0, 100), s: (n.failureSummary || '').split('\n').slice(1, 2).join('').slice(0, 160), h: n.html.slice(0, 120) })) }))
            }).catch((e) => [{ id: 'axe-error', n: 0, help: String(e).slice(0, 200) }])
          }
        }
        await page.setViewportSize({ width: 393, height: 852 })
      } catch (e) { rec.error = String(e).slice(0, 300) }
      rec.errors = errs
      out.push(rec)
      console.log(combo, r, rec.error ? 'ERR ' + rec.error.slice(0, 80) : `${rec.loadMs}ms axe:${(rec.axe || []).length} err:${errs.length}`)
      writeFileSync(OUT + 'sweep.json', JSON.stringify(out, null, 1))
    }
    await ctx.close()
  }
} finally {
  await b.close()
  await L.patch('user_settings', 'user_id', u.id, { theme: 'light', language: 'en' }).catch(() => {})
}
