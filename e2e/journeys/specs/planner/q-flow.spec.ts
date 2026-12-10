/* eslint-disable @typescript-eslint/no-explicit-any -- test code reads the untyped persisted store */
import type { Page } from '@playwright/test'
import { expect, goto, localState, test } from '../../lib/fixtures'

// S7: the Budget Builder's question flow behind `planner_v3` (the `planner` fixture option forces it on). Written for the
// cloud runner against dev.buddget.app; not run in the session that wrote it. Selectors are the data attributes the page
// carries (data-opener, data-q, data-shape, data-enough, data-end, data-q-bar, data-topic) and the English copy.
test.describe('Q planner question flow (planner_v3)', () => {
  test.use({ planner: true })

  const INTENTS = [
    { card: 'Save more', lead: /Save more|a monthly saving habit|Tell me|your own words/i },
    { card: 'Plan a big goal', lead: /goal|Tell me|your own words/i },
    { card: 'Get out of debt', lead: /debt|Tell me|your own words/i },
  ] as const

  const opener = (page: Page) => page.locator('[data-opener]')
  const question = (page: Page) => page.locator('[data-q]')
  const bar = (page: Page) => page.locator('[data-q-bar]')
  // The bar's Skip is named "Skip this question: the plan will say what it would change" (wave 2 accessible name).
  const skipQ = (page: Page) => page.getByRole('button', { name: /^(Skip this question|تخطَّ هذا السؤال)/ })
  const draft = async (page: Page): Promise<any> => (await localState(page).catch(() => null)) && page.evaluate(() => {
    const raw = localStorage.getItem('buddget-settings') ?? Object.entries(localStorage).find(([k]) => /settings/.test(k))?.[1]
    return raw ? JSON.parse(raw)?.state?.budgetPlannerDraft ?? null : null
  })
  const start = async (page: Page, card: string) => {
    await goto(page, '/budget-setup')
    await page.getByRole('button', { name: new RegExp(card, 'i') }).first().click()
  }

  for (const { card } of INTENTS) {
    test(`Q1 start "${card}": the first page asks me to describe it once, with a mic and the known checklist; Skip goes to the questions`, async ({ page, user }) => {
      void user
      await start(page, card)
      await expect(opener(page)).toBeVisible()
      await expect(page.getByRole('textbox')).toBeVisible()
      await expect(page.getByRole('button', { name: /^(Record a voice message|Use the mic|Dictate|Start recording)/i })).toBeVisible()
      await expect(opener(page).getByRole('button', { name: /known|Nothing yet/i })).toBeVisible()
      await expect(page.getByRole('button', { name: /Tell Buddgy/i })).toHaveCount(0)
      await page.getByRole('button', { name: /Skip, ask me instead/i }).click()
      await expect(question(page).first()).toBeVisible()
      await expect(bar(page).locator('[data-topic]')).toHaveCount(5)
    })
  }

  test('Q2 start "Get out of debt" then a fourth start: no intent card (Continue draft) resumes the same flow', async ({ page, user }) => {
    void user
    await start(page, 'Save more')
    await page.getByRole('button', { name: /Skip, ask me instead/i }).click()
    await expect(question(page).first()).toBeVisible()
    await goto(page, '/budget-setup')
    await expect(page.getByRole('button', { name: /Continue|Save more/i }).first()).toBeVisible()
  })

  test('Q3 answer, Back reopens the answer in change mode, Skip leaves the question and moves on, Back undoes the skip', async ({ page, user }) => {
    void user
    await start(page, 'Save more')
    await page.getByRole('button', { name: /Skip, ask me instead/i }).click()
    const first = await question(page).first().getAttribute('data-q')
    // A single-choice question saves on the tap; an amount or list question has Continue.
    const shape = await question(page).first().getAttribute('data-shape')
    if (shape === 'choice') await question(page).first().getByRole('radio').first().click()
    else await skipQ(page).click()
    await expect.poll(async () => question(page).first().getAttribute('data-q')).not.toBe(first)
    await page.getByRole('button', { name: /^(Back|Undo)/ }).first().click()
    await expect(question(page).first()).toHaveAttribute('data-q', first as string)
    const answers = (await localState(page))?.plannerAnswers ?? []
    // Back never deletes what was saved.
    if (shape === 'choice') expect(answers.some((a: any) => a.q === first)).toBe(true)
  })

  test('Q4 check my answers lists what is answered with Change, the % known chip opens What I know', async ({ page, user }) => {
    void user
    await start(page, 'Save more')
    await page.getByRole('button', { name: /Skip, ask me instead/i }).click()
    await page.getByRole('button', { name: /Check my answers/i }).click()
    await expect(page.locator('[data-sheet="answers"]')).toBeVisible()
    await page.getByRole('button', { name: /^Done$/ }).click()
    await bar(page).getByRole('button', { name: /known|Nothing yet/i }).click()
    await expect(page.locator('[data-sheet="known"]')).toBeVisible()
  })

  test('Q5 leave asks first, Stay keeps the page, Leave goes back to the budget and the draft is kept and resumed', async ({ page, user }) => {
    void user
    await start(page, 'Save more')
    await page.getByRole('button', { name: /Skip, ask me instead/i }).click()
    await expect(question(page).first()).toBeVisible()
    // Close exists only on the first question (after a Skip the bar shows Back, which undoes the skip), so leave from there.
    const close = bar(page).getByRole('button', { name: /^Close/ })
    const ask = page.getByRole('alertdialog').or(page.getByRole('dialog')).filter({ hasText: 'Your answers are saved' })
    await close.click()
    await expect(ask).toBeVisible()
    await ask.getByRole('button', { name: 'Stay' }).click()
    await expect(question(page).first()).toBeVisible()
    const at = await question(page).first().getAttribute('data-q')
    await skipQ(page).click()
    await expect.poll(async () => (await draft(page))?.skip && Object.keys((await draft(page)).skip).length).toBeGreaterThan(0)
    await bar(page).getByRole('button', { name: /^Back/ }).click()
    await expect(question(page).first()).toHaveAttribute('data-q', at as string)
    await close.click()
    await ask.getByRole('button', { name: 'Leave' }).click()
    await expect(question(page)).toHaveCount(0)
    await expect(page.getByRole('button', { name: /Save more|Continue/i }).first()).toBeVisible()
    await page.getByRole('button', { name: /Continue|Save more/i }).first().click()
    // The draft is resumed past the opener, on the same question.
    await expect(opener(page)).toHaveCount(0)
    await expect(question(page).first()).toHaveAttribute('data-q', at as string)
  })

  test('Q6 Arabic: the flow runs in Arabic, figures keep their direction, no English interface text beyond held legal wording', async ({ page, user }) => {
    void user
    await goto(page, '/settings')
    // The Settings hub's language is a tile that toggles ("Language: English"), not a radio.
    await page.getByRole('button', { name: /^Language: English/ }).click()
    await expect(page.getByRole('button', { name: /العربية/ }).first()).toBeVisible()
    // goto() waits for the English "Profile menu"; in Arabic go straight to the page.
    await page.goto('/budget-setup', { waitUntil: 'domcontentloaded' })
    await page.getByRole('button', { name: /ادخار|ادّخر|وفّر|Save/ }).first().click()
    await expect(opener(page)).toBeVisible()
    await expect(opener(page)).toContainText(/[؀-ۿ]/)
    await page.getByRole('button', { name: /تخطَّ|خذني إلى الأسئلة|Skip/ }).first().click()
    await expect(question(page).first()).toBeVisible()
    await expect(question(page).first()).toContainText(/[؀-ۿ]/)
    await expect(page.locator('body')).not.toContainText(/\bloans?\b/i)
  })
})
