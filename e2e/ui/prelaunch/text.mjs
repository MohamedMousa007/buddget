// Pre-launch wave 2A (C3 copy): the rendered text of every app route, signed in as the seeded WS3 "full" user on a hosted build,
// in each language (light theme, 393x852). Writes OUT/text.json: [{ lang, route, url, text }] with the visible innerText of the page
// (main, header, nav, dialogs) plus aria-labels and placeholders, for the copy checks ("loans", English left in Arabic, bidi samples).
// Usage: QA_BASE=https://dev.buddget.app OUT=<dir> node e2e/ui/prelaunch/text.mjs   (needs e2e/ui/ws3/.user.json, as sweep.mjs)
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import * as L from '../ws3/lib.mjs'

const OUT = process.env.OUT ?? new URL('./out/', import.meta.url).pathname
mkdirSync(OUT, { recursive: true })
const ROUTES = (process.env.ROUTES ?? 'flow,accounts,wealth,savings,debts,goals,budget,budget-setup,budget-history,paydays,subscriptions,expenses,income,investment,reports,notifications,profile,settings,settings/about,settings/ai,settings/data,settings/founders,settings/help,settings/invite,settings/memory,settings/notifications,settings/privacy,settings/pro,settings/pro/usage,settings/profile,settings/rewards,settings/security,settings/sms,start,offline,legal/privacy,legal/terms,i/QATEST1,qa-no-such-page').split(',')
const LANGS = (process.env.LANGS ?? 'en,ar').split(',')
const u = JSON.parse(readFileSync(new URL('../ws3/.user.json', import.meta.url)))
const out = []

const grab = () => {
  const vis = (e) => { const r = e.getBoundingClientRect(); const s = getComputedStyle(e); return r.width > 1 && r.height > 1 && s.visibility !== 'hidden' && !e.closest('[aria-hidden=true],[inert]') }
  const roots = [...document.querySelectorAll('main, header, nav, [role=dialog]')].filter(vis)
  const text = roots.map((r) => r.innerText).join('\n')
  const attrs = [...document.querySelectorAll('[aria-label],[placeholder],[title]')].filter(vis)
    .map((e) => e.getAttribute('aria-label') || e.getAttribute('placeholder') || e.getAttribute('title'))
  return { lang: document.documentElement.lang, title: document.title, text, attrs: [...new Set(attrs)] }
}

const b = await L.browser()
try {
  for (const lang of LANGS) {
    await L.patch('user_settings', 'user_id', u.id, { theme: 'light', language: 'en' })
    const ctx = await b.newContext({ viewport: { width: 393, height: 852 }, deviceScaleFactor: 1, colorScheme: 'light', timezoneId: 'Africa/Cairo', locale: lang === 'ar' ? 'ar-EG' : 'en-US', baseURL: L.BASE, hasTouch: true })
    await ctx.route(/\/api\/flags(\?|$)/, async (route) => {
      let base = {}; try { const r = await route.fetch(); if (r.ok()) base = (await r.json()).flags ?? {} } catch {}
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ flags: { ...base, onboarding_v1: false, onboarding_v2: false } }) })
    })
    const page = await L.signIn(ctx, u.email)
    if (lang !== 'en') {
      await L.patch('user_settings', 'user_id', u.id, { language: lang })
      for (let i = 0; i < 3; i++) { await L.go(page, '/flow'); if ((await page.evaluate(() => document.documentElement.lang)) === lang) break }
    }
    // Stop before any capture unless the seeded data is on screen (CLAUDE.md preview rule 4).
    await L.go(page, '/flow')
    if (!(await page.getByText('Carrefour').filter({ visible: true }).first().waitFor({ timeout: 30000 }).then(() => true, () => false))) throw new Error(`${lang}: seeded data not on screen; stopping`)
    for (const r of ROUTES) {
      try {
        await page.goto('/' + r, { waitUntil: 'domcontentloaded', timeout: 45000 })
        await page.locator('main, h1, [role=dialog]').filter({ visible: true }).first().waitFor({ timeout: 20000 }).catch(() => {})
        await page.waitForLoadState('networkidle', { timeout: 6000 }).catch(() => {})
        await page.waitForTimeout(1200)
        out.push({ lang, route: r, url: page.url().replace(L.BASE, ''), ...(await page.evaluate(grab)) })
      } catch (e) { out.push({ lang, route: r, error: String(e).slice(0, 200) }) }
      console.log(lang, r)
      writeFileSync(OUT + 'text.json', JSON.stringify(out, null, 1))
    }
    await ctx.close()
  }
} finally {
  await b.close()
  await L.patch('user_settings', 'user_id', u.id, { theme: 'light', language: 'en' }).catch(() => {})
}
