// WS3 design round 4: the five round-3 leftovers (#13 Cash row, #3 bank tiles at 320, #6 Meeza, #14 bank picker no-match EN/AR,
// #2 Buddgy orb on desktop). Run after round3.mjs (reuses its signed-in state and seeded user). One "CHECK" line per measurement.
import { readFileSync, mkdirSync } from 'node:fs'
import * as L from './lib.mjs'
const SHOTS = process.env.QA_SHOTS ?? '/tmp/ws3-r4/'; mkdirSync(SHOTS, { recursive: true })
const u = JSON.parse(readFileSync(new URL('./.user.json', import.meta.url)))
const STATE = '/tmp/ws3-r3-state.json'
const b = await L.browser()
const out = (id, ok, d) => console.log(`CHECK ${id} ${ok === null ? 'INFO' : ok ? 'PASS' : 'FAIL'} ${d}`)
const page = async (w, h = 844) => { const ctx = await b.newContext({ viewport: { width: w, height: h }, timezoneId: 'Africa/Cairo', baseURL: L.BASE, storageState: STATE }); const p = await ctx.newPage(); p.setDefaultTimeout(15000); return { ctx, p } }
const dlg = (p) => p.locator('[role=dialog]').last()
const step = async (id, f) => { try { await f() } catch (e) { out(id, false, 'script error: ' + e.message.split('\n')[0].slice(0, 160)) } }
const lines = (sel) => `(e) => { const lh = parseFloat(getComputedStyle(e).lineHeight) || parseFloat(getComputedStyle(e).fontSize) * 1.25; return Math.round(e.getBoundingClientRect().height / lh) }`

await step('#13/#3', async () => {
  for (const w of [320, 360, 390]) {
    const { ctx, p } = await page(w)
    await L.go(p, '/accounts'); await p.waitForTimeout(2000)
    const cash = await p.evaluate(() => {
      const t = [...document.querySelectorAll('main *')].find((x) => x.children.length === 0 && /^Cash( on hand)?$/.test(x.textContent.trim())); if (!t) return null
      const row = t.closest('[class*=rounded]') ?? t.parentElement
      const tr = t.getBoundingClientRect(); const lh = parseFloat(getComputedStyle(t).lineHeight) || 22
      const hits = [...row.querySelectorAll('button')].filter((bt) => !bt.contains(t)).map((bt) => bt.getBoundingClientRect()).filter((r) => r.left < tr.right && r.right > tr.left && r.top < tr.bottom && r.bottom > tr.top)
      return { text: t.textContent.trim(), lines: Math.round(tr.height / lh), clipped: t.scrollWidth > t.clientWidth + 1, overlapsButton: hits.length > 0 }
    })
    out('#13', cash && cash.lines <= 1 && !cash.clipped && !cash.overlapsButton, `${w} ${JSON.stringify(cash)}`)
    const tiles = await p.evaluate(() => [...document.querySelectorAll('main button[aria-label]')].filter((x) => /\d (accounts?|cards?)/.test(x.getAttribute('aria-label'))).map((x) => {
      const leaves = [...x.querySelectorAll('*')].filter((e) => e.children.length === 0 && e.textContent.trim() && e.getBoundingClientRect().width)
      const meta = leaves.find((e) => /\d (account|card)/.test(e.textContent)); const name = leaves[0] === meta ? null : leaves.find((e) => !/\d/.test(e.textContent) && e.textContent.trim().length > 1)
      const info = (e) => { if (!e) return null; const lh = parseFloat(getComputedStyle(e).lineHeight) || parseFloat(getComputedStyle(e).fontSize) * 1.3; return { t: e.textContent.trim(), lines: Math.round(e.getBoundingClientRect().height / lh), cut: e.scrollWidth > e.clientWidth + 1 || /…$/.test(e.textContent.trim()) } }
      return { name: info(name), meta: info(meta) }
    }))
    const bad = tiles.filter((t) => (t.name && (t.name.lines > 2 || t.name.cut)) || (t.meta && (t.meta.lines > 2 || t.meta.cut)))
    out('#3', tiles.length > 0 && bad.length === 0, `${w} ${tiles.map((t) => `${t.name?.t}${t.name?.cut ? '(CUT)' : ''}[${t.name?.lines}] / ${t.meta?.t}${t.meta?.cut ? '(CUT)' : ''}[${t.meta?.lines}]`).join(' | ')}`)
    await p.screenshot({ path: SHOTS + `r4-accounts-${w}.png`, fullPage: true })
    await ctx.close()
  }
})

await step('#6/#14', async () => {
  for (const lang of ['en', 'ar']) {
    await L.patch('user_settings', 'user_id', u.id, { language: lang })
    const { ctx, p } = await page(390)
    await L.go(p, '/accounts'); await p.waitForTimeout(2000)
    await p.locator('main button').filter({ hasText: lang === 'en' ? /^\s*Add card\s*$/ : /أضف بطاقة/ }).first().click(); await p.waitForTimeout(900)
    await dlg(p).getByText(lang === 'en' ? 'Bank or wallet' : 'البنك أو المحفظة').click(); await p.waitForTimeout(900)
    if (lang === 'en') {
      // scroll the whole list so every row renders
      const full = await p.evaluate(async () => { const d = [...document.querySelectorAll('[role=dialog]')].pop(); const sc = [...d.querySelectorAll('*')].find((e) => e.scrollHeight > e.clientHeight + 20 && /auto|scroll/.test(getComputedStyle(e).overflowY)); let txt = ''; if (sc) { for (let y = 0; y <= sc.scrollHeight; y += 300) { sc.scrollTop = y; await new Promise((r) => setTimeout(r, 60)); txt += sc.innerText } } else txt = d.innerText; return txt })
      out('#6', !/Meeza/i.test(full), `Debit picker full list ${/Meeza/i.test(full) ? 'lists' : 'has no'} Meeza (${full.length} chars scanned)`)
      await p.getByPlaceholder(/Search/).fill('Meeza'); await p.waitForTimeout(700)
      const s = (await dlg(p).innerText()).replace(/\s+/g, ' ')
      out('#6', !/Meeza (\(debit\)|Prepaid card|Debit card)/i.test(s) && !(await p.getByText(/^Meeza/).filter({ visible: true }).count()), `search "Meeza": ${s.slice(0, 160)}`)
    }
    const q = 'Banqx'
    await p.getByPlaceholder(lang === 'en' ? /Search/ : /ابحث|بحث/).fill(q); await p.waitForTimeout(700)
    await p.screenshot({ path: SHOTS + `r4-bank-picker-nomatch-${lang}.png` })
    const t = (await dlg(p).innerText()).replace(/\s+/g, ' ')
    const btns = await dlg(p).locator('button').allInnerTexts()
    const ok = lang === 'en' ? /No bank called .Banqx./.test(t) && btns.some((x) => /^Add .Banqx.$/.test(x.trim())) : !/Nothing called|لا شيء باسم/.test(t) && btns.some((x) => x.includes(q))
    out('#14', ok, `${lang} bank picker no-match: "${t.slice(t.indexOf(q) - 40 > 0 ? t.indexOf(q) - 40 : 0, t.indexOf(q) + 80)}" buttons: ${btns.map((x) => x.trim()).filter((x) => x.includes(q) || /Add|أضف/.test(x)).join(' | ')}`)
    if (lang === 'ar') {
      // the wallet picker's AR copy for comparison
      await p.keyboard.press('Escape'); await p.keyboard.press('Escape'); await p.waitForTimeout(500)
    }
    await ctx.close()
  }
  await L.patch('user_settings', 'user_id', u.id, { language: 'en' })
})

await step('#2', async () => {
  for (const [w, h] of [[1024, 768], [1280, 800], [1440, 900], [390, 844]]) {
    const { ctx, p } = await page(w, h)
    for (const path of ['/flow', '/accounts', '/budget', '/debts']) {
      await L.go(p, path); await p.waitForTimeout(1500)
      const r = await p.evaluate(() => {
        const orb = [...document.querySelectorAll('[data-no-ptr]')].find((e) => getComputedStyle(e).position === 'fixed')
        const side = [...document.querySelectorAll('aside, nav')].map((e) => e.getBoundingClientRect()).filter((r) => r.left === 0 && r.height > innerHeight * 0.6 && r.width < 300)[0]
        if (!orb) return { orb: null, side: side ? Math.round(side.right) : null }
        const o = orb.getBoundingClientRect()
        const hits = []
        for (const e of document.querySelectorAll('main *, aside a, aside button, nav a, nav button')) {
          if (orb.contains(e) || e.contains(orb) || e.children.length) continue
          const r = e.getBoundingClientRect(); if (!r.width || !r.height || !e.textContent.trim() && e.tagName !== 'svg') continue
          if (r.left < o.right && r.right > o.left && r.top < o.bottom && r.bottom > o.top) hits.push((e.textContent || e.tagName).trim().slice(0, 24))
        }
        return { orb: `${Math.round(o.left)},${Math.round(o.top)} ${Math.round(o.width)}x${Math.round(o.height)}`, inSidebar: !!side && o.right <= side.right + 0.5, side: side ? Math.round(side.right) : null, hits: [...new Set(hits)].slice(0, 6) }
      })
      if (path === '/flow') await p.screenshot({ path: SHOTS + `r4-orb-${w}.png` })
      const desktop = w >= 1024
      out('#2', desktop ? (r.orb ? r.inSidebar && r.hits.length === 0 : null) : null, `${w} ${path} orb ${r.orb ?? 'none'} sidebar right ${r.side ?? 'none'} inSidebar ${r.inSidebar ?? '-'} covers ${JSON.stringify(r.hits ?? [])}`)
    }
    await ctx.close()
  }
})
await b.close()
