// Lighthouse mobile (default simulated throttling) on the signed-in main tabs of a hosted build, 3 runs per URL, median kept.
// Signs in with an API session cookie (never a typed password), warms the account's store once, then for every run clears the
// HTTP cache, the service worker and Cache Storage but keeps cookies and localStorage (a returning signed-in user on a cold cache) and runs with disableStorageReset.
// Usage: QA_BASE=https://dev.buddget.app node e2e/perf/lighthouse-app.mjs <dir with lighthouse + chrome-launcher installed>
// Needs e2e/ui/ws3/.user.json (node e2e/ui/ws3/seed.mjs <tag>); writes e2e/perf/out/lighthouse-app.json and one report per URL.
import { createRequire } from 'node:module'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { chromium } from 'playwright'
import * as L from '../ui/ws3/lib.mjs'

const require = createRequire((process.argv[2] ?? process.cwd()) + '/')
const { default: lighthouse } = await import(require.resolve('lighthouse'))
const { launch } = await import(require.resolve('chrome-launcher'))
const BASE = L.BASE
const TABS = (process.env.TABS ?? 'flow,accounts,wealth,debts,budget').split(',')
const RUNS = Number(process.env.RUNS ?? 3)
const OUT = new URL('./out/', import.meta.url).pathname
mkdirSync(OUT + 'lh-app', { recursive: true })
const u = JSON.parse(readFileSync(process.env.USER_FILE ?? new URL('../ui/ws3/.user.json', import.meta.url)))
const GUARD = process.env.GUARD ?? 'Carrefour'
const OUTNAME = process.env.OUTNAME ?? 'lighthouse-app'
await L.patch('user_settings', 'user_id', u.id, { theme: 'light', language: 'en' })

const chrome = await launch({ chromePath: process.env.QA_CHROME ?? '/opt/pw-browsers/chromium', chromeFlags: ['--headless=new', '--no-sandbox'] })
const med = (a) => { const s = [...a].sort((x, y) => x - y); return s[Math.floor(s.length / 2)] }
const out = {}
try {
  const b = await chromium.connectOverCDP(`http://127.0.0.1:${chrome.port}`)
  const ctx = b.contexts()[0]
  // The CDP default context has no baseURL: sign in through a throwaway context to get the auth cookies, then copy them over.
  const tmp = await b.newContext({ baseURL: BASE })
  await (await L.signIn(tmp, u.email)).close()
  await ctx.addCookies(await tmp.cookies())
  await tmp.close()
  const page = await ctx.newPage()
  await page.goto(BASE + '/flow', { waitUntil: 'domcontentloaded' })
  await page.getByRole('button', { name: /^Profile menu/ }).first().waitFor({ timeout: 90000 })
  if (!(await page.getByText(GUARD).filter({ visible: true }).first().waitFor({ timeout: 30000 }).then(() => true, () => false))) throw new Error('seeded data not on screen; stopping')
  const cdp = await ctx.newCDPSession(page)
  await page.goto('about:blank')
  for (const tab of TABS) {
    const runs = []
    for (let i = 0; i < RUNS; i++) {
      await cdp.send('Network.clearBrowserCache')
      // the PWA service worker would answer from Cache Storage: drop it and its caches, keep cookies and localStorage
      await cdp.send('Storage.clearDataForOrigin', { origin: BASE, storageTypes: 'service_workers,cache_storage' })
      const r = await lighthouse(`${BASE}/${tab}`, { port: chrome.port, output: 'json', disableStorageReset: true, onlyCategories: ['performance', 'accessibility', 'best-practices'], formFactor: 'mobile', screenEmulation: { mobile: true, width: 412, height: 823, deviceScaleFactor: 1.75, disabled: false } })
      const a = r.lhr.audits, c = r.lhr.categories
      runs.push({ final: r.lhr.finalDisplayedUrl.replace(BASE, ''), perf: Math.round(c.performance.score * 100), a11y: Math.round(c.accessibility.score * 100), bp: Math.round(c['best-practices'].score * 100),
        fcp: a['first-contentful-paint'].numericValue, lcp: a['largest-contentful-paint'].numericValue, tbt: a['total-blocking-time'].numericValue, cls: a['cumulative-layout-shift'].numericValue,
        si: a['speed-index'].numericValue, tti: a.interactive.numericValue, bytes: a['total-byte-weight'].numericValue, requests: a['network-requests'].details?.items?.length ?? 0,
        jsBytes: (a['network-requests'].details?.items ?? []).filter((x) => x.resourceType === 'Script').reduce((t, x) => t + (x.transferSize ?? 0), 0), inp: a['interaction-to-next-paint']?.numericValue ?? null, lcpEl: a['largest-contentful-paint-element']?.details?.items?.[0]?.items?.[0]?.node?.selector ?? null,
        failing: Object.values(a).filter((x) => x.score !== null && x.score < 0.9 && x.scoreDisplayMode !== 'informative' && x.scoreDisplayMode !== 'manual' && x.scoreDisplayMode !== 'notApplicable').map((x) => x.id) })
      if (i === 0) writeFileSync(`${OUT}lh-app/${OUTNAME}-${tab || 'root'}.json`, JSON.stringify(r.lhr))
      console.log(tab, i, JSON.stringify(runs.at(-1)).slice(0, 220))
    }
    const keys = ['perf', 'a11y', 'bp', 'fcp', 'lcp', 'tbt', 'cls', 'si', 'tti', 'bytes', 'requests', 'jsBytes']
    out[tab || '/'] = { median: Object.fromEntries(keys.map((k) => [k, med(runs.map((x) => x[k]))])), runs }
    writeFileSync(OUT + OUTNAME + '.json', JSON.stringify(out, null, 1))
  }
  await b.close().catch(() => {})
} finally {
  await chrome.kill()
}
