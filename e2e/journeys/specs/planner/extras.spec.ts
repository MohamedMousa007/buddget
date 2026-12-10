/* eslint-disable @typescript-eslint/no-explicit-any -- test code reads the untyped persisted store */
import type { Page } from '@playwright/test'
import { expect, goto, localState, test } from '../../lib/fixtures'
import { patchProfile } from '../round4/onb-helpers'
import { SEED, seedRows } from '../round4/stu-helpers'

// Pre-launch checks of the Budget Builder behind `planner_v3` (2026-12-10, builder + onboarding suites on dev): Blank then
// leave keeps nothing, /budget-setup never stays on its loading state, and the D48 spare-money proposal on a debt-heavy user
// in English and Arabic. Synthetic users are deleted by the fixture.
test.describe('X planner pre-launch extras (planner_v3)', () => {
  test.use({ planner: true })

  const flagsAnswered = (page: Page) => page.waitForResponse((r) => /\/api\/flags(\?|$)/.test(r.url()))
  const startCards = (page: Page) => page.getByRole('button', { name: /^(Save more|Get out of debt|Plan a big goal|Blank)/ })
  const plannerOrStart = (page: Page) => page.locator('[data-opener], [data-q], [data-planner-flow], [data-blank-builder]')

  test('X1 Blank then leave without adding a line: no draft plan and no blank answer is kept, and the chooser comes back clean', async ({ page, user }) => {
    void user
    const flags = flagsAnswered(page)
    await goto(page, '/budget-setup')
    await flags
    const plansBefore = ((await localState(page)).budgetPlans ?? []).length
    await page.getByRole('button', { name: /^Blank/i }).first().click()
    await expect(page.locator('[data-blank-builder]')).toBeVisible()
    await page.getByRole('button', { name: 'Close: your lines are saved' }).click()
    // Leaving may ask first; with nothing added there is nothing to keep.
    const ask = page.getByRole('alertdialog').or(page.getByRole('dialog'))
    if (await ask.getByRole('button', { name: 'Leave' }).isVisible({ timeout: 2000 }).catch(() => false)) await ask.getByRole('button', { name: 'Leave' }).click()
    await expect(page.locator('[data-blank-builder]')).toHaveCount(0)
    const s = await localState(page)
    expect((s.budgetPlans ?? []).length, 'plans after Blank then leave').toBe(plansBefore)
    expect((s.budgetPlans ?? []).filter((p: any) => p.status === 'draft')).toHaveLength(0)
    expect((s.plannerAnswers ?? []).filter((a: any) => String(a.q).startsWith('blank-'))).toHaveLength(0)
    await page.reload({ waitUntil: 'domcontentloaded' })
    await expect(startCards(page).first()).toBeVisible({ timeout: 30_000 })
    await expect(page.getByRole('button', { name: /^Continue/ })).toHaveCount(0)
  })

  test('X2 /budget-setup is never stuck loading: a fresh load shows the start cards, and a slow flags answer ends on the builder', async ({ page, user }) => {
    void user
    for (let i = 0; i < 3; i++) {
      const t0 = Date.now()
      await page.goto('/budget-setup', { waitUntil: 'domcontentloaded' })
      await expect(startCards(page).first()).toBeVisible({ timeout: 15_000 })
      test.info().annotations.push({ type: 'load', description: `load ${i + 1}: start cards after ${Date.now() - t0} ms` })
    }
    // Flags answer after 6 s: tapping Save more shows the loading state, then the builder, never the old Studio.
    await page.route(/\/api\/flags(\?|$)/, async (route) => { await new Promise((r) => setTimeout(r, 6000)); await route.fallback() })
    await page.goto('/budget-setup', { waitUntil: 'domcontentloaded' })
    await page.getByRole('button', { name: /^Save more/ }).first().click({ timeout: 6000 })
    await expect(plannerOrStart(page).first()).toBeVisible({ timeout: 20_000 })
    await expect(page.locator('[data-planner-flow], [data-opener], [data-q]').first()).toBeVisible()
  })

  test('X3 /budget-setup with /api/flags failing (503 every time): Save more does not stay on the loading state', async ({ page, user }) => {
    void user
    await goto(page, '/flow')
    await page.route(/\/api\/flags(\?|$)/, (route) => route.fulfill({ status: 503, contentType: 'application/json', body: '{"error":"Flags unavailable"}' }))
    await page.goto('/budget-setup', { waitUntil: 'domcontentloaded' })
    await expect(startCards(page).first()).toBeVisible({ timeout: 30_000 })
    await page.getByRole('button', { name: /^Save more/ }).first().click()
    // Any screen with content is fine (builder, old Studio, an error with a way out); a skeleton for 30 s is stuck.
    await page.waitForTimeout(30_000)
    const shown = await page.locator('main').filter({ visible: true }).innerText()
    test.info().annotations.push({ type: 'after-30s', description: shown.slice(0, 400) })
    expect(shown.replace(/\s+/g, ' ').trim().length, 'main has content after 30 s with flags failing').toBeGreaterThan(20)
  })

  for (const lang of ['en', 'ar'] as const) {
    test(`X4 D48 spare money on a debt-heavy user (${lang}): Get out of debt proposes extra to a debt first, and Accept keeps it`, async ({ page, user }) => {
      await goto(page, '/budget-setup')
      await seedRows(page, user.id, 'income_sources', [SEED.income(45000)])
      // One insert per row: a PostgREST bulk insert needs the same keys in every row.
      for (const d of [
        { ...SEED.card(24000), name: 'QA card', interest_rate: 32 },
        { name: 'QA bank loan', person: 'Bank', amount: 90000, remaining_amount: 90000, starting_balance: 90000, currency: 'EGP', debt_type: 'loan', direction: 'i_owe', status: 'active', interest_rate: 24, installment_amount: 4000, installment_frequency: 'monthly' },
        { name: 'QA phone', person: 'Shop', amount: 12000, remaining_amount: 12000, starting_balance: 12000, currency: 'EGP', debt_type: 'installment', direction: 'i_owe', status: 'active', installment_amount: 1000, installment_frequency: 'monthly', installment_provider_name: 'Shop' },
      ]) await seedRows(page, user.id, 'debts', [d])
      if (lang === 'ar') {
        await goto(page, '/settings')
        await page.getByRole('button', { name: /^Language: English/ }).click()
        await expect(page.getByRole('button', { name: /العربية/ }).first()).toBeVisible()
      }
      const flags = flagsAnswered(page)
      await page.goto('/budget-setup', { waitUntil: 'domcontentloaded' })
      await flags
      await page.getByRole('button', { name: lang === 'ar' ? /^الخروج من الدين/ : /^Get out of debt/ }).first().click()
      await page.getByRole('button', { name: lang === 'ar' ? /^تخطَّ، اسألني/ : /Skip, ask me instead/ }).first().click()
      // Answer where they live (no rent) and skip the rest, then build.
      const build = page.getByRole('button', { name: lang === 'ar' ? /ابنِ خطتي|ابن خطتي/ : /Build my plan/ })
      const review = page.locator('[data-planner-flow="review"]')
      for (let i = 0; i < 50 && !(await build.isVisible()) && !(await review.isVisible()); i++) {
        const q = page.locator('[data-q]').first()
        const id = await q.getAttribute('data-q', { timeout: 5000 }).catch(() => null)
        if (id === 'housing.status') { await q.getByRole('radio').nth(3).click(); await page.waitForTimeout(400); continue }
        await page.getByRole('button', { name: /^(Skip this question|تخطَّ هذا السؤال)/ }).click({ timeout: 3000 }).catch(() => undefined)
      }
      if (!(await review.isVisible())) await build.click()
      await expect(review).toBeVisible()
      // The review's blocker, if any, is answered from "Answer it" the same way.
      for (let i = 0; i < 5 && (await page.locator('[data-spare-why-not]').isVisible()); i++) {
        await page.getByRole('button', { name: lang === 'ar' ? /أجب عنه|أجِب/ : /^Answer it$/ }).first().click()
        const q = page.locator('[data-q]').first()
        await expect(q).toBeVisible()
        test.info().annotations.push({ type: 'blocker', description: `${await q.getAttribute('data-q')}` })
        const qid = (await q.getAttribute('data-q')) ?? ''
        if (qid === 'housing.status') await q.getByRole('radio').nth(3).click()
        else if (qid.startsWith('debt.payment')) {
          // The card's monthly payment (seeded without one): 2,000 a month, due on the 5th.
          await q.getByRole('textbox').first().fill('2000')
          const cont = page.getByRole('button', { name: /^(Continue|متابعة)$/ })
          if (await cont.isDisabled()) {
            await q.getByRole('button', { name: /^(Day it is due|يوم الاستحقاق)/ }).first().click()
            const day = page.getByRole('dialog').filter({ has: page.getByRole('radiogroup') })
            await day.getByRole('radio', { name: '5', exact: true }).click()
            await day.getByRole('button', { name: /^(Done|تم)$/ }).click()
          }
          await cont.click()
        } else break
        if (await build.isVisible({ timeout: 3000 }).catch(() => false)) await build.click()
        await expect(review).toBeVisible()
      }
      const whyNot = page.locator('[data-spare-why-not]')
      if (await whyNot.isVisible()) test.info().annotations.push({ type: 'spare-why-not', description: `${await whyNot.getAttribute('data-spare-why-not')}: ${await whyNot.innerText()}` })
      const spare = page.locator('[data-spare]')
      await expect(spare, 'the D48 spare-money card').toBeVisible()
      test.info().annotations.push({ type: 'spare', description: (await spare.innerText()).replace(/\s+/g, ' ') })
      // D48: shown before the steps, first row is a debt that can take extra (not the instalment), Accept stores it.
      expect(await page.evaluate(() => {
        const a = document.querySelector('[data-spare]'); const b = document.querySelector('[data-steps]')
        return !!a && !!b && !!(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING)
      }), 'spare card before the steps').toBe(true)
      const row = spare.locator('[data-spare-row]').first()
      await expect(row).toBeVisible()
      await expect(spare.locator('[data-spare-row]')).not.toContainText(/QA phone/)
      if (lang === 'ar') await expect(spare).toContainText(/[؀-ۿ]/)
      await row.getByRole('button', { name: lang === 'ar' ? /^أوافق/ : /^Accept/ }).click()
      await expect(row).toHaveAttribute('data-spare-accepted', 'yes')
    })
  }

  test.describe('on the tour', () => {
    test.use({ tour: true })

    /** Seeds a tour waiting at Budget and income, builds a Save more plan with every question skipped, and approves it. */
    const approveOnTour = async (page: Page, userId: string) => {
      // The start screens and the first eight stops are already behind this user: the tour waits at Budget.
      const skipped = Object.fromEntries(['flow', 'accounts', 'sms', 'income', 'subs', 'savings', 'debts', 'goals'].map((k) => [k, 'skipped']))
      await patchProfile(userId, { financial_profile: { onboarding: { v: 1, step: 0, startedAt: new Date().toISOString(), tour: { stop: 'budget', paused: false, status: skipped } } }, updated_at: new Date(Date.now() + 5000).toISOString() })
      await seedRows(page, userId, 'income_sources', [SEED.income(20000)])
      await expect.poll(async () => (await tourOf(page))?.tour?.stop).toBe('budget')
      const flags = flagsAnswered(page)
      await page.goto('/budget-setup', { waitUntil: 'domcontentloaded' })
      await flags
      await page.getByRole('button', { name: /^Save more(?! ·)/ }).first().click()
      await page.getByRole('button', { name: /Skip, ask me instead/ }).click()
      const build = page.getByRole('button', { name: /Build my plan/ })
      for (let i = 0; i < 50 && !(await build.isVisible()); i++) await page.getByRole('button', { name: /^Skip this question/ }).click({ timeout: 3000 }).catch(() => undefined)
      await build.click()
      await page.locator('[data-approve]').click()
      await expect(page.getByText('Your first plan is ready.')).toBeVisible()
      await expect.poll(async () => (await localState(page)).activeBudgetPlanId).not.toBeNull()
      const rec = await tourOf(page)
      test.info().annotations.push({ type: 'record after approve', description: JSON.stringify({ tour: rec?.tour, doneAt: rec?.doneAt ?? null }) })
      expect(rec?.tour?.status?.budget, 'Budget stop after the first plan').toBe('done')
    }
    const tourOf = async (page: Page) => (await localState(page))?.profile?.financialProfile?.onboarding

    test('X5 BO-02: on the tour, the finish waits while the first plan cheer is open, and its Undo takes the plan back', async ({ page, user }) => {
      await approveOnTour(page, user.id)
      await expect(page.getByRole('dialog', { name: "You're set up." })).toHaveCount(0)
      await page.getByRole('button', { name: /^Undo: not active yet/ }).click({ timeout: 8000 })
      await expect.poll(async () => (await localState(page)).activeBudgetPlanId).toBeNull()
      await expect(page.getByRole('dialog', { name: "You're set up." })).toHaveCount(0)
    })

    test('X6 on the tour, See my plan closes the cheer, then the finish shows; after Start using buddget the first plan stays active and the tour is finished', async ({ page, user }) => {
      await approveOnTour(page, user.id)
      await page.getByRole('button', { name: /See my plan/i }).click()
      await page.getByRole('dialog', { name: "You're set up." }).getByRole('button', { name: 'Start using buddget' }).click()
      // The Pro trial card follows the finish while the trial runs; the record is finished from there.
      const pro = page.getByRole('dialog', { name: 'Your Pro trial is on' })
      if (await pro.isVisible({ timeout: 5000 }).catch(() => false)) await pro.getByRole('button', { name: 'Start using buddget' }).click()
      await expect.poll(async () => (await tourOf(page))?.doneAt ?? null).not.toBeNull()
      expect((await localState(page)).activeBudgetPlanId).not.toBeNull()
      const undo = page.getByRole('button', { name: /^Undo: not active yet/ })
      const shown = await undo.isVisible({ timeout: 3000 }).catch(() => false)
      test.info().annotations.push({ type: 'cheer after finish', description: `cheer Undo shown: ${shown}; url ${page.url()}` })
      if (shown) {
        await undo.click()
        await expect.poll(async () => (await localState(page)).activeBudgetPlanId).toBeNull()
        const rec = await tourOf(page)
        test.info().annotations.push({ type: 'record after undo', description: JSON.stringify({ tour: rec?.tour, doneAt: rec?.doneAt ?? null }) })
      }
    })
  })
})
