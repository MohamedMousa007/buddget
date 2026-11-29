// WS3 design round 2 extras (run after capture.mjs on the seeded user in .user.json):
// debt-only Accounts guide (own user), Arabic Add card light/dark, prepaid saves with long provider names (server rows),
// and the hero "+N" chip with long notes (amounts made large with the service role) at 320/360.
import { readFileSync } from 'node:fs'
import * as L from './lib.mjs'
const OUT = new URL(`../../../docs/qa/ws3/shots/${process.env.QA_OUT ?? 'r2'}/`, import.meta.url).pathname
const u = JSON.parse(readFileSync(new URL('./.user.json', import.meta.url)))
const state = `/tmp/ws3-state-${u.email.split('@')[0]}.json`
const b = await L.browser()
const log = (...a) => console.log(...a)
const ctxOf = (w, sc, st = state) => b.newContext({ viewport: { width: w, height: 844 }, colorScheme: sc, timezoneId: 'Africa/Cairo', baseURL: L.BASE, ...(st ? { storageState: st } : {}) })
const dlg = (page) => page.locator('[role=dialog]').last()
const only = (process.argv[2] ?? 'debt,ar,prepaid,plusn').split(',')

if (only.includes('debt')) {
  const d = await L.newUser('debtonly')
  try {
    await L.insert('debts', d.id, [{ name: 'Ahmed', amount: 5000, remaining_amount: 5000, currency: 'EGP', debt_type: 'personal', direction: 'i_owe', person: 'Ahmed', status: 'active' }])
    for (const sc of ['light', 'dark']) {
      await L.patch('user_settings', 'user_id', d.id, { theme: sc })
      const ctx = await L.context(b, { scheme: sc }); const page = await L.signIn(ctx, d.email)
      await L.go(page, '/accounts'); await page.waitForTimeout(2500)
      if (!(await page.getByText(/debt|owe/i).first().isVisible().catch(() => false))) log('debt-only: no debt wording visible')
      await page.screenshot({ path: OUT + `2b-debt-only-accounts-${sc === 'light' ? 'L' : 'D'}.png`, fullPage: true })
      if (sc === 'light') log('debt-only accounts text:', (await page.locator('main').innerText()).replace(/\s+/g, ' ').slice(0, 500))
      await ctx.close()
    }
  } finally { await L.deleteUser(d.id); log('deleted debt-only user') }
}

if (only.includes('ar')) {
  for (const sc of ['light', 'dark']) {
    const T = sc === 'light' ? 'L' : 'D'
    await L.patch('user_settings', 'user_id', u.id, { language: 'ar', theme: sc })
    try {
      const ctx = await ctxOf(390, sc); const page = await ctx.newPage(); page.setDefaultTimeout(15000)
      await L.go(page, '/accounts'); await page.waitForTimeout(5000); await page.screenshot({ path: OUT + `AR-accounts-${T}.png` })
      await page.locator('main button').filter({ hasText: /أضف بطاقة/ }).first().click(); await page.waitForTimeout(900)
      await page.screenshot({ path: OUT + `AR-add-card-sheet-${T}.png` })
      await dlg(page).getByText('البنك أو المحفظة').click(); await page.waitForTimeout(900)
      await page.getByText('CIB', { exact: true }).filter({ visible: true }).last().click(); await page.waitForTimeout(900)
      await page.screenshot({ path: OUT + `AR-cib-accounts-${T}.png` })
      await page.getByText('CIB Current', { exact: true }).last().click(); await page.waitForTimeout(900)
      await page.screenshot({ path: OUT + `AR-back-in-form-${T}.png` })
      if (sc === 'light') log('AR form:', (await dlg(page).innerText()).replace(/\s+/g, ' ').slice(0, 260))
      await ctx.close()
    } catch (e) { log('AR FAIL', sc, e.message.split('\n')[0]) }
  }
  await L.patch('user_settings', 'user_id', u.id, { language: 'en', theme: 'light' })
}

if (only.includes('prepaid')) {
  // main flow: a listed bank with a long name, then a custom provider typed by name
  for (const [search, custom, digits] of [['Banque du Caire', null, '6677'], ['Zzq', 'National Bank of Egypt Heliopolis Branch', '7788']]) {
    const ctx = await ctxOf(390, 'light'); const page = await ctx.newPage(); page.setDefaultTimeout(12000)
    const errs = []
    page.on('response', async (r) => { if (r.url().includes('supabase.co') && r.status() >= 400) errs.push(`${r.status()} ${(await r.text().catch(() => '')).slice(0, 160)}`) })
    try {
      await L.go(page, '/accounts'); await page.getByRole('button', { name: /^Add card$/ }).first().click(); await page.waitForTimeout(800)
      await dlg(page).getByText('Prepaid', { exact: true }).first().click()
      await dlg(page).getByText('Bank or wallet').click(); await page.waitForTimeout(700); await page.getByPlaceholder(/Search/).fill(search); await page.waitForTimeout(700)
      if (custom) {
        await page.getByRole('button', { name: /Add it by name|Add "/ }).filter({ visible: true }).first().click(); await page.waitForTimeout(700)
        const box = page.locator('[role=dialog] input').filter({ visible: true }).first(); await box.fill(custom); await page.keyboard.press('Enter'); await page.waitForTimeout(700)
        await page.getByRole('button', { name: /^(Add|Save|Done|Use)/ }).filter({ visible: true }).last().click().catch(() => {}); await page.waitForTimeout(700)
      } else await page.getByText(search, { exact: true }).last().click()
      await page.waitForTimeout(700)
      await dlg(page).locator('input').first().click(); await page.keyboard.type(digits)
      await dlg(page).getByText('Balance on card now').click(); await page.waitForTimeout(400); await page.keyboard.type('200')
      await page.screenshot({ path: OUT + `3d-prepaid-long-${digits}-filled-L.png` })
      await dlg(page).getByRole('button', { name: /^Add prepaid card$/ }).click(); await page.waitForTimeout(8000)
      const banner = await page.getByText(/can't be saved to the cloud/).count()
      log('prepaid', search, custom ?? '', 'http errors:', JSON.stringify(errs), 'banner:', banner)
    } catch (e) { log('prepaid FAIL', search, e.message.split('\n')[0]); await page.screenshot({ path: OUT + `3d-prepaid-long-${digits}-fail-L.png` }) }
    await ctx.close()
  }
  const r = await L.rows('payment_methods', u.id, 'select=name,label,parent_id,last4&type=eq.prepaid_card')
  log('server prepaid rows:', JSON.stringify(r.map((x) => ({ name: x.name, label: x.label, len: x.label?.length ?? 0, parent: !!x.parent_id, last4: x.last4 }))))
}

if (only.includes('plusn')) {
  // long notes: large set-aside, owed on cards and spending so the one-line notes overflow at narrow widths
  await L.patch('savings_accounts', 'user_id', u.id, { current_balance: 1234567, opening_balance: 1234567 })
  await L.patch('debts', 'user_id', u.id, { remaining_amount: 987654.32 })
  await L.insert('expenses', u.id, [{ amount: 123456.78, description: 'Car service', category: 'Transport', expense_date: new Date().toISOString().slice(0, 10), currency: 'EGP' }])
  await L.insert('income_events', u.id, [{ amount: 234567.89, currency: 'EGP', name: 'Bonus', received_date: new Date().toISOString().slice(0, 10), source_type: 'salary', status: 'confirmed' }]).catch((e) => log('income insert', e.message.slice(0, 160)))
  for (const sc of ['light', 'dark']) {
    const T = sc === 'light' ? 'L' : 'D'
    await L.patch('user_settings', 'user_id', u.id, { theme: sc })
    for (const w of [320, 360]) {
      const ctx = await ctxOf(w, sc); const page = await ctx.newPage(); page.setDefaultTimeout(12000)
      for (const p of ['/accounts', '/debts', '/flow', '/savings']) {
        await L.go(page, p); await page.waitForTimeout(1500)
        const hero = page.locator('main section.rounded-3xl').first()
        const h = await hero.evaluate((s) => Math.round(s.getBoundingClientRect().height * 100) / 100).catch(() => null)
        const chip = hero.locator('button').filter({ hasText: /^\s*\+\d+\s*$/ }).first()
        if (await chip.isVisible().catch(() => false)) {
          const bb = await chip.evaluate((e) => { const r = e.getBoundingClientRect(); return `${Math.round(r.width)}x${Math.round(r.height)}` })
          const hit = await chip.evaluate((e) => { const r = e.getBoundingClientRect(); const cs = getComputedStyle(e, '::before'); return cs.content !== 'none' ? `before ${cs.width}x${cs.height}` : 'no ::before' })
          await page.screenshot({ path: OUT + `1-hero${p.replace('/', '-')}-${w}-plusN-${T}.png` })
          await chip.click(); await page.waitForTimeout(700)
          await page.screenshot({ path: OUT + `1-hero${p.replace('/', '-')}-${w}-plusN-card-${T}.png` })
          log('plusN', sc, w, p, 'hero', h, 'chip', await chip.innerText().catch(() => ''), bb, hit, '| card:', (await page.locator('[role=dialog], [role=tooltip], [data-popover], [popover]').filter({ visible: true }).first().innerText().catch(() => '?')).replace(/\s+/g, ' ').slice(0, 160))
          await page.keyboard.press('Escape'); await page.waitForTimeout(400)
          log('  after Escape card visible:', await page.locator('[role=dialog], [role=tooltip], [popover]').filter({ visible: true }).count())
        } else { log('no +N', sc, w, p, 'hero', h, 'note:', (await hero.innerText()).replace(/\s+/g, ' ').slice(-90)); await page.screenshot({ path: OUT + `1-hero${p.replace('/', '-')}-${w}-long-${T}.png` }) }
      }
      await ctx.close()
    }
  }
  await L.patch('user_settings', 'user_id', u.id, { theme: 'light' })
}
await b.close()
