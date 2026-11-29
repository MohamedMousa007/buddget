// Renders each frame (Today / Proposed column) of docs/mockups/owner-round/owner-round-v2.html at 390px, light and dark,
// plus section 5 (desktop) at 1440px. Output: docs/qa/ws3/shots/mock/<section>-<n>-<slug>-<scheme>.png
import { mkdirSync } from 'node:fs'
import { chromium } from 'playwright'
const OUT = new URL('../../../docs/qa/ws3/shots/mock/', import.meta.url).pathname
mkdirSync(OUT, { recursive: true })
const FILE = 'file://' + new URL('../../../docs/mockups/owner-round/owner-round-v2.html', import.meta.url).pathname
const b = await chromium.launch({ executablePath: process.env.PW_CHROMIUM_EXECUTABLE ?? '/opt/pw-browsers/chromium', args: ['--no-sandbox'] })
const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40)
const index = []
for (const [scheme, width] of [['light', 390], ['dark', 390], ['light', 1440]]) {
  const ctx = await b.newContext({ viewport: { width, height: 844 }, colorScheme: scheme, deviceScaleFactor: 1 })
  const page = await ctx.newPage()
  await page.goto(FILE); await page.waitForTimeout(500)
  const sections = await page.locator('section.item').all()
  for (const s of sections) {
    const id = await s.getAttribute('id')
    if (width === 1440 && id !== 'desktop') continue
    const cols = await s.locator('.col').all()
    let n = 0
    for (const c of cols) {
      n++
      const h3 = (await c.locator('h3').first().textContent().catch(() => '')) ?? ''
      // the nearest preceding sub heading ("2b. Accounts: ...")
      const sub = await c.evaluate((el) => { let n = el; while (n && n.previousElementSibling == null && n.parentElement) n = n.parentElement; let p = el.closest('.pair') ?? el; let prev = p.previousElementSibling; while (prev && !prev.matches('h3.sub')) prev = prev.previousElementSibling; return prev?.textContent?.trim() ?? '' })
      const name = `${id}-${String(n).padStart(2, '0')}-${slug(h3)}-${scheme}${width === 1440 ? '-1440' : ''}.png`
      await c.screenshot({ path: OUT + name })
      index.push({ id, sub, h3: h3.trim(), name })
    }
  }
  await ctx.close()
}
console.log(JSON.stringify(index.filter((x) => x.name.endsWith('-light.png') || x.name.endsWith('1440.png')).map((x) => `${x.name} | ${x.sub} | ${x.h3}`), null, 1))
await b.close()
