// Wave 1 re-run (2026-12-10): settles the wave 1C/builder items a screenshot sweep cannot (docs/qa/prelaunch/wave1-rerun).
// Signs in as the seeded WS3 user (e2e/ui/ws3/.user.json, made by `node e2e/ui/ws3/seed.mjs <tag>`), on a hosted build.
//   orb      P2-3/U2: what the floating "Ask Buddgy" button covers at rest and at the end of the scroll (360, 393, 430)
//   zakat    P2-4: the Zakat prompt on /wealth: does it cover the header, Snooze hit area, tab order
//   switch   P2-5: Notification switches: elementFromPoint 10 px above and below each switch
//   header   P3-5/U8: header icon buttons' box and hit area
//   skel     P2-9/P3-8: /settings/pro, /settings/rewards and /settings loaded N times; skeleton still up after load?
//   theme    F4: dark theme set in user_settings, /budget-setup loaded N times; html.dark and the body colour
// Usage: QA_BASE=https://dev.buddget.app OUT=<dir> node e2e/ui/prelaunch/rerun-probes.mjs orb zakat switch header skel theme
// Seeded-data guard: stops unless "Carrefour" (seeded) is visible on Flow. Theme and language are reset in a finally.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import * as L from '../ws3/lib.mjs'

const OUT = process.env.OUT ?? new URL('./out/', import.meta.url).pathname
mkdirSync(OUT, { recursive: true })
const N = Number(process.env.REPEAT ?? 8)
const which = new Set(process.argv.slice(2))
const u = JSON.parse(readFileSync(new URL('../ws3/.user.json', import.meta.url)))
const res = {}
const log = (k, v) => { (res[k] ??= []).push(v); console.log(k, JSON.stringify(v).slice(0, 300)); writeFileSync(OUT + 'probes.json', JSON.stringify(res, null, 1)) }

const go = async (page, path) => {
  await page.goto(path, { waitUntil: 'domcontentloaded', timeout: 45000 })
  await page.locator('main').filter({ visible: true }).first().waitFor({ timeout: 20000 }).catch(() => {})
  await page.waitForLoadState('networkidle', { timeout: 6000 }).catch(() => {})
  await page.waitForTimeout(1200)
}

// In the page: the orb's box and the visible text leaves / controls under it (outside the orb's own fixed layer).
const underOrb = () => {
  const orb = document.querySelector('[aria-label="Ask Buddgy"]')
  if (!orb) return { orb: null }
  const o = orb.getBoundingClientRect()
  const fixedOf = (e) => { for (let n = e; n && n !== document.body; n = n.parentElement) if (getComputedStyle(n).position === 'fixed') return n; return null }
  const vis = (e) => { const r = e.getBoundingClientRect(); const s = getComputedStyle(e); return r.width > 1 && r.height > 1 && s.visibility !== 'hidden' && s.opacity !== '0' && !e.closest('[aria-hidden=true],[inert]') }
  const hits = []
  for (const e of document.querySelectorAll('main *, nav *')) {
    if (orb.contains(e) || e.contains(orb) || fixedOf(e)) continue
    const isLeaf = e.children.length === 0 && (e.innerText || '').trim()
    const isCtl = e.matches('button,a[href],[role=button],input,svg')
    if (!(isLeaf || isCtl) || !vis(e)) continue
    const r = e.getBoundingClientRect()
    const ix = Math.min(r.right, o.right) - Math.max(r.left, o.left), iy = Math.min(r.bottom, o.bottom) - Math.max(r.top, o.top)
    if (ix > 2 && iy > 2) hits.push({ t: (e.getAttribute('aria-label') || e.innerText || e.tagName).replace(/\s+/g, ' ').trim().slice(0, 50), area: Math.round(ix * iy) })
  }
  return { orb: { x: Math.round(o.x), y: Math.round(o.y), w: Math.round(o.width), h: Math.round(o.height) }, hits: hits.sort((a, b) => b.area - a.area).slice(0, 6) }
}

// In the page: the box of an element and how far a tap still lands on it around its centre (hit area).
const hitBox = (sel) => [...document.querySelectorAll(sel)].filter((e) => e.getBoundingClientRect().width > 1).map((el) => {
  const r = el.getBoundingClientRect(); const cx = r.x + r.width / 2, cy = r.y + r.height / 2
  const hit = (x, y) => { const t = document.elementFromPoint(x, y); return !!t && (t === el || el.contains(t)) }
  let l = 0; while (l < 30 && hit(r.x - l - 1, cy)) l++
  let rr = 0; while (rr < 30 && hit(r.right + rr + 1, cy)) rr++
  let up = 0; while (up < 30 && hit(cx, r.y - up - 1)) up++
  let d = 0; while (d < 30 && hit(cx, r.bottom + d + 1)) d++
  return { t: (el.getAttribute('aria-label') || el.closest('label,li,[class*=row]')?.innerText || '').replace(/\s+/g, ' ').trim().slice(0, 40), w: Math.round(r.width), h: Math.round(r.height), hitW: Math.round(r.width + l + rr), hitH: Math.round(r.height + up + d), above10: hit(cx, r.y - 10), below10: hit(cx, r.bottom + 10) }
})

const b = await L.browser()
let ctx
try {
  await L.patch('user_settings', 'user_id', u.id, { theme: 'light', language: 'en' })
  ctx = await b.newContext({ viewport: { width: 393, height: 852 }, deviceScaleFactor: 1, timezoneId: 'Africa/Cairo', locale: 'en-US', baseURL: L.BASE, hasTouch: true })
  await ctx.route(/\/api\/flags(\?|$)/, async (route) => {
    let base = {}; try { const r = await route.fetch(); if (r.ok()) base = (await r.json()).flags ?? {} } catch {}
    await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ flags: { ...base, onboarding_v1: false, onboarding_v2: false } }) })
  })
  const page = await L.signIn(ctx, u.email)
  page.setDefaultTimeout(15000)
  await go(page, '/flow')
  if (!(await page.getByText('Carrefour').filter({ visible: true }).first().waitFor({ timeout: 30000 }).then(() => true, () => false))) throw new Error('seeded data not on screen; stopping before any capture')

  if (which.has('orb')) for (const r of ['flow', 'settings', 'settings/invite', 'wealth', 'accounts', 'debts']) {
    await go(page, '/' + r)
    for (const [w, h] of [[360, 800], [393, 852], [430, 932]]) {
      await page.setViewportSize({ width: w, height: h }); await page.waitForTimeout(400)
      await page.evaluate(() => window.scrollTo(0, 0)); await page.waitForTimeout(300)
      const top = await page.evaluate(underOrb)
      await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight)); await page.waitForTimeout(500)
      const end = await page.evaluate(underOrb)
      const shot = `orb-${r.replace(/\W+/g, '_')}-${w}.png`
      await page.screenshot({ path: OUT + shot })
      log('orb', { route: r, vp: `${w}x${h}`, orb: top.orb, atRest: top.hits, atEnd: end.hits, shot })
    }
    await page.setViewportSize({ width: 393, height: 852 })
  }

  if (which.has('zakat')) {
    await go(page, '/wealth')
    const prompt = page.getByText(/Zakat on silver or gold\?/).filter({ visible: true }).first()
    const shown = await prompt.waitFor({ timeout: 8000 }).then(() => true, () => false)
    const info = shown ? await page.evaluate(() => {
      const t = [...document.querySelectorAll('*')].find((e) => e.children.length === 0 && /Zakat on silver or gold\?/.test(e.textContent || ''))
      const box = t?.closest('[role=region],[role=status],[role=alert],aside,section,div[class*=fixed],div[class*=sticky]') || t?.parentElement?.parentElement
      const pr = box.getBoundingClientRect()
      const hdr = document.querySelector('[aria-label^="Profile menu"]')?.getBoundingClientRect()
      const hdrTop = hdr ? document.elementFromPoint(hdr.x + hdr.width / 2, hdr.y + hdr.height / 2) : null
      let p = box; let pos = 'static'; while (p && p !== document.body) { const s = getComputedStyle(p).position; if (s === 'fixed' || s === 'sticky') { pos = s; break } p = p.parentElement }
      return { prompt: { y: Math.round(pr.y), h: Math.round(pr.height) }, position: pos, header: hdr && { y: Math.round(hdr.y), h: Math.round(hdr.height) }, profileButtonOnTop: !!hdrTop && !!document.querySelector('[aria-label^="Profile menu"]').contains(hdrTop) }
    }) : null
    const snooze = shown ? await page.evaluate(hitBox, '[aria-label*="Snooze" i], [aria-label*="Later" i], [aria-label*="Not now" i]') : []
    // Tab order: how many Tab presses from the top of the page until focus is inside the prompt.
    let tabs = null
    if (shown) {
      await page.evaluate(() => { document.activeElement?.blur(); window.scrollTo(0, 0) })
      for (let i = 1; i <= 80; i++) {
        await page.keyboard.press('Tab')
        if (await page.evaluate(() => /Zakat|silver|gold/i.test(document.activeElement?.closest('section,div')?.innerText?.slice(0, 200) || '') && /Snooze|Silver|Gold|Later/i.test((document.activeElement?.getAttribute('aria-label') || document.activeElement?.innerText || '')))) { tabs = i; break }
      }
    }
    const total = await page.evaluate(() => [...document.querySelectorAll('button,a[href],input,[tabindex="0"]')].filter((e) => e.getBoundingClientRect().width > 0).length)
    await page.setViewportSize({ width: 360, height: 800 }); await page.waitForTimeout(400)
    await page.screenshot({ path: OUT + 'zakat-wealth-360.png' })
    await page.setViewportSize({ width: 393, height: 852 })
    log('zakat', { shown, info, snooze, tabsToReach: tabs, focusables: total, shot: 'zakat-wealth-360.png' })
  }

  if (which.has('switch')) {
    for (const r of ['settings/notifications', 'settings']) {
      await go(page, '/' + r)
      await page.setViewportSize({ width: 360, height: 800 })
      log('switch', { route: r, switches: await page.evaluate(hitBox, '[role=switch]') })
    }
    await page.setViewportSize({ width: 393, height: 852 })
  }

  if (which.has('header')) for (const r of ['flow', 'wealth', 'accounts', 'debts']) {
    await go(page, '/' + r)
    log('header', { route: r, buttons: await page.evaluate(hitBox, 'header button, [aria-label^="Profile menu"], [aria-label="Budget"]') })
  }

  if (which.has('skel')) for (const r of ['settings/pro', 'settings/rewards', 'settings']) {
    for (let i = 0; i < N; i++) {
      await page.goto('about:blank')
      const t0 = Date.now()
      await go(page, '/' + r)
      const s = await page.evaluate(() => ({
        skeletons: [...document.querySelectorAll('[class*=skeleton],[class*=animate-pulse],[data-skeleton]')].filter((e) => e.getBoundingClientRect().height > 4 && e.closest('main')).length,
        membership: /Membership/.test(document.querySelector('main')?.innerText || ''),
        couldnt: /Couldn.t load/i.test(document.querySelector('main')?.innerText || ''),
        planCard: /Pro|Free|trial/i.test(document.querySelector('main')?.innerText?.slice(0, 600) || ''),
      }))
      const shot = s.skeletons ? `skel-${r.replace(/\W+/g, '_')}-${i}.png` : null
      if (shot) await page.screenshot({ path: OUT + shot })
      log('skel', { route: r, i, ms: Date.now() - t0, ...s, shot })
    }
  }

  if (which.has('theme')) {
    await L.patch('user_settings', 'user_id', u.id, { theme: 'dark' })
    for (let i = 0; i < N; i++) {
      await go(page, i % 2 ? '/budget-setup' : '/settings')
      await go(page, '/budget-setup')
      await page.waitForTimeout(2500)
      const s = await page.evaluate(() => ({ dark: document.documentElement.classList.contains('dark'), bodyBg: getComputedStyle(document.body).backgroundColor, mainBg: getComputedStyle(document.querySelector('main') || document.body).backgroundColor, stored: (() => { try { return JSON.parse(localStorage.getItem('buddget-settings') || 'null')?.state?.theme ?? null } catch { return null } })() }))
      const shot = !s.dark ? `theme-${i}.png` : null
      if (shot) await page.screenshot({ path: OUT + shot })
      log('theme', { i, ...s, shot })
    }
  }
} finally {
  await ctx?.close().catch(() => {})
  await b.close()
  await L.patch('user_settings', 'user_id', u.id, { theme: 'light', language: 'en' }).catch(() => {})
}
