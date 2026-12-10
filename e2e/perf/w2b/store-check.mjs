// Wave 2B G2: on dev, signed in (auth API cookie), check that Settings reaches Delete account, Terms and Privacy, and what the Pro page shows.
import { readFileSync } from 'node:fs'
import * as L from '../../ui/ws3/lib.mjs'
const u = JSON.parse(readFileSync(new URL('../../ui/ws3/.user.json', import.meta.url)))
const shots = process.argv[2]
const b = await L.browser()
const out = {}
try {
  const ctx = await L.context(b, { width: 390, height: 844 })
  const page = await L.signIn(ctx, u.email)
  await page.goto('/flow')
  out.seeded = await page.getByText('Carrefour').filter({ visible: true }).first().waitFor({ timeout: 60000 }).then(() => true, () => false)
  if (!out.seeded) throw new Error('seeded data not on screen; stopping')
  await page.goto('/settings')
  await page.locator('main').filter({ visible: true }).first().waitFor()
  await page.waitForTimeout(2500)
  const vis = async (re) => page.getByText(re).filter({ visible: true }).count()
  out.settings = { deleteAccount: await vis(/delete (my )?account/i), terms: await vis(/^terms/i), privacy: await vis(/privacy/i) }
  out.links = await page.locator('a[href*="/legal/"]').evaluateAll((as) => as.map((a) => a.getAttribute('href')))
  await page.screenshot({ path: `${shots}/settings-full.png`, fullPage: true })
  const del = page.getByRole('button', { name: /delete (my )?account/i }).first()
  if (await del.count()) { await del.scrollIntoViewIfNeeded(); await del.click(); await page.waitForTimeout(1200); out.deleteDialog = await page.getByRole('dialog').filter({ visible: true }).count(); out.deleteDialogText = (await page.getByRole('dialog').filter({ visible: true }).first().innerText().catch(() => '')).slice(0, 300); await page.screenshot({ path: `${shots}/delete-dialog.png` }); await page.keyboard.press('Escape') }
  for (const p of ['/legal/privacy', '/legal/terms']) { const r = await page.goto(p); out[p] = { status: r?.status(), h1: await page.locator('h1').filter({ visible: true }).first().innerText().catch(() => null) } }
  await page.goto('/settings/pro')
  await page.waitForTimeout(4000)
  const txt = await page.locator('main').filter({ visible: true }).first().innerText().catch(() => '')
  out.pro = { prices: [...new Set(txt.match(/(EGP|USD|AED|SAR|QAR|\$|E£)\s?[\d.,]+|[\d.,]+\s?(EGP|USD|AED|SAR|QAR|ج\.م)/g) ?? [])], hasRestore: /restore/i.test(txt), hasTerms: /terms/i.test(txt), hasPrivacy: /privacy/i.test(txt), externalLinks: await page.locator('main a[href^="http"]').evaluateAll((as) => as.map((a) => a.href)) }
  await page.screenshot({ path: `${shots}/pro.png`, fullPage: true })
} finally { await b.close() }
console.log(JSON.stringify(out, null, 1))
