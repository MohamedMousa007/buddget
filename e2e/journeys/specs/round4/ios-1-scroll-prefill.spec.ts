/* eslint-disable @typescript-eslint/no-explicit-any -- test code reads untyped store and PostgREST JSON */
// iOS beta reports (2026-11-30): (1) "I can't scroll down to reach / tap Next or Continue", (2) "some fields are prefilled with a
// number I can't edit". Candidates and file:line evidence: docs/qa/campaign-2026-11-30-onboarding-budget/discovery/ios-scroll-prefill.md
// (S1..S10 scroll, P1..P7 prefill). Map of tests to candidates: README-ios.md.
//
// EMULATION ONLY: Native verification required on a real iPhone / WKWebView. Runs under playwright.ios.config.ts
// (WebKit, iPhone SE 375x667 and iPhone 15 393x852) or the main config's Chromium "mobile" project.
// - I-W*: the web code path (AmountTextInput, OS keyboard). The keyboard is simulated by shrinking the viewport by 300 px
//   ("shrink", Android-like) or by stubbing visualViewport.height with the layout unchanged ("overlay", what WKWebView does).
// - I-N*: the app code path. A fake WKWebView bridge (onb-helpers asNative) makes Capacitor.isNativePlatform() true, so every
//   money field is the NumberPad button, as in the app; the CSS BuddgetViewController.swift:58 injects is added too.
// - I-P*: prefilled values: clear, retype, select-all + Backspace, then the value shown AND persisted.
// Assertions state the expected behaviour. The ones that check a suspected defect are expect.soft, so one run reports every
// finding and still checks persistence; a failure there is a finding, not a broken test. No known-bug pins: nothing here
// has been observed at runtime yet.
import type { Locator, Page } from '@playwright/test'
import { defaultFor, nextQuestion, screenNodes } from '../../../../src/lib/budget/flow/flow'
import type { FlowNode, FlowState, FlowValue } from '../../../../src/lib/budget/flow/types'
import { localWait } from '../../lib/fixtures'
import { blur } from '../../lib/ui'
import { expect, test } from './guard'
import { accountsReveal, asNative, cont, customDay, expectStep, incomeReveal, nameBox, serverIncome, startJourney } from './onb-helpers'
import {
  NODE, Q, aiMode, buildNowBtn, cta, draftState, heading, headingFor, knownBtn, knownSheet, main, note, openStudio, openerBox, readOpener,
  resetAi, reviewCta, setControl, skipOpener, stepper, stepperValue, stuAi, understoodRows, waitReview, walk,
} from './stu-helpers'

const ai = aiMode()
// eslint-disable-next-line no-empty-pattern
test.use({ ai: async ({}, provide) => { await provide(stuAi(ai)) } })
test.describe.configure({ timeout: 360_000 })
test.beforeEach(() => {
  resetAi(ai)
  note('Native verification required', 'emulation only: WebKit/Chromium device emulation, simulated keyboard, env(safe-area-inset-*) = 0, fake Capacitor bridge for I-N*')
})

// ---------------------------------------------------------------- geometry
/** Home-indicator inset the emulator cannot give env(): reserved by hand on the notched phone. */
const SAFE_BOTTOM = () => (/iphone-15/.test(test.info().project.name) ? 34 : 0)
const KEYBOARD = 300
const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

type KbMode = 'shrink' | 'overlay'
/** Puts a 300 px "keyboard" up; returns the function that takes it down. */
async function keyboardUp(page: Page, mode: KbMode): Promise<() => Promise<void>> {
  const vp = page.viewportSize()
  if (!vp) throw new Error('no viewport')
  if (mode === 'shrink') await page.setViewportSize({ width: vp.width, height: vp.height - KEYBOARD })
  await page.evaluate(({ mode, kb }) => {
    const vv = window.visualViewport as any
    if (!vv) return
    if (mode === 'overlay') {
      const h = window.innerHeight - kb
      Object.defineProperty(vv, 'height', { configurable: true, get: () => h })
    }
    vv.dispatchEvent(new Event('resize'))
  }, { mode, kb: KEYBOARD })
  await page.waitForTimeout(200)
  return async () => {
    await page.evaluate(() => {
      const vv = window.visualViewport as any
      if (!vv) return
      delete vv.height
      vv.dispatchEvent(new Event('resize'))
    })
    if (mode === 'shrink') await page.setViewportSize(vp)
    await page.waitForTimeout(200)
  }
}

interface Reach { top: number; bottom: number; visTop: number; visBottom: number; hit: string; hitOk: boolean; hidden: boolean; inert: boolean; disabled: boolean; scrollY: number; maxY: number; bar: string }
/** Scrolls the CTA into view as a user would (into the scroller, then on past the keyboard / home inset) and hit-tests its centre. */
const measure = (target: Locator, safe: number): Promise<Reach> =>
  target.evaluate(async (el, safe) => {
    // R8: html is scroll-smooth (globals.css:500); read settled positions, not mid-animation ones.
    const root = document.documentElement
    const prev = root.style.scrollBehavior
    root.style.scrollBehavior = 'auto'
    const frame = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))
    el.scrollIntoView({ block: 'end', inline: 'nearest' })
    await frame()
    const vv = window.visualViewport
    const visTop = vv ? vv.offsetTop : 0
    // R8: env(safe-area-inset-bottom) is 0 here, so a sheet never lifts its footer above the home indicator as it would on a
    // device; reserving the inset inside a dialog only produces false failures. Device check (README-ios.md).
    const visBottom = (vv ? vv.offsetTop + vv.height : window.innerHeight) - (el.closest('[role="dialog"]') ? 0 : safe)
    let b = el.getBoundingClientRect()
    if (b.bottom > visBottom) {
      window.scrollBy(0, b.bottom - visBottom + 8)
      await frame()
      b = el.getBoundingClientRect()
    }
    const at = () => (b.width > 0 && b.height > 0 ? document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2) : null)
    let hit = at()
    // R8: block 'end' parks the CTA under a fixed or sticky bar (tab bar, Quick add, a sticky CTA); a user scrolls on, as main reserves 9rem for it
    // (AppShell.tsx:348). Scroll past the covering fixed element once; still covered after that = a finding.
    const fixedOf = (n: Element | null) => { for (let p = n; p; p = p.parentElement) if (['fixed', 'sticky'].includes(getComputedStyle(p).position)) return p; return null }
    const bar = hit && !(hit === el || el.contains(hit)) ? fixedOf(hit) : null
    let barLabel = ''
    if (bar && !el.closest('[role="dialog"]')) {
      barLabel = `${bar.tagName.toLowerCase()}.${getComputedStyle(bar).position}`
      // The covering element can overhang its bar (Quick add: -mt-[26px], BottomNav.tsx:81): clear the higher of the two.
      const top = Math.min(bar.getBoundingClientRect().top, hit!.getBoundingClientRect().top)
      window.scrollBy(0, Math.max(0, b.bottom - top + 8))
      await frame()
      b = el.getBoundingClientRect()
      hit = at()
    }
    // Still covered by a bar and the page can scroll further: a user scrolls to the end (bars settle below the content there).
    const se = document.scrollingElement ?? document.documentElement
    if (hit && !(hit === el || el.contains(hit)) && fixedOf(hit) && !el.closest('[role="dialog"]') && window.scrollY < se.scrollHeight - window.innerHeight - 1) {
      window.scrollTo(0, se.scrollHeight)
      await frame()
      b = el.getBoundingClientRect()
      hit = at()
    }
    root.style.scrollBehavior = prev
    const label = (n: Element | null) =>
      n ? `${n.tagName.toLowerCase()}${n.getAttribute('aria-label') ? `[aria-label="${n.getAttribute('aria-label')}"]` : ''}${n.id ? `#${n.id}` : ''}` : 'nothing'
    const cs = getComputedStyle(el)
    return {
      top: Math.round(b.top), bottom: Math.round(b.bottom), visTop: Math.round(visTop), visBottom: Math.round(visBottom),
      hit: label(hit), hitOk: !!hit && (hit === el || el.contains(hit)),
      hidden: cs.display === 'none' || cs.visibility === 'hidden' || b.height === 0, inert: !!el.closest('[inert]'),
      disabled: (el as HTMLButtonElement).disabled === true,
      scrollY: Math.round(window.scrollY), maxY: Math.round((document.scrollingElement ?? document.documentElement).scrollHeight - window.innerHeight), bar: barLabel,
    }
  }, safe)

/** The primary CTA can be brought into the visible area and nothing covers its centre. */
async function reach(target: Locator, what: string, o: { soft?: boolean } = {}): Promise<Reach> {
  await expect(target, `${what}: rendered`).toBeAttached({ timeout: 30_000 })
  // R8: wait until the target stops moving (sheets slide in, pages animate) so the geometry is the settled one.
  let last = ''
  await expect.poll(async () => { const bb = JSON.stringify(await target.boundingBox()); const same = bb === last; last = bb; return same }, { timeout: 5000, intervals: [150] }).toBe(true).catch(() => undefined)
  const r = await measure(target, SAFE_BOTTOM())
  const e = expect.configure({ soft: !!o.soft })
  const msg = `${what}: ${JSON.stringify(r)}`
  e(r.hidden, `${msg} -> hidden`).toBe(false)
  e(r.inert, `${msg} -> inert`).toBe(false)
  e(r.top >= r.visTop - 1 && r.bottom <= r.visBottom + 1, `${msg} -> outside the visible area even after scrolling`).toBe(true)
  // R8: a disabled button has pointer-events:none (buttonVariants.ts:6), so elementFromPoint skips it: no hit test then.
  if (r.disabled) note('reach', `${what}: disabled, hit test skipped`)
  else e(r.hitOk, `${msg} -> centre covered by ${r.hit}`).toBe(true)
  return r
}

/** Same CTA with each simulated keyboard, the focus already in the field. Soft: a failure is a finding (S5 / S6). */
async function reachWithKeyboard(page: Page, field: Locator, target: Locator, what: string) {
  for (const mode of ['overlay', 'shrink'] as const) {
    await field.focus()
    const down = await keyboardUp(page, mode)
    await reach(target, `${what} with the keyboard up (${mode})`, { soft: true })
    await down()
  }
  await blur(page)
}

/** The page is not left scroll-locked and the document can reach its end (S7). */
async function scrollsToBottom(page: Page, what: string) {
  const vp = page.viewportSize()
  if (vp) await page.mouse.move(vp.width / 2, vp.height / 2)
  await page.mouse.wheel(0, 3000).catch(() => undefined)
  const r = await page.evaluate(async () => {
    const frame = () => new Promise((res) => requestAnimationFrame(() => requestAnimationFrame(res)))
    await frame()
    document.documentElement.style.scrollBehavior = 'auto' // R8: settled positions (globals.css:500 scroll-smooth)
    const se = document.scrollingElement ?? document.documentElement
    const max = se.scrollHeight - window.innerHeight
    const byWheel = window.scrollY
    window.scrollTo(0, se.scrollHeight)
    await frame()
    document.documentElement.style.scrollBehavior = ''
    return { max: Math.round(max), byWheel: Math.round(byWheel), y: Math.round(window.scrollY), body: document.body.style.overflow, locked: document.body.style.overflow === 'hidden' }
  })
  note('scroll', `${what}: ${JSON.stringify(r)}`)
  expect(r.locked, `${what}: body still scroll-locked ${JSON.stringify(r)}`).toBe(false)
  if (r.max > 1) expect(r.y, `${what}: document cannot reach its end ${JSON.stringify(r)}`).toBeGreaterThanOrEqual(r.max - 2)
  await page.evaluate(() => window.scrollTo(0, 0))
}

// ---------------------------------------------------------------- the app shell (I-N*)
/** The CSS BuddgetViewController.swift:58 injects into every page of the app. Call before asNative (it loads the page). */
async function shellCss(page: Page) {
  await page.addInitScript(() => {
    const add = () => {
      const s = document.createElement('style')
      s.setAttribute('data-qa', 'ios-shell')
      s.textContent = '* { touch-action: pan-x pan-y; } input, textarea, select { font-size: max(16px, 1em) !important; }'
      document.head.appendChild(s)
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', add)
    else add()
  })
}
// While the pad is up everything outside it is `inert` (useDialogFocus.ts:69), which role queries may treat as hidden:
// anything read or measured during that time is found by CSS, not by role.
const attr = (s: string) => s.replace(/["\\]/g, '\\$&')
/** A NumberPad trigger (button whose aria-label starts with the field label), found even while the page is inert. */
const padButton = (scope: Page | Locator, label: string) => scope.locator(`button[aria-label^="${attr(label)}"]`).first()
/** A button by its exact text, found even while the page is inert. */
const textButton = (scope: Page | Locator, text: string) => scope.locator('button', { hasText: new RegExp(`^\\s*${esc(text)}\\s*$`) }).first()
/** R8: the income card also asks how it is earned (nodes.ts:22-25, group incomeKind); Continue waits for every chip. Fills only unset ones. */
async function finishIncomeCard(page: Page) {
  for (const [id, v] of [['incomeType', 'salary'], ['incomeStability', 'fixed'], ['jobSecurity', 'secure']] as const) {
    const g = main(page).getByRole('group', { name: Q(id), exact: true }).or(main(page).getByRole('radiogroup', { name: Q(id), exact: true })).first()
    if (!(await g.waitFor({ state: 'visible', timeout: 3000 }).then(() => true, () => false))) continue
    if ((await g.locator('[aria-pressed="true"],[aria-checked="true"]').count()) === 0) await setControl(page, NODE.get(id)!, v)
  }
}
const padDialog = (page: Page) => page.getByRole('dialog').filter({ has: page.getByRole('button', { name: 'Delete', exact: true }) }).last()
async function padType(page: Page, digits: string) {
  const pad = padDialog(page)
  await expect(pad).toBeVisible()
  for (const d of digits) await pad.getByRole('button', { name: d === '.' ? 'Decimal point' : d, exact: true }).click()
}
async function padDelete(page: Page, n: number) {
  for (let i = 0; i < n; i++) await padDialog(page).getByRole('button', { name: 'Delete', exact: true }).click()
}
/** The pad has no Done key: a tap on the transparent scrim (top of the screen, clear of the pad) is the only way out on iOS. */
async function padClose(page: Page) {
  await page.getByRole('button', { name: 'Close number pad' }).click({ position: { x: 12, y: 12 }, timeout: 5000 }).catch(() => undefined)
  const closed = await expect(padDialog(page)).toHaveCount(0, { timeout: 3000 }).then(() => true, () => false)
  expect.soft(closed, 'S1: a tap on the empty area above the pad closes it (the only way out on iOS: no Done key, no hardware Back)').toBe(true)
  if (!closed) await page.keyboard.press('Escape')
  await expect(padDialog(page)).toHaveCount(0)
}
/** The number a NumberPad button shows: its aria-label is "<label>: <value>" (AmountField.tsx / AmountHero.tsx). */
async function shownValue(field: Locator): Promise<string> {
  const label = (await field.getAttribute('aria-label')) ?? ''
  const at = label.lastIndexOf(': ')
  return at < 0 ? '' : label.slice(at + 2)
}
/** S1: with the pad up, the step's Continue is reachable, or the pad itself offers a way forward. */
async function padBlocks(page: Page, target: Locator, what: string) {
  await expect(padDialog(page)).toBeVisible()
  const r = await measure(target, SAFE_BOTTOM())
  const done = await padDialog(page).getByRole('button', { name: /^(done|next|continue|ok)$/i }).count()
  const diag = await page.evaluate(() => ({
    bodyOverflow: document.body.style.overflow,
    scrimTouch: getComputedStyle(document.querySelector('[aria-label="Close number pad"]') ?? document.body).touchAction,
    padRootTouch: getComputedStyle(document.querySelector('[aria-label="Close number pad"]')?.parentElement ?? document.body).touchAction,
    handleTouch: getComputedStyle(document.querySelector('[role="dialog"][aria-modal="true"] [role="presentation"]') ?? document.body).touchAction,
    pageInert: !!document.querySelector('body > [inert]'),
  }))
  note('S1', `${what}: ${JSON.stringify({ ...r, doneKey: done, ...diag })}`)
  expect.soft(r.hitOk || done > 0, `S1 ${what}: covered by ${r.hit}, inert=${r.inert}, no Done key on the pad, ${JSON.stringify(diag)}`).toBe(true)
}

// ---------------------------------------------------------------- Studio screens
interface At { s: FlowState; head: FlowNode }
/** Waits for the next question screen (its heading matches the persisted draft) or the review; null = review. */
async function currentScreen(page: Page, timeout = 80_000): Promise<At | null> {
  const found: { at: At | null } = { at: null }
  await expect.poll(async () => {
    if (await reviewCta(page).isVisible().catch(() => false)) return 'review'
    const s = await draftState(page)
    const head = s ? nextQuestion(s) : undefined
    if (!s || !head || s.pending) return 'wait'
    const first = screenNodes(s, head, {}, [])[0] ?? head
    if (!headingFor(first, s).test(await heading(page))) return 'wait'
    found.at = { s, head }
    return 'screen'
  }, { timeout, intervals: [250, 500, 1000], message: 'next Studio screen or the review' }).not.toBe('wait')
  return found.at
}
const kindsOf = (at: At) => screenNodes(at.s, at.head, {}, []).map((x) => x.control)
/** Passes the opener whatever the network check decides (it is hidden offline, StudioPage.tsx:332). The AI stub fails the read. */
async function passOpener(page: Page) {
  await expect(openerBox(page).or(cta(page)).first()).toBeVisible({ timeout: 40_000 })
  if (await openerBox(page).isVisible()) await skipOpener(page)
}

// ================================================================ scroll and reach: web path
test.describe('IOS-1 web path: every primary CTA can be reached', () => {
  test.describe('onboarding', () => {
    test.use({ onboarding: true })

    test('I-W1 onboarding steps, AddAccountSheet and the Studio opener: Continue reachable with and without the keyboard', async ({ page, user }) => {
      await startJourney(page, user.id)
      // R8: a disabled CTA has pointer-events:none (buttonVariants.ts:6), so a hit test on it means nothing; fill first.
      await nameBox(page).fill('Ios')
      await reach(cont(page), 'step 1 Continue')
      await reachWithKeyboard(page, nameBox(page), cont(page), 'step 1 Continue (name field)')
      await cont(page).click()
      await expectStep(page, 'goals')
      await reach(cont(page), 'step 2 Continue')
      await cont(page).click()
      await expectStep(page, 'accounts')
      await reach(cont(page), 'step 3 Continue (no account yet)')

      await page.getByRole('button', { name: 'Cash', exact: true }).click()
      const sheet = page.getByRole('dialog', { name: /^(add an account|cash on hand)$/i })
      await sheet.waitFor()
      const balance = sheet.getByRole('textbox', { name: 'Balance today' })
      const add = sheet.getByRole('button', { name: 'Add account', exact: true })
      await add.click({ trial: true }) // R8: wait until the sheet has finished sliding in
      await reach(add, 'AddAccountSheet "Add account"')
      await reachWithKeyboard(page, balance, add, 'AddAccountSheet "Add account" (balance field)')
      await balance.fill('1200')
      await blur(page)
      await add.click()
      await expect(sheet).toBeHidden()
      await scrollsToBottom(page, 'step 3 after AddAccountSheet closed')
      await reach(cont(page), 'step 3 Continue')
      await cont(page).click()
      await accountsReveal(page)
      await reach(cont(page), 'accounts reveal Continue')
      await cont(page).click()

      await expectStep(page, 'income')
      const pay = page.getByRole('textbox', { name: 'Take-home pay each month' })
      await reach(cont(page), 'step 4 Continue')
      await reachWithKeyboard(page, pay, cont(page), 'step 4 Continue (take-home field)')
      await pay.fill('5000')
      await blur(page)
      await reachWithKeyboard(page, customDay(page), cont(page), 'step 4 Continue (custom payday field)')
      await cont(page).click()
      await incomeReveal(page)
      await serverIncome(user.id, (r) => r.some((x) => Number(x.amount) === 5000))
      await reach(cont(page), 'income reveal Continue')
      await cont(page).click()

      await expectStep(page, 'budget')
      const build = page.getByRole('button', { name: 'Build my budget' })
      await reach(build, 'last step "Build my budget"')
      await build.click()
      await expect(page).toHaveURL(/budget-setup/, { timeout: 30_000 })
      await expect(openerBox(page)).toBeVisible({ timeout: 40_000 })
      await openerBox(page).fill('QA: carry on with the questions please')
      await reachWithKeyboard(page, openerBox(page), cta(page), 'Studio opener Continue (S5, textarea)')
      await passOpener(page)
      expect(await currentScreen(page), 'a Studio question after the opener').not.toBeNull()
      await reach(cta(page), 'first Studio question Continue (from onboarding)')
      await scrollsToBottom(page, 'first Studio question')
    })
  })

  test('I-W2 Studio: every question screen, all fields filled, keeps Continue reachable; amount screens also with the keyboard up', async ({ page, user }) => {
    void user
    await openStudio(page, 'save')
    await openerBox(page).fill('QA: carry on with the questions please') // R8: enabled CTA for the hit test
    await reach(cta(page), 'opener Continue')
    await reachWithKeyboard(page, openerBox(page), cta(page), 'opener Continue (S5, textarea)')
    await passOpener(page)
    // Answers that open the stepper (dependents), multi (debtKinds) and goal screens on the way.
    const seen = new Set<string>()
    const end = await answerWalk(page, { answers: { household: 'family', hasDebts: true, debtKinds: ['card'], hasGoal: true, incomeType: 'salary' }, seen, max: 45 })
    note('coverage', `control kinds seen: ${[...seen].sort().join(', ')}; ended at ${end}`)
    expect([...seen], 'the walk met at least the amount and chips screens').toEqual(expect.arrayContaining(['amount', 'chips']))
    expect(end).toBe('review')
  })

  test('I-W3 review, segment page, Adjust / Line / Add-line sheets: CTA reachable, nothing covered, page scrolls after each close', async ({ page, user }) => {
    void user
    await openStudio(page, 'save')
    await passOpener(page)
    const w = await walk(page, {})
    expect(w.end).toBe('review')

    await reach(reviewCta(page), 'review sticky CTA', { soft: true })
    // S3 / R5 F5: at the end of the page the sticky bar and the Buddgy orb must not sit over the last segment row or the CTA.
    const overlap = await page.evaluate(async () => {
      document.documentElement.style.scrollBehavior = 'auto' // R8: settled positions (globals.css:500 scroll-smooth)
      window.scrollTo(0, (document.scrollingElement ?? document.documentElement).scrollHeight)
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))
      document.documentElement.style.scrollBehavior = ''
      const rows = [...document.querySelectorAll('main button[aria-label^="Open "]')]
      const last = rows.at(-1)?.getBoundingClientRect()
      const bar = [...document.querySelectorAll('main .sticky')].at(-1)?.getBoundingClientRect()
      return { lastBottom: last ? Math.round(last.bottom) : null, barTop: bar ? Math.round(bar.top) : null }
    })
    note('S3', `review end: ${JSON.stringify(overlap)}`)
    if (overlap.lastBottom !== null && overlap.barTop !== null) expect.soft(overlap.lastBottom, `S3 last segment row runs under the sticky CTA ${JSON.stringify(overlap)}`).toBeLessThanOrEqual(overlap.barTop + 1)
    await scrollsToBottom(page, 'review')

    // Adjust sheet ("Ask Buddgy to change"): a text box and a send button.
    await main(page).getByRole('button', { name: 'Ask Buddgy to change' }).click()
    const adjust = page.getByRole('dialog').last()
    await expect(adjust.getByRole('textbox')).toBeVisible()
    const send = adjust.getByRole('button').last()
    await reach(send, 'Adjust sheet send')
    await reachWithKeyboard(page, adjust.getByRole('textbox').first(), send, 'Adjust sheet send')
    await page.keyboard.press('Escape')
    await expect(adjust.getByRole('textbox')).toHaveCount(0)
    await scrollsToBottom(page, 'review after the Adjust sheet closed')

    // Segment page.
    await main(page).getByRole('button', { name: 'Open Everyday', exact: true }).click()
    const addTo = main(page).getByRole('button', { name: /^add to everyday$/i })
    await addTo.click({ trial: true }) // R8: wait until the segment page has finished animating in
    await reach(addTo, 'segment page "Add to everyday"')
    await scrollsToBottom(page, 'segment page')

    // Line sheet: Save is a .sheet-cta, hidden on purpose while the keyboard is up (globals.css:745); after blur it must be reachable.
    const line = main(page).getByRole('button', { name: /^groceries/i }).first()
    if (await line.count()) {
      await line.click()
      const sheet = page.getByRole('dialog', { name: /^groceries$/i })
      const amount = sheet.getByRole('textbox', { name: 'Monthly amount' })
      const save = sheet.getByRole('button', { name: 'Save', exact: true })
      await reach(save, 'LineSheet Save')
      await amount.focus()
      const down = await keyboardUp(page, 'overlay')
      // R8: hidden (display:none) while typing, so role queries cannot see it; measure it by CSS.
      const saveCss = page.locator('[role="dialog"] button', { hasText: /^\s*Save\s*$/ }).last()
      note('S2', `LineSheet Save while the amount is focused: ${(await saveCss.count()) ? JSON.stringify(await measure(saveCss, SAFE_BOTTOM())) : 'not rendered'} (hidden by design while typing)`)
      await down()
      await blur(page)
      await reach(save, 'LineSheet Save after the keyboard closes')
      await page.keyboard.press('Escape')
      await expect(sheet).toBeHidden()
      await scrollsToBottom(page, 'segment page after the LineSheet closed')
    } else note('coverage', 'no Groceries line in Everyday: LineSheet not measured')

    // Add-line sheet.
    await addTo.click()
    const addSheet = page.getByRole('dialog', { name: /^add to everyday$/i })
    await addSheet.waitFor()
    const addBtn = addSheet.getByRole('button', { name: 'Add line', exact: true })
    await reach(addBtn, 'Add-line sheet "Add line"')
    await reachWithKeyboard(page, addSheet.getByRole('textbox').first(), addBtn, 'Add-line sheet "Add line" (name field)')
    await page.keyboard.press('Escape')
    await expect(addSheet).toBeHidden()
    await scrollsToBottom(page, 'segment page after the Add-line sheet closed')
  })
})

// ================================================================ prefills: web path
/** P1: a reopened amount (old answer prefilled) can be cleared and retyped, by fill and by select-all + Backspace; the new number is kept. */
async function clearAndRetype(page: Page, id: string, old: number, next: number) {
  const box = main(page).getByRole('textbox', { name: Q(id), exact: true })
  await expect(box, `${id} reopens with the old answer`).toHaveValue(String(old))
  await box.fill('')
  await expect.soft(box, `P1 ${id}: cleared field stays empty (snap-back to ${old} = ScreenStep.tsx:101 + flow.ts:104)`).toHaveValue('', { timeout: 3000 })
  await box.pressSequentially(String(next))
  await expect.soft(box, `P1 ${id}: digits typed after clearing replace the old answer`).toHaveValue(String(next), { timeout: 3000 })
  await box.focus()
  await box.press('ControlOrMeta+A')
  await box.press('Backspace')
  await expect.soft(box, `P1 ${id}: select-all + Backspace empties the field`).toHaveValue('', { timeout: 3000 })
  // The route that works on the web today: replace the whole text at once.
  await box.fill(String(next))
  await expect(box).toHaveValue(String(next))
  await blur(page)
  await finishIncomeCard(page)
  await cta(page).click()
  await expect.poll(async () => (await draftState(page))?.a?.[id], { timeout: 30_000, message: `${id} saved in the draft` }).toBe(next)
}

test.describe('IOS-1 web path: prefilled numbers can be changed', () => {
  test('I-P1 an amount read by the opener, reopened from "I picked up": clear, retype, select-all + Backspace, saved', async ({ page, user }) => {
    void user
    ai.situation = { income: 8000 }
    await openStudio(page, 'save')
    await readOpener(page, 'I make 8000 a month')
    await understoodRows(page).first().click()
    await clearAndRetype(page, 'income', 8000, 6500)
  })

  test('I-P2 an answered amount reopened from the Known sheet: clear, retype, select-all + Backspace, saved', async ({ page, user }) => {
    void user
    await openStudio(page, 'save')
    await passOpener(page)
    const w = await walk(page, { income: 5000 }, { stopBefore: (_h, s) => s.a.income !== undefined })
    expect(w.end).toBe('stopped')
    await knownBtn(page).click()
    await knownSheet(page).getByRole('button', { name: /^change: /i }).filter({ hasText: /5,?000/ }).first().click()
    await expect(knownSheet(page)).toBeHidden()
    await clearAndRetype(page, 'income', 5000, 4200)
  })

  test('I-P3 a stepper default (P3) moves with Less/More and the moved value is saved', async ({ page, user }) => {
    void user
    await openStudio(page, 'save')
    await passOpener(page)
    // R8: dependents heads its own card (group kids, nodes.ts:156), after the household card (household + partnerRole).
    const w = await walk(page, { household: 'family', partnerRole: 'no_income' }, { stopBefore: (h) => h.control === 'stepper' })
    expect(w.end, 'reached a stepper card').toBe('stopped')
    const at = await currentScreen(page)
    expect(at?.head.id, 'first stepper card is dependents').toBe('dependents')
    await expect(stepper(page)).toBeVisible()
    const x = at!.head
    const start = await stepperValue(page)
    expect(start, `${x.id} shows its default`).toBe(Number(defaultFor(x, at!.s)))
    note('P3', `${x.id} starts at ${start}; the number is a plain span with no text entry (QuestionControl.tsx:93)`)
    const dir = start < (x.max ?? Infinity) ? 'More' : 'Less'
    await stepper(page).getByRole('button', { name: dir, exact: true }).click()
    const want = dir === 'More' ? start + 1 : start - 1
    await expect.poll(() => stepperValue(page)).toBe(want)
    await setControl(page, NODE.get('youngestChild')!, 'adult') // R8: a chip with no default on the same card
    await reach(cta(page), 'stepper screen Continue')
    await cta(page).click()
    await expect.poll(async () => (await draftState(page))?.a?.[x.id], { timeout: 30_000 }).toBe(want)
  })

  test('I-P4 a slider default (P4) moves and is saved; with the app CSS injected its touch-action is recorded', async ({ page, user }) => {
    void user
    await shellCss(page)
    await openStudio(page, 'save')
    await passOpener(page)
    // R8: no slider ever heads a card; partnerSharePct sits on the household card once partnerRole = shares (nodes.ts:52,157).
    const w = await walk(page, {}, { stopBefore: (h) => h.id === 'household' })
    expect(w.end, 'reached the household card').toBe('stopped')
    await setControl(page, NODE.get('household')!, 'couple')
    await setControl(page, NODE.get('partnerRole')!, 'shares')
    const x = NODE.get('partnerSharePct')!
    const slider = main(page).getByRole('slider', { name: x.q, exact: true })
    const start = Number(await slider.inputValue())
    note('P4', `${x.id} starts at ${start}; computed touch-action ${await slider.evaluate((el) => getComputedStyle(el).touchAction)}`)
    await slider.focus()
    await slider.press('ArrowRight')
    const moved = Number(await slider.inputValue())
    expect(moved, `${x.id} moved from its default`).not.toBe(start)
    await reach(cta(page), 'slider screen Continue')
    await cta(page).click()
    await expect.poll(async () => (await draftState(page))?.a?.[x.id], { timeout: 30_000 }).toBe(moved)
  })
})

// ================================================================ the app path (simulated iOS bridge): NumberPad
const NATIVE_AMOUNT: Record<string, number> = { income: 8000, rent: 3000 }
function nativeValue(x: FlowNode, s: FlowState): FlowValue {
  if (x.control === 'amount') return NATIVE_AMOUNT[x.id] ?? 1000
  if (x.control === 'chips') return x.opts?.[0] ?? ''
  if (x.control === 'multi') return x.opts?.length ? [x.opts[0]] : []
  if (x.control === 'toggle') return false
  return defaultFor(x, s) ?? true
}
const padField = (page: Page, x: FlowNode) => padButton(main(page), x.q)
const softly = expect.configure({ soft: true })

/**
 * Answers Studio screens until the review. In the app (`native`) money goes through the pad, with the S1 check while it is up;
 * on the web every field goes through setControl. With all of a screen's fields filled (its longest state), Continue is checked
 * for reach, amount screens also with the keyboard (web), and the document must scroll to its end.
 */
async function answerWalk(page: Page, o: { native?: boolean; answers?: Record<string, FlowValue>; seen?: Set<string>; stopAt?: (at: At) => boolean; max?: number } = {}): Promise<'review' | 'stopped' | 'limit'> {
  for (let i = 0; i < (o.max ?? 30); i++) {
    const at = await currentScreen(page)
    if (!at) return 'review'
    if (o.stopAt?.(at)) return 'stopped'
    const values: Record<string, FlowValue> = {}
    const done: string[] = []
    for (let k = 0; k < 20; k++) {
      const x = screenNodes(at.s, at.head, values, []).find((n) => !done.includes(n.id))
      if (!x) break
      done.push(x.id)
      const v = o.answers && x.id in o.answers ? o.answers[x.id] : nativeValue(x, at.s)
      o.seen?.add(x.control)
      if (x.control === 'amount' && o.native) {
        await padField(page, x).click()
        await padType(page, String(v))
        await padBlocks(page, textButton(main(page), 'Continue'), `Studio ${x.id} Continue with the number pad up`)
        await padClose(page)
      } else if (!['stepper', 'slider', 'confirm'].includes(x.control) || JSON.stringify(defaultFor(x, at.s)) !== JSON.stringify(v)) await setControl(page, x, v)
      values[x.id] = v
    }
    const before = JSON.stringify(await draftState(page))
    const what = `Studio ${at.head.id} [${done.map((id) => NODE.get(id)?.control).join('+')}] Continue`
    await reach(cta(page), o.native ? `${what} after the pad closed` : what, { soft: true }) // R8: record, keep walking
    const amountId = done.find((id) => NODE.get(id)?.control === 'amount')
    if (amountId && !o.native) await reachWithKeyboard(page, main(page).getByRole('textbox', { name: Q(amountId), exact: true }), cta(page), what)
    await scrollsToBottom(page, `Studio ${at.head.id}`)
    await cta(page).click()
    await expect.poll(async () => JSON.stringify(await draftState(page)) !== before, { timeout: 80_000, message: `screen ${at.head.id} saved` }).toBe(true)
    if (o.native && (await buildNowBtn(page).isVisible().catch(() => false))) {
      await buildNowBtn(page).click()
      await waitReview(page)
      return 'review'
    }
  }
  return 'limit'
}

test.describe('IOS-1 app path (simulated iOS bridge): NumberPad', () => {
  test.describe('onboarding to Studio', () => {
    test.use({ onboarding: true })

    test('I-N1 owner route: onboarding (Cash, take-home via the pad) -> Build my budget -> Studio income via the pad; Continue reachable at every step @native-sim', async ({ page, user }) => {
      await startJourney(page, user.id)
      await shellCss(page)
      await asNative(page, 'ios', user.email, { pushInitial: 'granted' })
      await expectStep(page, 'about')
      await nameBox(page).fill('Ios')
      await reach(cont(page), 'app step 1 Continue')
      await cont(page).click()
      await expectStep(page, 'goals')
      await reach(cont(page), 'app step 2 Continue')
      await cont(page).click()
      await expectStep(page, 'accounts')

      await page.getByRole('button', { name: 'Cash', exact: true }).click()
      const sheet = page.getByRole('dialog', { name: /^(add an account|cash on hand)$/i })
      await sheet.waitFor()
      const add = sheet.getByRole('button', { name: 'Add account', exact: true })
      await padButton(sheet, 'Balance today').click()
      await padType(page, '1200')
      await padBlocks(page, textButton(page, 'Add account'), 'AddAccountSheet "Add account" with the number pad up (S1/S6)')
      await padClose(page)
      expect(await shownValue(padButton(sheet, 'Balance today'))).toBe('1200')
      await reach(add, 'AddAccountSheet "Add account" after the pad closed')
      await add.click()
      await expect(sheet).toBeHidden()
      await scrollsToBottom(page, 'app step 3 after AddAccountSheet closed')
      await reach(cont(page), 'app step 3 Continue')
      await cont(page).click()
      await accountsReveal(page)
      await cont(page).click()

      await expectStep(page, 'income')
      const pay = padButton(main(page), 'Take-home pay each month')
      await pay.click()
      await padType(page, '5000')
      await padBlocks(page, textButton(main(page), 'Continue'), 'app step 4 Continue with the number pad up')
      await padClose(page)
      expect(await shownValue(pay)).toBe('5000')
      await reach(cont(page), 'app step 4 Continue after the pad closed')
      await cont(page).click()
      await incomeReveal(page)
      await serverIncome(user.id, (r) => r.some((x) => Number(x.amount) === 5000))
      await cont(page).click()

      await expect(page.getByRole('heading', { name: 'Let your messages do the typing' })).toBeVisible({ timeout: 30_000 })
      await reach(cont(page), 'app step 5 Automate Continue')
      await cont(page).click()
      await expectStep(page, 'budget')
      const build = page.getByRole('button', { name: 'Build my budget' })
      await reach(build, 'app last step "Build my budget"')
      await build.click()
      await expect(page).toHaveURL(/budget-setup/, { timeout: 30_000 })
      await passOpener(page)
      // "Not right" on the income card re-asks the amount (flow.ts:81-85), the money question the owner hit.
      const w = await walk(page, { confirmIncome: false }, { stopBefore: (h) => h.control === 'amount' })
      expect(w.end, 'reached a Studio money question').toBe('stopped')
      const end = await answerWalk(page, { native: true, max: 3 })
      note('coverage', `Studio after onboarding: ${end}`)
      expect((await draftState(page))?.a?.income, 'Studio income typed on the pad is saved').toBe(8000)
    })
  })

  test('I-N2 a reopened Studio amount on the pad: Delete to empty, then type a new number; the new number is shown and saved @native-sim', async ({ page, user }) => {
    await shellCss(page)
    await asNative(page, 'ios', user.email, { pushInitial: 'granted' }, '/budget-setup')
    await page.getByRole('button', { name: /^Save more/ }).click()
    await passOpener(page)
    const at = await currentScreen(page)
    expect(at?.head.id, 'first Studio question is the income amount').toBe('income')
    const income = NODE.get('income')!
    await padField(page, income).click()
    await padType(page, '8000')
    await padClose(page)
    await finishIncomeCard(page)
    await cta(page).click()
    await expect.poll(async () => (await draftState(page))?.a?.income, { timeout: 30_000 }).toBe(8000)

    await knownBtn(page).click()
    await knownSheet(page).getByRole('button', { name: /^change: /i }).filter({ hasText: /8,?000/ }).first().click()
    await expect(knownSheet(page)).toBeHidden()
    const field = padField(page, income)
    expect(await shownValue(field), 'reopened with the old answer').toBe('8000')
    await field.click()
    await padDelete(page, 4)
    await softly.poll(() => shownValue(field), { timeout: 3000, message: 'P1 app: four Deletes empty the field (snap-back = ScreenStep.tsx:101 + flow.ts:104)' }).toBe('')
    await padType(page, '6500')
    await softly.poll(() => shownValue(field), { timeout: 3000, message: 'P1 app: the new number replaces the old one (the first digit cannot change if it snaps back)' }).toBe('6500')
    const shown = await shownValue(field)
    note('P1', `app reopen: after 4 x Delete + 6500 the field shows "${shown}"`)
    await padBlocks(page, textButton(main(page), 'Continue'), 'reopened income Continue with the number pad up')
    await padClose(page)
    await reach(cta(page), 'reopened income Continue after the pad closed')
    await cta(page).click()
    await expect.poll(async () => (await draftState(page))?.a?.income, { timeout: 30_000, message: 'the number shown is the number saved' }).toBe(Number(shown))
  })

  test('I-N3 app Studio to review, then the LineSheet amount on the pad: Save reachable, digits accepted on a prefilled amount, saved @native-sim', async ({ page, user }) => {
    await shellCss(page)
    await asNative(page, 'ios', user.email, { pushInitial: 'granted' }, '/budget-setup')
    await page.getByRole('button', { name: /^Save more/ }).click()
    await passOpener(page)
    const end = await answerWalk(page, { native: true, max: 40 })
    // A hard expect, not a skip: a skip would hide the soft S1 findings already recorded on the way.
    expect(end, 'app walk reached the review').toBe('review')
    await reach(reviewCta(page), 'app review sticky CTA', { soft: true })

    await main(page).getByRole('button', { name: 'Open Everyday', exact: true }).click()
    const line = main(page).getByRole('button', { name: /^groceries/i }).first()
    if ((await line.count()) === 0) {
      note('coverage', 'no Groceries line in this plan: LineSheet pad checks not run')
      return
    }
    await line.click()
    const sheet = page.getByRole('dialog', { name: /^groceries$/i })
    const field = padButton(page.locator('[role="dialog"]'), 'Monthly amount')
    const save = sheet.getByRole('button', { name: 'Save', exact: true })
    const prefill = await shownValue(field)
    note('P2', `LineSheet prefill "${prefill}"`)
    await field.click()
    // S2: Save is .sheet-cta, display:none while the pad is up (globals.css:745); the pad has no Done key.
    await padBlocks(page, textButton(page.locator('[role="dialog"]'), 'Save'), 'LineSheet Save with the number pad up (S2)')
    await padType(page, '7')
    const afterKey = await shownValue(field)
    note('P2', `one digit typed onto the prefill: "${prefill}" -> "${afterKey}"`)
    expect.soft(afterKey, `P2: a digit typed on the prefilled "${prefill}" is taken (NumberPad.tsx:55-58 drops it after 2 decimals)`).not.toBe(prefill)
    // The way to a new number on the pad: delete everything, then type it.
    await padDelete(page, afterKey.length)
    await expect.poll(() => shownValue(field)).toBe('')
    await padType(page, '1234')
    expect(await shownValue(field)).toBe('1234')
    await padClose(page)
    await reach(save, 'LineSheet Save after the pad closed')
    await save.click()
    await expect(sheet).toBeHidden()
    await localWait(page, (s) => s.budgetPlans?.at(-1)?.categories?.find((c: any) => /^groceries$/i.test(c.name) && c.amount === 1234), 30_000)
    await scrollsToBottom(page, 'app segment page after the LineSheet closed')
  })
})

// ================================================================ G4 (gate 2026-11-30): custom_numpad flag off (ce4153c)
// With the flag off (no row = off) the app renders money fields as a real input, so the phone's own keyboard shows. Web layer
// only: the fake iOS bridge proves which element renders and what inputMode it carries, not that iOS raises its keyboard.
test.describe('IOS-1 app path (simulated iOS bridge): custom_numpad off', () => {
  test('I-N4 Studio amount on native with custom_numpad off: a real input with inputMode decimal, no NumberPad; a prefill clears and retypes @native-sim', async ({ page, user }) => {
    note('Native verification required', 'the real iOS / Android keyboard showing for inputMode decimal')
    const flags: Record<string, unknown>[] = []
    page.on('response', async (r) => { if (/\/api\/flags(\?|$)/.test(r.url())) flags.push(await r.json().catch(() => ({}))) })
    await shellCss(page)
    await asNative(page, 'ios', user.email, { pushInitial: 'granted' }, '/budget-setup')
    expect(await page.evaluate(() => (window as any).Capacitor?.isNativePlatform?.() ?? false), 'fake bridge active').toBe(true)
    await page.getByRole('button', { name: /^Save more/ }).click()
    await passOpener(page)
    const at = await currentScreen(page)
    expect(at?.head.id, 'first Studio question is the income amount').toBe('income')
    const box = main(page).getByRole('textbox', { name: Q('income'), exact: true })
    await expect(box, 'the income amount is a real text input on native').toBeVisible()
    const info = await box.evaluate((el) => ({ tag: el.tagName, inputMode: (el as HTMLInputElement).inputMode, type: (el as HTMLInputElement).type, readOnly: (el as HTMLInputElement).readOnly }))
    note('numpad', `flags seen: ${JSON.stringify(flags.map((f: any) => ({ custom_numpad: f?.flags?.custom_numpad ?? '(absent)' })))}; field: ${JSON.stringify(info)}`)
    expect(info).toEqual({ tag: 'INPUT', inputMode: 'decimal', type: 'text', readOnly: false })
    await box.click()
    await page.waitForTimeout(500)
    expect(await padDialog(page).count(), 'no NumberPad dialog opens on tap').toBe(0)
    expect(await page.locator('[aria-label="Close number pad"]').count(), 'no NumberPad scrim').toBe(0)
    await box.fill('8000')
    await finishIncomeCard(page)
    await cta(page).click()
    await expect.poll(async () => (await draftState(page))?.a?.income, { timeout: 30_000 }).toBe(8000)
    // Reopen the prefilled answer (Known sheet) and change it with the keyboard.
    await knownBtn(page).click()
    await knownSheet(page).getByRole('button', { name: /^change: /i }).filter({ hasText: /8,?000/ }).first().click()
    await expect(knownSheet(page)).toBeHidden()
    const again = main(page).getByRole('textbox', { name: Q('income'), exact: true })
    expect(await again.evaluate((el) => (el as HTMLInputElement).inputMode), 'reopened field keeps inputMode decimal').toBe('decimal')
    await clearAndRetype(page, 'income', 8000, 6500)
  })
})
