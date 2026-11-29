// Re-captures that need their own setup: 2a no-match picker, 2c QNB bank page, the hero "+N" note card at 320px.
import { readFileSync } from 'node:fs'
import * as L from './lib.mjs'
const OUT = new URL(`../../../docs/qa/ws3/shots/${process.env.QA_OUT ?? 'app'}/`, import.meta.url).pathname
const u = JSON.parse(readFileSync(new URL('./.user.json', import.meta.url)))
const b = await L.browser()
for (const s of ['light', 'dark']) {
  const T = s === 'light' ? 'L' : 'D'
  await L.patch('user_settings', 'user_id', u.id, { theme: s })
  for (const w of [390, 320]) {
    const ctx = await b.newContext({ viewport: { width: w, height: 844 }, colorScheme: s, timezoneId: 'Africa/Cairo', baseURL: L.BASE, storageState: `/tmp/ws3-state-${u.email.split('@')[0]}.json` })
    const page = await ctx.newPage(); page.setDefaultTimeout(15000)
    try {
      if (w === 320) {
        for (const p of ['/accounts', '/debts', '/flow']) {
          await L.go(page, p)
          const chip = page.locator('main section.rounded-3xl button').filter({ hasText: /^\s*\+\d+\s*$/ }).first()
          if (await chip.isVisible().catch(() => false)) {
            console.log('plusN', p, await chip.innerText()); await page.screenshot({ path: OUT + `1-hero${p.replace('/', '-')}-320-${T}.png` })
            await chip.click(); await page.waitForTimeout(700); await page.screenshot({ path: OUT + `1-hero${p.replace('/', '-')}-320-plusN-card-${T}.png` })
            const box = await chip.boundingBox(); console.log('chip box', JSON.stringify(box))
            await page.keyboard.press('Escape')
          } else { console.log('no +N chip at 320 on', p); await page.screenshot({ path: OUT + `1-hero${p.replace('/', '-')}-320-${T}.png` }) }
        }
      } else {
        await L.go(page, '/accounts')
        await page.locator('main').getByRole('button', { name: /^QNB/ }).first().click(); await page.waitForTimeout(2500)
        console.log('qnb url', page.url().split('.app')[1]); await page.screenshot({ path: OUT + `2c-qnb-bank-page-${T}.png`, fullPage: true })
        await L.go(page, '/accounts'); await page.getByRole('button', { name: /^Add card$/ }).first().click(); await page.waitForTimeout(700)
        await page.locator('[role=dialog]').last().getByText('Bank or wallet').click(); await page.waitForTimeout(700)
        await page.getByPlaceholder(/Search banks/).fill('Banqx'); await page.waitForTimeout(800); await page.screenshot({ path: OUT + `2a-picker-no-match-${T}.png` })
      }
    } catch (e) { console.log('FAIL', s, w, e.message.split('\n')[0]) }
    await ctx.close()
  }
}
await b.close()
