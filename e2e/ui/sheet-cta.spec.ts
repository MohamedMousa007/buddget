// SHEET-CTA (Android testers, 2026-12-09): a sheet's primary button vanished when its content scrolled or the keyboard
// opened, and sometimes stayed gone after the keyboard closed. Causes: globals.css hid `.sheet-cta` (display:none) whenever
// ModalShell guessed the keyboard was up, and a sheet without `scrollChild` kept its footer inside ModalShell's scroller.
// EMULATION ONLY: the keyboard is simulated two ways, "overlay" (visualViewport shrinks, the layout does not: iOS WKWebView)
// and "shrink" (the window shrinks: Android adjustResize). Native verification required on a real phone.
import type { Locator, Page } from '@playwright/test'
import { expect, test } from '../journeys/lib/fixtures'
import { dialog, pickCategory, quickAdd } from '../journeys/lib/ui'

const KEYBOARD = 300
type KbMode = 'overlay' | 'shrink'

/** Puts a 300px keyboard up; returns the function that takes it down. */
async function keyboardUp(page: Page, mode: KbMode): Promise<() => Promise<void>> {
  const vp = page.viewportSize()
  if (!vp) throw new Error('no viewport')
  if (mode === 'shrink') await page.setViewportSize({ width: vp.width, height: vp.height - KEYBOARD })
  await page.evaluate(({ mode, kb }) => {
    const vv = window.visualViewport as VisualViewport
    if (mode === 'overlay') {
      const h = window.innerHeight - kb
      Object.defineProperty(vv, 'height', { configurable: true, get: () => h })
    }
    vv.dispatchEvent(new Event('resize'))
    window.dispatchEvent(new Event('resize'))
  }, { mode, kb: KEYBOARD })
  await page.waitForTimeout(300)
  return async () => {
    await page.evaluate(() => {
      const vv = window.visualViewport as VisualViewport
      Reflect.deleteProperty(vv, 'height')
      vv.dispatchEvent(new Event('resize'))
    })
    if (mode === 'shrink') await page.setViewportSize(vp)
    await page.waitForTimeout(300)
  }
}

/** Pads the sheet's content so it must scroll: a tall block just before the CTA footer, in the footer's own column. */
async function makeLong(cta: Locator) {
  await cta.evaluate((btn) => {
    const footer = btn.closest('.sheet-cta') as HTMLElement
    const filler = document.createElement('div')
    filler.setAttribute('data-qa-filler', '')
    filler.style.cssText = 'height:1400px;flex-shrink:0;background:repeating-linear-gradient(transparent 0 40px,rgba(127,127,127,.2) 40px 80px)'
    // Wave 1 re-run (#185 P3-9): the filler goes inside the sheet's scroller. A footer inside ModalShell's own scroller
    // (Payment methods) takes it just above itself; a `scrollChild` form (Add expense) keeps its footer outside the scroller,
    // so the filler goes at the end of that scroller. Before, it went into the outer non-scrolling column and pushed the
    // footer off-screen, which no user can reach.
    const own = footer.closest('[data-sheet-scroll]')
    if (own) { footer.parentElement!.insertBefore(filler, footer); return }
    const sheet = (footer.closest('[role=dialog]') ?? document.body) as HTMLElement
    const scroller = [...sheet.querySelectorAll<HTMLElement>('*')].find((e) => !e.contains(footer) && /(auto|scroll)/.test(getComputedStyle(e).overflowY) && e.clientHeight > 40)
    if (!scroller) throw new Error('sheet has no scroller for the filler')
    scroller.appendChild(filler)
  })
}

/** The CTA is rendered, inside the visible viewport (above the keyboard) and is what a tap at its centre lands on. */
async function expectReachable(cta: Locator, label: string) {
  // Wave 1 re-run: the sheet resizes for a moment after the filler goes in (its height animates); measure once it has
  // settled (up to 2.5 s) instead of on the first frame. A CTA that never reaches the screen still fails below.
  const measure = () => cta.evaluate((el) => {
    const b = el.getBoundingClientRect()
    const vv = window.visualViewport!
    const top = vv.offsetTop
    const bottom = vv.offsetTop + vv.height
    const hit = document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2)
    return { top: b.top, bottom: b.bottom, height: b.height, visTop: top, visBottom: bottom, hit: !!hit && el.contains(hit) }
  })
  let r = await measure()
  for (let t = 0; t < 10 && !(r.height > 0 && r.top >= r.visTop - 1 && r.bottom <= r.visBottom + 1 && r.hit); t++) {
    await cta.page().waitForTimeout(250)
    r = await measure()
  }
  const where = `${label}: ${JSON.stringify(r)}`
  expect(r.height, where).toBeGreaterThan(0)
  expect(r.top, where).toBeGreaterThanOrEqual(r.visTop - 1)
  expect(r.bottom, where).toBeLessThanOrEqual(r.visBottom + 1)
  expect(r.hit, where).toBe(true)
}

/** Scrolls the sheet's scroller (the CTA's nearest scrolling ancestor, or the body beside it) to the top, middle and end. */
async function scrollThrough(cta: Locator, check: (at: string) => Promise<void>) {
  for (const at of ['top', 'middle', 'end'] as const) {
    await cta.evaluate((btn, at) => {
      const footer = btn.closest('.sheet-cta') as HTMLElement
      const scrollers = [...footer.closest('[role="dialog"]')!.querySelectorAll<HTMLElement>('*')].filter((n) => n.scrollHeight > n.clientHeight + 1 && /(auto|scroll)/.test(getComputedStyle(n).overflowY))
      for (const s of scrollers) s.scrollTop = at === 'top' ? 0 : at === 'middle' ? (s.scrollHeight - s.clientHeight) / 2 : s.scrollHeight
    }, at)
    await cta.page().waitForTimeout(150)
    await check(at)
  }
}

async function exercise(page: Page, sheet: Locator, cta: Locator, field: Locator, name: string) {
  await expectReachable(cta, `${name} at rest`)
  await scrollThrough(cta, (at) => expectReachable(cta, `${name} scrolled to ${at}`))
  for (const mode of ['overlay', 'shrink'] as const) {
    await field.focus()
    const down = await keyboardUp(page, mode)
    if (mode === 'overlay') await expect(sheet).toHaveAttribute('data-keyboard-open', 'true')
    await expect(cta).toBeVisible()
    await expectReachable(cta, `${name} keyboard ${mode}`)
    await scrollThrough(cta, (at) => expectReachable(cta, `${name} keyboard ${mode}, scrolled to ${at}`))
    await down()
    await expectReachable(cta, `${name} after the ${mode} keyboard closed (focus kept)`)
    await field.blur()
    await expectReachable(cta, `${name} after blur`)
  }
}

test.describe('SHEET-CTA the primary button stays on screen', () => {
  test('S1 a scrollChild form (Add expense) and a ModalShell-scrolled sheet (Payment methods)', async ({ page, user }) => {
    void user
    await quickAdd(page, /^Expense/)
    const add = dialog(page, 'Add expense')
    const save = add.getByRole('button', { name: 'Save expense' })
    await expect(save).toBeVisible()
    // Wave 1 re-run: with no amount, description or category Save is disabled, and a disabled button takes no taps
    // (pointer-events: none), so the hit test could never pass. Fill them first; nothing is saved (Save is never tapped).
    await add.getByRole('textbox', { name: 'Amount' }).fill('25')
    await add.getByRole('textbox', { name: 'Description' }).fill('QA cta')
    await pickCategory(page, add, 'Food')
    await expect(save).toBeEnabled()
    await makeLong(save)
    await exercise(page, add, save, add.getByRole('textbox', { name: 'Description' }), 'Add expense Save')

    // Payment methods: no scrollChild, so its footer lives inside ModalShell's own scroller (data-sheet-scroll).
    await add.getByRole('button', { name: /^Paid with/ }).click()
    const pm = dialog(page, /^Payment methods$/)
    const cta = pm.locator('.sheet-cta button').first()
    await expect(cta).toBeVisible()
    await expect(pm.locator('[data-sheet-scroll] .sheet-cta')).toHaveCount(1)
    await makeLong(cta)
    await expectReachable(cta, 'Payment methods at rest')
    await scrollThrough(cta, (at) => expectReachable(cta, `Payment methods scrolled to ${at}`))
    await page.keyboard.press('Escape')
    await expect(pm).toBeHidden()
  })
})
