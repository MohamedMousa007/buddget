// WS3 design round 3: measured checks for the items left open in round 2 (seeded user from .user.json, plus own users).
// Each check prints one line "CHECK <id> <PASS|FAIL|INFO> <details>". Screenshots go to QA_SHOTS (outside the repo).
import { readFileSync, mkdirSync } from 'node:fs'
import { randomUUID } from 'node:crypto'
import * as L from './lib.mjs'
const SHOTS = process.env.QA_SHOTS ?? '/tmp/ws3-r3/'; mkdirSync(SHOTS, { recursive: true })
const u = JSON.parse(readFileSync(new URL('./.user.json', import.meta.url)))
const b = await L.browser()
const out = (id, ok, d) => console.log(`CHECK ${id} ${ok === null ? 'INFO' : ok ? 'PASS' : 'FAIL'} ${d}`)
let state = null
async function page(w = 390, sc = 'light', h = 844) {
  const ctx = await b.newContext({ viewport: { width: w, height: h }, colorScheme: sc, timezoneId: 'Africa/Cairo', baseURL: L.BASE, ...(state ? { storageState: state } : {}) })
  await ctx.route(/\/api\/flags(\?|$)/, async (r) => { let f = {}; try { const x = await r.fetch(); if (x.ok()) f = (await x.json()).flags ?? {} } catch {} await r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ flags: { ...f, onboarding_v1: false } }) }) })
  let p
  if (!state) { p = await L.signIn(ctx, u.email); await L.go(p, '/flow'); if (!(await p.getByText('Carrefour').first().isVisible({ timeout: 20000 }).catch(() => false))) { console.log('STOP: seeded data not on screen'); process.exit(2) } state = `/tmp/ws3-r3-state.json`; await ctx.storageState({ path: state }) } else { p = await ctx.newPage() }
  p.setDefaultTimeout(15000)
  return { ctx, p }
}
const dlg = (p) => p.locator('[role=dialog]').last()
const shot = (p, n) => p.screenshot({ path: SHOTS + n + '.png' })
const step = async (id, f) => { try { await f() } catch (e) { out(id, false, 'script error: ' + e.message.split('\n')[0].slice(0, 160)) } }

// real hit box: walk out from the centre with elementFromPoint until the point no longer lands on the control
const hitBox = (loc) => loc.evaluate((el) => {
  const r = el.getBoundingClientRect(); const cx = r.left + r.width / 2, cy = r.top + r.height / 2
  const on = (x, y) => { const t = document.elementFromPoint(x, y); return !!t && (t === el || el.contains(t)) }
  let up = 0, dn = 0, lf = 0, rt = 0
  while (up < 80 && on(cx, cy - up - 1)) up++; while (dn < 80 && on(cx, cy + dn + 1)) dn++
  while (lf < 400 && on(cx - lf - 1, cy)) lf++; while (rt < 400 && on(cx + rt + 1, cy)) rt++
  return { w: lf + rt + 1, h: up + dn + 1, vis: `${Math.round(r.width)}x${Math.round(r.height)}` }
})
const hitLine = async (id, label, loc) => { const n = await loc.count(); if (!n) return out(id, null, `${label}: not on screen`); const h = await hitBox(loc.first()); out(id, h.w >= 44 && h.h >= 44, `${label}: hit ${h.w}x${h.h} (visual ${h.vis})`) }

// ---- seed extras: an untracked account (no balance) newer than the rest, as in round 2's failing case
await L.insert('payment_methods', u.id, [{ id: randomUUID(), name: 'HSBC Egypt Current', type: 'bank_account', currency: 'EGP', color: '#db0011', opening_balance: null, opening_at: null }])

// ---- heroes: heights, Debts label, #1 overlap at 320 with cents
await step('hero', async () => {
  for (const w of [320, 360, 390]) {
    const { ctx, p } = await page(w)
    for (const path of ['/flow', '/accounts', '/debts', '/goals', '/savings']) {
      await L.go(p, path); await p.waitForTimeout(1200)
      const h = await p.evaluate(() => [...document.querySelectorAll('main section.rounded-3xl')].filter((s) => s.offsetParent).map((s) => Math.round(s.getBoundingClientRect().height * 100) / 100)[0])
      out('hero-height', h >= 150.5 && h <= 151.5, `${w} ${path} ${h}px`)
      if (path === '/debts' && w === 390) { const lbl = await p.locator('main section.rounded-3xl').first().innerText(); out('debts-label', /^YOU OWE/i.test(lbl.trim()), `label "${lbl.trim().split('\n')[0]}"`) }
    }
    await ctx.close()
  }
})
await step('#1', async () => {
  // big figures with cents: a large spend this month on Flow; Accounts free-to-spend carries cents from the USD rate
  await L.insert('expenses', u.id, [{ amount: 123456.78, description: 'Car service', category: 'Transport', expense_date: new Date().toISOString().slice(0, 10), currency: 'EGP' }])
  for (const w of [320, 360]) {
    const { ctx, p } = await page(w)
    for (const path of ['/accounts', '/flow']) {
      await L.go(p, path); await p.waitForTimeout(1500)
      const r = await p.evaluate(() => {
        const row = document.querySelector('main section.rounded-3xl .mt-1\\.5'); if (!row) return null
        const kids = [...row.children].filter((k) => k.getBoundingClientRect().width > 0)
        const a = kids[0].getBoundingClientRect(), z = kids[kids.length - 1].getBoundingClientRect()
        const clip = [...row.querySelectorAll('*')].some((e) => e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).overflow !== 'visible')
        return { gap: Math.round((z.left - a.right) * 10) / 10, left: kids[0].innerText.replace(/\s+/g, ' '), right: kids[kids.length - 1].innerText.replace(/\s+/g, ' '), clip }
      })
      await shot(p, `n1-${path.slice(1)}-${w}`)
      out('#1', r && r.gap >= 0 && !r.clip, r ? `${w} ${path} "${r.left}" | "${r.right}" gap ${r.gap}px clipped:${r.clip}` : `${w} ${path} row not found`)
    }
    await ctx.close()
  }
})

// ---- add card: #5 hint, #6 Meeza, #14 copy, #11 hit boxes in the sheet
await step('card', async () => {
  const { ctx, p } = await page(390)
  const fresh = async () => { await L.go(p, '/accounts'); await p.getByRole('button', { name: /^Add card$/ }).first().click(); await p.waitForTimeout(800) }
  await fresh()
  await hitLine('#11', 'sheet close (Add card)', dlg(p).getByRole('button', { name: /^Close$/ }))
  for (const t of ['Debit', 'Credit', 'Prepaid']) await hitLine('#11', `type ${t}`, p.getByRole('radio', { name: t }).last())
  await hitLine('#11', 'Modern', dlg(p).getByRole('radio', { name: 'Modern' }).or(dlg(p).getByRole('tab', { name: 'Modern' })).or(dlg(p).getByRole('button', { name: 'Modern', exact: true })))
  await dlg(p).getByText('Bank or wallet').click(); await p.waitForTimeout(800)
  const list = await p.locator('[role=dialog]').last().innerText()
  out('#6', !/Meeza/i.test(list), `Debit picker ${/Meeza/i.test(list) ? 'lists' : 'has no'} Meeza (Popular: ${(list.match(/POPULAR[^]*?ALL PROVIDERS/i)?.[0] ?? '').replace(/\s+/g, ' ').slice(0, 120)})`)
  await p.getByPlaceholder(/Search/).fill('Meeza'); await p.waitForTimeout(600)
  out('#6', !(await p.getByText(/^Meeza/).filter({ visible: true }).count()), 'search "Meeza" in the Debit picker')
  await p.getByPlaceholder(/Search/).fill('Banqx'); await p.waitForTimeout(600); await shot(p, 'n14-bank-picker')
  const t1 = (await p.locator('[role=dialog]').last().innerText()).replace(/\s+/g, ' ')
  out('#14', /No bank called .Banqx./.test(t1), `bank picker no-match: "${t1.match(/(No bank called|Nothing called)[^.]*?(?=Add|Not listed|$)/)?.[0] ?? t1.slice(-120)}"`)
  await p.keyboard.press('Escape'); await p.waitForTimeout(400)
  // #5 HSBC hint
  await fresh(); await dlg(p).getByText('Bank or wallet').click(); await p.waitForTimeout(700); await p.getByPlaceholder(/Search/).fill('HSBC'); await p.waitForTimeout(600)
  await p.getByText('HSBC Egypt', { exact: true }).last().click(); await p.waitForTimeout(700)
  // HSBC now has an account (seeded above): pick New HSBC account if the sheet opens
  const nw = p.getByText(/^New HSBC/).last(); if (await nw.isVisible().catch(() => false)) { await nw.click(); await p.waitForTimeout(600) }
  await dlg(p).locator('input').first().click(); await p.keyboard.type('9032')
  await dlg(p).getByRole('button', { name: /Next: the account/ }).click(); await p.waitForTimeout(900); await shot(p, 'n5-hsbc-account-step')
  const s5 = (await dlg(p).innerText()).replace(/\s+/g, ' ')
  out('#5', /messages show the account number/i.test(s5), `HSBC account step: ${s5.slice(0, 220)}`)
  await p.keyboard.press('Escape'); await p.waitForTimeout(500)
  await fresh(); await dlg(p).getByText('Bank or wallet').click(); await p.waitForTimeout(700)
  await p.getByText('2 accounts', { exact: true }).last().click(); await p.waitForTimeout(700)
  await p.getByText('New CIB account', { exact: true }).last().click(); await p.waitForTimeout(600)
  await dlg(p).getByRole('button', { name: /Next: the account/ }).click(); await p.waitForTimeout(900); await shot(p, 'n5-cib-account-step')
  out('#5', null, `CIB account step: ${(await dlg(p).innerText()).replace(/\s+/g, ' ').slice(0, 220)}`)
  await ctx.close()
  // wallet picker copy: Add account > Wallet
  const { ctx: c2, p: p2 } = await page(390)
  await L.go(p2, '/accounts'); await p2.getByRole('button', { name: /^Add account$/ }).first().click(); await p2.waitForTimeout(800)
  const w = dlg(p2).getByText('Wallet', { exact: true }).first(); if (await w.isVisible().catch(() => false)) { await w.click(); await p2.waitForTimeout(500) }
  const pick = dlg(p2).getByText(/Bank or wallet|^Wallet$|Provider|Choose/).last(); await pick.click().catch(() => {}); await p2.waitForTimeout(700)
  const search = p2.getByPlaceholder(/Search/); if (await search.isVisible().catch(() => false)) {
    await search.fill('Walletx'); await p2.waitForTimeout(600); await shot(p2, 'n14-wallet-picker')
    const t2 = (await p2.locator('[role=dialog]').last().innerText()).replace(/\s+/g, ' ')
    out('#14', /No (bank|wallet|bank or wallet) called .Walletx./i.test(t2), `wallet picker no-match: "${t2.slice(-140)}"`)
  } else out('#14', null, 'wallet picker search not reached')
  await c2.close()
})

// ---- #9 top-up default source, #11 sheet close; merge sheet close
await step('#9', async () => {
  const { ctx, p } = await page(390)
  await L.go(p, '/accounts'); await p.waitForTimeout(3000)
  await p.getByText(/loaded on Banque Misr/).first().click(); await p.waitForTimeout(900); await shot(p, 'n9-topup')
  const t = (await dlg(p).innerText()).replace(/\s+/g, ' ')
  const from = t.match(/From (.*?)(Set balance|[\d,.]+ \w+ free)/)?.slice(1).join(' ') ?? '(no From row)'
  const checked = await dlg(p).locator('[role=radio][aria-checked=true]').allInnerTexts()
  out('#9', !/HSBC|Set balance/.test(from), `preselected: ${checked.map((x) => x.split('\n')[0]).join(', ') || 'none'}; source: ${from}`)
  await hitLine('#11', 'sheet close (Top up)', dlg(p).getByRole('button', { name: /^Close$/ }))
  await p.keyboard.press('Escape'); await p.waitForTimeout(500)
  await p.getByText(/^Is CIB/).first().click(); await p.waitForTimeout(800)
  await hitLine('#11', 'sheet close (Merge)', dlg(p).getByRole('button', { name: /^Close$/ }))
  await ctx.close()
})

// ---- #11 segmented controls, #13 Cash row, #24 bank list shift, #3 tile meta, #2 orb
await step('screens', async () => {
  for (const w of [320, 390]) {
    const { ctx, p } = await page(w)
    await L.go(p, '/flow'); await hitLine('#11', `${w} Flow tab All`, p.locator('main').getByRole('tab', { name: 'All' }).or(p.locator('main').getByRole('radio', { name: 'All' })).or(p.locator('main').getByRole('button', { name: 'All', exact: true })))
    await L.go(p, '/debts'); await hitLine('#11', `${w} Debts tab Borrow`, p.locator('main').getByRole('tab', { name: /Borrow/ }).or(p.locator('main').getByRole('button', { name: /^Borrow/ })))
    await L.go(p, '/budget'); await hitLine('#11', `${w} Budget Month`, p.locator('main').getByRole('tab', { name: 'Month' }).or(p.locator('main').getByRole('button', { name: 'Month', exact: true })))
    await L.go(p, '/notifications'); await hitLine('#11', `${w} Mark all read`, p.getByRole('button', { name: /Mark all read/ }))
    // #24: Banks heading position from first paint for 8s
    await p.goto('/accounts', { waitUntil: 'domcontentloaded' })
    const ys = []
    for (let i = 0; i < 40; i++) { ys.push(await p.evaluate(() => { const h = [...document.querySelectorAll('main *')].find((e) => e.children.length === 0 && e.textContent.trim() === 'Banks'); return h ? Math.round(h.getBoundingClientRect().top + scrollY) : null })); await p.waitForTimeout(200) }
    const seen = ys.filter((y) => y !== null); const moves = seen.filter((y, i) => i && y !== seen[i - 1]).length
    out('#24', moves === 0, `${w} Banks heading y over 8s: first ${seen[0]}, last ${seen[seen.length - 1]}, ${moves} moves`)
    // #13 Cash row: title lines
    const cash = await p.evaluate(() => { const e = [...document.querySelectorAll('main *')].find((x) => x.children.length === 0 && /^Cash( on hand)?$/.test(x.textContent.trim())); if (!e) return null; const lh = parseFloat(getComputedStyle(e).lineHeight) || 20; return { t: e.textContent.trim(), lines: Math.round(e.getBoundingClientRect().height / lh), clip: e.scrollWidth > e.clientWidth + 1 } })
    out('#13', cash && cash.lines === 1 && !cash.clip, `${w} Cash row: ${JSON.stringify(cash)}`)
    // #3 tile meta
    const metas = await p.evaluate(() => [...document.querySelectorAll('main button[aria-label]')].filter((x) => /accounts?|cards?/.test(x.getAttribute('aria-label'))).map((x) => { const m = [...x.querySelectorAll('*')].find((e) => e.children.length === 0 && /account|card/.test(e.textContent)); return m ? { t: m.textContent.trim(), cut: m.scrollWidth > m.clientWidth + 1 } : null }).filter(Boolean))
    out('#3', metas.length && !metas.some((m) => m.cut), `${w} tile meta: ${metas.map((m) => (m.cut ? 'CUT ' : '') + m.t).join(' | ')}`)
    await shot(p, `n3-accounts-${w}`)
    await ctx.close()
  }
  // #2 orb vs sidebar and content, phone and desktop
  for (const [w, h] of [[390, 844], [1440, 900], [1280, 800]]) {
    const { ctx, p } = await page(w, 'light', h)
    for (const path of ['/accounts', '/budget', '/flow']) {
      await L.go(p, path); await p.waitForTimeout(1500)
      const r = await p.evaluate(() => {
        const orb = [...document.querySelectorAll('[data-no-ptr]')].find((e) => getComputedStyle(e).position === 'fixed' && e.offsetParent !== undefined)
        if (!orb) return { orb: null }
        const o = orb.getBoundingClientRect()
        const hits = []
        for (const e of document.querySelectorAll('nav a, aside a, main button, main a, main [role=button], main p, main span')) {
          if (orb.contains(e) || e.contains(orb)) continue
          const r = e.getBoundingClientRect(); if (!r.width || !r.height) continue
          if (r.left < o.right && r.right > o.left && r.top < o.bottom && r.bottom > o.top) hits.push((e.getAttribute('aria-label') || e.textContent || e.tagName).trim().replace(/\s+/g, ' ').slice(0, 30))
        }
        return { orb: `${Math.round(o.left)},${Math.round(o.top)} ${Math.round(o.width)}x${Math.round(o.height)}`, hits: [...new Set(hits)].slice(0, 6) }
      })
      await shot(p, `n2-${path.slice(1)}-${w}`)
      out('#2', !r.orb || r.hits.length === 0, `${w} ${path} orb ${r.orb ?? 'not shown'} overlaps: ${JSON.stringify(r.hits ?? [])}`)
    }
    await ctx.close()
  }
})

// ---- #21 Arabic
await step('#21', async () => {
  await L.patch('user_settings', 'user_id', u.id, { language: 'ar' })
  try {
    const { ctx, p } = await page(390)
    await L.go(p, '/accounts'); await p.waitForTimeout(2500)
    await p.locator('main button').filter({ hasText: /أضف بطاقة/ }).first().click(); await p.waitForTimeout(900)
    await dlg(p).getByText('البنك أو المحفظة').click(); await p.waitForTimeout(900)
    await p.getByText('CIB', { exact: true }).filter({ visible: true }).last().click(); await p.waitForTimeout(900)
    await p.getByText('CIB Current', { exact: true }).last().click(); await p.waitForTimeout(900); await shot(p, 'n21-ar-form')
    const t = (await dlg(p).innerText()).replace(/\s+/g, ' ')
    out('#21', t.includes('بطاقة خصم CIB'), `AR default name ${t.includes('بطاقة خصم CIB') ? '"بطاقة خصم CIB"' : 'not "بطاقة خصم CIB"'}; form: ${t.slice(0, 260)}`)
    await ctx.close()
  } finally { await L.patch('user_settings', 'user_id', u.id, { language: 'en' }) }
})

// ---- #25 /budget right after sign-in (fresh session each time)
await step('#25', async () => {
  let ok = 0
  for (let i = 0; i < 5; i++) {
    const ctx = await L.context(b); const p = await L.signIn(ctx, u.email)
    await p.goto('/budget', { waitUntil: 'domcontentloaded' }); await p.waitForTimeout(4000)
    const url = p.url().split('.app')[1]; const strip = await p.getByText('Plans', { exact: true }).first().isVisible().catch(() => false)
    if (!url.includes('budget-setup') && strip) ok++
    console.log(`  attempt ${i + 1}: ${url} plans strip ${strip}`)
    await ctx.close()
  }
  out('#25', ok === 5, `${ok}/5 attempts stayed on /budget with the plans strip`)
})
await b.close()
