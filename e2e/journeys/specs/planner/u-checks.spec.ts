/* eslint-disable @typescript-eslint/no-explicit-any -- test code reads page geometry */
import type { Page } from '@playwright/test'
import { expect, goto, test } from '../../lib/fixtures'

// Wave 1 re-run (2026-12-10): builder S1-S10 UX items that were CANNOT-TELL from code (#186 U1, U2). Fresh user, no income.
// U1 records the first question's choices; U2 records what the floating "Ask Buddgy" button covers on the opener and in Blank.
test.describe('U planner UX checks (planner_v3)', () => {
  test.use({ planner: true })

  const covered = (page: Page) => page.evaluate(() => {
    const orb = document.querySelector('[aria-label="Ask Buddgy"]')
    if (!orb) return { orb: null, hits: [] as string[] }
    const o = orb.getBoundingClientRect()
    const hits: string[] = []
    for (const e of document.querySelectorAll('main button, main [role=button], main p, main span')) {
      if (orb.contains(e)) continue
      const r = e.getBoundingClientRect(); if (r.width < 2 || r.height < 2) continue
      const ix = Math.min(r.right, o.right) - Math.max(r.left, o.left), iy = Math.min(r.bottom, o.bottom) - Math.max(r.top, o.top)
      if (ix > 2 && iy > 2) hits.push(((e as HTMLElement).getAttribute('aria-label') || (e as HTMLElement).innerText || '').replace(/\s+/g, ' ').trim().slice(0, 50))
    }
    return { orb: { x: Math.round(o.x), y: Math.round(o.y), w: Math.round(o.width) }, hits: [...new Set(hits)].filter(Boolean) }
  })

  test('U1 the first question with no income on file: its choices', async ({ page, user }) => {
    void user
    await goto(page, '/budget-setup')
    await page.getByRole('button', { name: /Save more/i }).first().click()
    await page.getByRole('button', { name: /Skip, ask me instead/i }).click()
    const q = page.locator('[data-q]').first()
    await expect(q).toBeVisible()
    const id = await q.getAttribute('data-q')
    const choices = (await q.getByRole('button').or(q.getByRole('radio')).allTextContents()).map((t) => t.replace(/\s+/g, ' ').trim()).filter(Boolean)
    test.info().annotations.push({ type: 'U1', description: `q=${id} heading="${(await q.locator('h1,h2,h3').first().textContent().catch(() => ''))?.trim()}" choices=${JSON.stringify(choices)}` })
    await page.screenshot({ path: test.info().outputPath('u1-first-question.png') })
  })

  test('U2 what the floating Buddgy button covers on the opener and in Blank (393x852)', async ({ page, user }) => {
    void user
    await page.setViewportSize({ width: 393, height: 852 })
    await goto(page, '/budget-setup')
    await page.getByRole('button', { name: /Save more/i }).first().click()
    await expect(page.locator('[data-opener]')).toBeVisible()
    await page.waitForTimeout(800)
    test.info().annotations.push({ type: 'U2 opener', description: JSON.stringify(await covered(page)) })
    await page.screenshot({ path: test.info().outputPath('u2-opener.png') })
    await goto(page, '/budget-setup')
    const blank = page.getByRole('button', { name: /^Blank/i }).first()
    if (await blank.isVisible({ timeout: 5000 }).catch(() => false)) {
      await blank.click()
      await expect(page.locator('[data-blank-builder]')).toBeVisible()
      await page.waitForTimeout(800)
      test.info().annotations.push({ type: 'U2 blank', description: JSON.stringify(await covered(page)) })
      await page.screenshot({ path: test.info().outputPath('u2-blank.png') })
    }
  })
})
