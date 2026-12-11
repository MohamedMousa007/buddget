// WS3 design check: captures each mockup "Proposed" state on the real app (PR #69 preview by default).
// Usage: node e2e/ui/ws3/capture.mjs <phase...>   phases: empty full card topup merge plans desktop ar heights
// Needs e2e/ui/ws3/.user.json (seed.mjs) for the seeded phases; the empty phase makes and deletes its own user.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import * as L from './lib.mjs'
const OUT = new URL(`../../../docs/qa/ws3/shots/${process.env.QA_OUT ?? 'app'}/`, import.meta.url).pathname
mkdirSync(OUT, { recursive: true })
const phases = process.argv.slice(2)
const schemes = (process.env.SCHEMES ?? 'light,dark').split(',')
const log = []
const note = (...a) => { const s = a.join(' '); log.push(s); console.log(s) }
const b = await L.browser()
const full = () => { const u = JSON.parse(readFileSync(new URL('./.user.json', import.meta.url))); ids[u.email] = u.id; seeded.add(u.email); return u }

async function ctxFor(email, scheme, width = 390, height = 844, state) {
  const ctx = await b.newContext({ viewport: { width, height }, deviceScaleFactor: 1, colorScheme: scheme, timezoneId: 'Africa/Cairo', locale: 'en-US', baseURL: L.BASE, ...(state ? { storageState: state } : {}) })
  await ctx.route(/\/api\/flags(\?|$)/, async (route) => {
    let base = {}; try { const r = await route.fetch(); if (r.ok()) base = (await r.json()).flags ?? {} } catch {}
    await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ flags: { ...base, onboarding_v1: false } }) })
  })
  return ctx
}
const statePath = (email) => `/tmp/ws3-state-${email.split('@')[0]}.json`
// The app follows the account's theme setting (user_settings.theme), not the system: set it per capture.
const ids = {}
const seeded = new Set()
async function open(email, scheme, width, height) {
  if (ids[email]) await L.patch('user_settings', 'user_id', ids[email], { theme: scheme })
  let ctx, page
  try { ctx = await ctxFor(email, scheme, width, height, statePath(email)); page = await ctx.newPage(); page.setDefaultTimeout(15000); await L.go(page, '/flow')
    if (!(await page.getByRole('button', { name: /^Profile menu/ }).first().isVisible().catch(() => false))) throw new Error('signed out') }
  catch { await ctx?.close(); ctx = await ctxFor(email, scheme, width, height); page = await L.signIn(ctx, email); await ctx.storageState({ path: statePath(email) }) }
  page.setDefaultTimeout(15000)
  if (seeded.has(email)) {
    await L.go(page, '/flow')
    if (!(await page.getByText('Carrefour').first().isVisible({ timeout: 20000 }).catch(() => false))) throw new Error('seeded data not on screen; stopping before any capture')
  }
  return { ctx, page }
}
const settle = async (page, ms = 900) => { await page.waitForTimeout(ms) }
async function dismissNoise(page) {
  for (const _name of [/^Close$/]) {
    const pop = page.getByText('Zakat on silver or gold?')
    if (await pop.isVisible().catch(() => false)) await page.getByRole('button', { name: 'Gold', exact: true }).click().catch(() => {})
  }
  const rate = page.getByText("We couldn't load today's USD rate.")
  if (await rate.isVisible().catch(() => false)) note('noise: USD rate banner shown (preview has no rate source)')
}
async function shot(page, name, { full: fp = false } = {}) {
  await settle(page); await page.screenshot({ path: OUT + name + '.png', fullPage: fp }); note('shot', name)
}
async function heroHeights(page) {
  return page.evaluate(() => [...document.querySelectorAll('main section.rounded-3xl')].filter((s) => s.offsetParent !== null).map((s) => Math.round(s.getBoundingClientRect().height * 100) / 100))
}
async function smallTargets(page, scope = 'body') {
  return page.evaluate((sel) => {
    const root = document.querySelector(sel) ?? document.body
    const out = []
    for (const el of root.querySelectorAll('button, a[href], [role=button], [role=radio], [role=tab], input, [role=switch]')) {
      const r = el.getBoundingClientRect(); if (!r.width || !r.height) continue
      const st = getComputedStyle(el); if (st.visibility === 'hidden' || el.closest('[inert],[aria-hidden=true]')) continue
      if (r.bottom < 0 || r.top > innerHeight) continue
      if (r.width < 44 || r.height < 44) out.push(`${(el.getAttribute('aria-label') || el.textContent || el.tagName).trim().replace(/\s+/g, ' ').slice(0, 40)} ${Math.round(r.width)}x${Math.round(r.height)}`)
    }
    return out
  }, scope)
}
const top = (page) => page.locator('[role=dialog]').last()
const tag = (s) => (s === 'light' ? 'L' : 'D')

// ---------- phase: empty (fresh user, 2a-2f, empty heroes) ----------
async function empty() {
  const u = await L.newUser('empty'); ids[u.email] = u.id
  try {
    for (const s of schemes) {
      const { ctx, page } = await open(u.email, s)
      for (const [p, n] of [['/accounts', '2b-accounts-empty'], ['/debts', '2d-debts-empty'], ['/paydays', '2d-paydays-empty'], ['/savings', '2e-savings-empty'], ['/notifications', '2f-notifications'], ['/budget', '2f-budget-empty']]) {
        await L.go(page, p); await dismissNoise(page); await shot(page, `${n}-${tag(s)}`)
        if (s === 'light') note('targets<44', n, JSON.stringify(await smallTargets(page, 'main')))
      }
      // notifications: Needs you tab
      await L.go(page, '/notifications'); await page.getByRole('tab', { name: /Needs you/ }).click().catch(() => page.getByText(/^Needs you/).first().click().catch(() => {})); await shot(page, `2f-notifications-needs-you-${tag(s)}`)
      // 2a section, no match: Add card > Bank or wallet > search "Banq"
      await L.go(page, '/accounts')
      await page.getByText('Card', { exact: true }).first().click(); await settle(page)
      await shot(page, `2b-card-choice-opens-${tag(s)}`)
      await top(page).getByText('Bank or wallet').click().catch(() => {}); await settle(page)
      await page.getByPlaceholder(/Search banks/).fill('Banq'); await shot(page, `2a-picker-no-match-${tag(s)}`)
      await ctx.close()
    }
  } finally { await L.deleteUser(u.id); note('deleted empty user') }
}

// ---------- phase: full (heroes + hero heights, accounts, bank pages) ----------
async function fullPages() {
  const u = full()
  for (const s of schemes) {
    const { ctx, page } = await open(u.email, s)
    for (const [p, n] of [['/flow', '1-hero-flow'], ['/accounts', '1-hero-accounts'], ['/debts', '1-hero-debts'], ['/goals', '1-hero-goals'], ['/savings', '1-hero-savings']]) {
      await L.go(page, p); await dismissNoise(page); await shot(page, `${n}-${tag(s)}`)
      if (s === 'light') { note('hero px', n, JSON.stringify(await heroHeights(page))); note('targets<44', n, JSON.stringify(await smallTargets(page, 'main'))) }
    }
    // +N chip and exact swap on Accounts
    await L.go(page, '/accounts')
    const plus = page.locator('main').getByRole('button', { name: /^\+\d|more/i }).first()
    if (await plus.isVisible().catch(() => false)) { await plus.click(); await shot(page, `1-hero-accounts-plusN-card-${tag(s)}`); await page.keyboard.press('Escape') } else note('no +N chip visible on Accounts')
    const nw = page.locator('main').getByRole('button', { name: /Net worth/ }).first()
    if (await nw.isVisible().catch(() => false)) { await nw.click(); await page.waitForTimeout(300); await page.screenshot({ path: OUT + `1-hero-accounts-exact-${tag(s)}.png` }); note('hero px after exact swap', JSON.stringify(await heroHeights(page))); await page.waitForTimeout(4500); note('hero after 4.5s', (await nw.innerText().catch(() => '')).replace(/\s+/g, ' ')) } else note('no Net worth button')
    // 3g header and the full Accounts page
    await shot(page, `3g-accounts-banks-header-${tag(s)}`, { full: true })
    // 2c: QNB holds a credit card, no account
    await page.getByRole('button', { name: /^QNB/ }).first().click(); await L.go(page, page.url()); await shot(page, `2c-qnb-bank-page-${tag(s)}`, { full: true })
    // CIB bank page (3c saved / 3d after saving land here)
    await L.go(page, '/accounts'); await page.getByRole('button', { name: /^CIB,/ }).first().click(); await settle(page, 1500); await shot(page, `3d-cib-bank-page-${tag(s)}`, { full: true })
    await ctx.close()
  }
}

// ---------- phase: card (3a-3d, 3g) ----------
async function card() {
  const u = full()
  for (const s of schemes) {
    const { ctx, page } = await open(u.email, s)
    const T = tag(s)
    const fresh = async () => { await L.go(page, '/accounts'); await page.getByRole('button', { name: /^Add card$/ }).first().click(); await settle(page) }
    await fresh(); await shot(page, `3g-add-card-sheet-${T}`)
    if (s === 'light') note('targets<44 add card sheet', JSON.stringify(await smallTargets(page, '[role=dialog]')))
    await top(page).getByText('Bank or wallet').click(); await settle(page); await shot(page, `3a-bank-picker-debit-${T}`)
    await page.getByText('2 accounts', { exact: true }).last().click(); await shot(page, `3b-cib-accounts-${T}`)
    await page.getByText('CIB Current', { exact: true }).last().click(); await shot(page, `3b-back-in-form-${T}`)
    await top(page).getByText('Bank or wallet').click(); await settle(page); await page.getByText('2 accounts', { exact: true }).last().click(); await shot(page, `3b-cib-accounts-currency-egp-${T}`)
    await page.getByText('New CIB account', { exact: true }).last().click(); await shot(page, `3c-form-new-account-${T}`)
    await top(page).getByRole('button', { name: /Next: the account/ }).click(); await shot(page, `3c-account-step-${T}`)
    await page.keyboard.press('Escape'); await shot(page, `3c-back-to-card-form-${T}`)
    // HSBC: a bank with no accounts
    await fresh(); await top(page).getByText('Bank or wallet').click(); await settle(page); await page.getByPlaceholder(/Search banks/).fill('HSBC'); await settle(page); await page.getByText('HSBC Egypt', { exact: true }).last().click(); await shot(page, `3c-hsbc-form-${T}`)
    if (s === 'light' && !process.env.NO_SAVE) {
      await top(page).locator('input').first().click(); await page.keyboard.type('9032')
      await top(page).getByRole('button', { name: /Next: the account/ }).click(); await shot(page, `3c-hsbc-account-step-${T}`)
      await top(page).getByRole('button', { name: /Save account and card/ }).click(); await settle(page, 2500)
      await L.go(page, '/accounts'); await page.locator('main').getByRole('button', { name: /^HSBC/ }).first().click(); await settle(page, 1500); await shot(page, `3c-saved-hsbc-bank-page-${T}`, { full: true })
    }
    // Credit and Prepaid
    await fresh(); await page.getByRole('radio', { name: 'Credit' }).last().click(); await top(page).getByText('Bank or wallet').click(); await settle(page); await page.getByPlaceholder(/Search banks/).fill('CIB'); await settle(page)
    await shot(page, `3d-credit-bank-picker-${T}`)
    await page.getByRole('button', { name: /^CIB/ }).filter({ visible: true }).last().click().catch(() => page.getByText('CIB', { exact: true }).last().click()); await shot(page, `3d-credit-form-${T}`)
    await top(page).evaluate((d) => d.querySelector('[class*=overflow-y]')?.scrollBy(0, 600)).catch(() => {}); await shot(page, `3d-credit-form-scrolled-${T}`)
    await fresh(); await page.getByRole('radio', { name: 'Prepaid' }).last().click(); await top(page).getByText('Bank or wallet').click(); await settle(page); await page.getByPlaceholder(/Search banks/).fill('Banque Misr'); await settle(page)
    await page.getByText('Banque Misr', { exact: true }).last().click(); await shot(page, `3d-prepaid-form-${T}`)
    await top(page).evaluate((d) => d.querySelector('[class*=overflow-y]')?.scrollBy(0, 600)).catch(() => {}); await shot(page, `3d-prepaid-form-scrolled-${T}`)
    await ctx.close()
  }
}

// ---------- phase: inside (3d from inside CIB Current, Debit and Prepaid; one prepaid saved, light only) ----------
async function inside() {
  const u = full()
  for (const s of schemes) {
    const { ctx, page } = await open(u.email, s)
    const T = tag(s)
    await L.go(page, '/accounts'); await page.getByRole('button', { name: /^CIB,/ }).first().click(); await settle(page, 1500)
    await page.getByText('CIB Current', { exact: true }).first().click(); await settle(page); await shot(page, `3d-cib-current-sheet-${T}`)
    const add = top(page).getByRole('button', { name: /Add (a )?card/ }).first()
    if (await add.isVisible().catch(() => false)) await add.click(); else note('no Add card in the CIB Current sheet')
    await settle(page); await shot(page, `3d-inside-debit-${T}`)
    await page.getByRole('radio', { name: 'Prepaid' }).last().click().catch((e) => note('prepaid tab', e.message.slice(0, 80))); await shot(page, `3d-inside-prepaid-${T}`)
    if (s === 'light' && process.env.SAVE_PREPAID) {
      const digits = top(page).locator('input[inputmode=numeric]').first()
      await digits.fill('3').catch(() => {}); await page.keyboard.type('380')
      const bal = top(page).getByRole('textbox', { name: /Balance/ }).first()
      if (await bal.isVisible().catch(() => false)) await bal.fill('500'); else note('no Balance textbox by name')
      await shot(page, `3d-inside-prepaid-filled-${T}`)
      await top(page).getByRole('button', { name: /^Add prepaid card$|^Add card$/ }).last().click().catch((e) => note('save prepaid', e.message.slice(0, 80)))
      await page.waitForTimeout(600); await page.screenshot({ path: OUT + `3d-after-saving-toast-${T}.png` }); note('shot toast')
      await settle(page, 2500); await L.go(page, '/accounts'); await page.getByRole('button', { name: /^CIB,/ }).first().click(); await settle(page, 1500); await shot(page, `3d-cib-bank-page-after-prepaid-${T}`, { full: true })
    }
    await ctx.close()
  }
}

// ---------- phase: topup + merge (3e, 3f) ----------
async function topupMerge() {
  const u = full()
  for (const s of schemes) {
    const { ctx, page } = await open(u.email, s)
    const T = tag(s)
    await L.go(page, '/accounts'); await dismissNoise(page)
    await shot(page, `3e3f-pending-rows-${T}`)
    await page.getByText(/loaded on Banque Misr/).first().click(); await shot(page, `3e-topup-sheet-${T}`)
    if (s === 'light') note('targets<44 topup', JSON.stringify(await smallTargets(page, '[role=dialog]')))
    await top(page).getByText('My account', { exact: true }).first().click().catch(() => {}); await settle(page)
    await shot(page, `3e-my-account-chosen-${T}`)
    const pick = top(page).locator('button').filter({ hasText: /^From/ }).first()
    if (await pick.isVisible().catch(() => false)) { await pick.click(); await shot(page, `3e-my-account-unfolded-${T}`) } else note('no From row to unfold')
    await page.keyboard.press('Escape'); await settle(page)
    await page.getByText(/^Is CIB/).first().click(); await shot(page, `3f-merge-sheet-${T}`)
    if (s === 'light') note('targets<44 merge', JSON.stringify(await smallTargets(page, '[role=dialog]')))
    await page.keyboard.press('Escape')
    await L.go(page, '/flow'); await shot(page, `3e-flow-row-${T}`)
    await ctx.close()
  }
}

// ---------- phase: plans (4) ----------
async function plans() {
  const u = full()
  for (const s of schemes) {
    const { ctx, page } = await open(u.email, s)
    for (let i = 0; i < 4; i++) { await L.go(page, '/budget'); if (!page.url().includes('budget-setup')) break; note('budget redirected to budget-setup, retry', i); await settle(page, 3000) }
    await shot(page, `4-plans-strip-${tag(s)}`)
    if (s === 'light' && !process.env.NO_SAVE) {
      note('targets<44 budget', JSON.stringify(await smallTargets(page, 'main')))
      const w = await page.evaluate(() => [...document.querySelectorAll('main [data-slot=selectable-card]')].map((e) => Math.round(e.getBoundingClientRect().width)))
      note('plan card widths', JSON.stringify(w))
      await page.getByText('Ramadan', { exact: true }).first().click(); await shot(page, `4-plans-tap-ramadan-${tag(s)}`); await page.keyboard.press('Escape')
    }
    await ctx.close()
  }
}

// ---------- phase: desktop (5) ----------
async function desktop() {
  const u = full()
  for (const [w, sc] of [[1279, 'light'], [1280, 'light'], [1440, 'light'], [1920, 'light'], [1280, 'dark'], [1440, 'dark']]) {
    const { ctx, page } = await open(u.email, sc, w, 1000)
    for (const p of ['/flow', '/accounts', '/debts']) {
      await L.go(page, p); await dismissNoise(page); await settle(page, 1200)
      await shot(page, `5-desktop-${p.slice(1)}-${w}${sc === 'dark' ? '-D' : ''}`, { full: true })
      const m = await page.evaluate(() => {
        const vis = (e) => e && e.offsetParent !== null && getComputedStyle(e).visibility !== 'hidden'
        const main = document.querySelector('main'); const hero = main?.querySelector('section.rounded-3xl')
        const hr = hero?.getBoundingClientRect()
        const texts = {}
        for (const t of ['Needs you', 'Coming up', 'Upcoming', 'Categories', 'Set aside', 'Credit cards', 'Other cards', 'Schedule', 'Cleared debts', '1 top up to explain', 'Is CIB', 'loaded on Banque Misr']) {
          texts[t] = [...main.querySelectorAll('*')].filter((e) => vis(e) && e.children.length === 0 && (e.textContent ?? '').trim().startsWith(t)).length
        }
        const content = [...main.querySelectorAll('*')].filter(vis).map((e) => e.getBoundingClientRect()).filter((r) => r.width > 0)
        const left = Math.min(...content.map((r) => r.left)), right = Math.max(...content.map((r) => r.right))
        return { hero: hr && { x: Math.round(hr.left), w: Math.round(hr.width), top: Math.round(hr.top), h: Math.round(hr.height) }, contentLeft: Math.round(left), contentRight: Math.round(right), texts }
      })
      note('desktop', p, w, sc, JSON.stringify(m))
    }
    await ctx.close()
  }
}

// ---------- phase: ar (Arabic, Add card account picked) ----------
async function arabic() {
  const u = full()
  await L.patch('user_settings', 'user_id', u.id, { language: 'ar' })
  try {
    for (const s of schemes) {
      const { ctx, page } = await open(u.email, s)
      await L.go(page, '/accounts'); await settle(page, 1500); await shot(page, `AR-accounts-${tag(s)}`)
      await page.getByRole('button', { name: /^أضف بطاقة$|^إضافة بطاقة$/ }).first().click().catch(async () => { note('AR add card by name failed; trying header buttons'); await page.locator('main button').filter({ hasText: /بطاقة/ }).first().click() })
      await settle(page); await shot(page, `AR-add-card-sheet-${tag(s)}`)
      await top(page).locator('button').filter({ hasText: /البنك|المحفظة/ }).first().click().catch(() => top(page).getByText(/البنك أو المحفظة/).click())
      await settle(page); await page.getByText(/حسابان|2/).filter({ hasText: /حساب/ }).last().click().catch(async () => page.getByText('CIB', { exact: true }).last().click())
      await shot(page, `AR-cib-accounts-${tag(s)}`)
      await page.getByText('CIB Current', { exact: true }).last().click(); await shot(page, `AR-back-in-form-${tag(s)}`)
      note('AR form text', (await top(page).innerText()).replace(/\s+/g, ' ').slice(0, 400))
      await ctx.close()
    }
  } finally { await L.patch('user_settings', 'user_id', u.id, { language: 'en' }) }
}

// ---------- phase: heights (all heroes at 320/360/390, plus largest text) ----------
async function heights() {
  const u = full()
  for (const w of [320, 360, 390]) {
    const { ctx, page } = await open(u.email, 'light', w, 844)
    for (const p of ['/flow', '/accounts', '/debts', '/goals', '/savings']) { await L.go(page, p); await dismissNoise(page); note('hero px', w, p, JSON.stringify(await heroHeights(page))) }
    await ctx.close()
  }
}

const map = { empty, full: fullPages, card, inside, topup: topupMerge, plans, desktop, ar: arabic, heights }
for (const p of phases) { note('== phase', p); try { await map[p]() } catch (e) { note('PHASE FAIL', p, e.message.split('\n')[0].slice(0, 200)) } }
writeFileSync(OUT + `../log-${phases.join('-')}.txt`, log.join('\n') + '\n')
await b.close()
