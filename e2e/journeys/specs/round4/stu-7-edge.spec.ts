/* eslint-disable no-empty-pattern -- Playwright fixture functions take an empty first argument */
/* eslint-disable @typescript-eslint/no-explicit-any -- test code reads untyped store and PostgREST JSON */
// Round 5: Studio edge cases and the persona axes the earlier rounds left open (README-round5.md maps every test to its
// brief row). /api/budget/ai is stubbed everywhere (no real model). Counts read from the server are ids and status only.
import type { Locator, Page } from '@playwright/test'
import { flowReadiness, nextQuestion, screenNodes } from '../../../../src/lib/budget/flow/flow'
import type { FlowState } from '../../../../src/lib/budget/flow/types'
import { rows } from '../../lib/admin'
import { appNav, goto, localState, localWait } from '../../lib/fixtures'
import { serverRows } from '../../lib/server'
import { blur } from '../../lib/ui'
import { expect, test } from './guard'
import { patchProfile, toStep } from './onb-helpers'
import {
  PERSONAS, Q, SEED, activateBtn, aiMode, asked, backBtn, buildNowBtn, buildingHeading, callsOf, checkAllFlagged, cta, draftState, heading, headingFor, knownBug,
  latestPlan, lineNamed, looksRightContinue, main, note, openStudio, openerBox, readOpener, recordPersona, resetAi, reviewCta, seedRows, serverPlans, skipOpener,
  stuAi, understoodHeading, walk, waitReview, type Answers, type Intent,
} from './stu-helpers'

const ai = aiMode()
test.use({ ai: async ({}, provide) => { await provide(stuAi(ai)) } })
test.describe.configure({ timeout: 420_000 })
test.beforeEach(() => resetAi(ai))

const SKIPPABLE = ['lowMonth', 'taxPct', 'mortgageYears', 'propertyCosts', 'schoolFees', 'childcare', 'healthCost', 'cardApr', 'loanApr', 'bnplLeft', 'debtExtra', 'goalSaved', 'bigSoonAmount', 'annualTotal']
const chooserSave = (page: Page) => page.getByRole('button', { name: /^Save more/ })
const radio = (page: Page, id: string, label: string) => main(page).getByRole('radiogroup', { name: Q(id), exact: true }).getByRole('radio', { name: label, exact: true })
const plansNow = async (userId: string) => serverPlans(userId)
const activeId = async (userId: string) => ((await rows('profiles', userId, 'select=active_budget_plan_id'))[0]?.active_budget_plan_id ?? null) as string | null

/** Two real finger taps on the centre of `target`, `gap` ms apart (a human double tap, not Playwright's dblclick). */
async function doubleTap(page: Page, target: Locator, gap = 120) {
  const box = await target.boundingBox()
  expect(box, 'target on screen').not.toBeNull()
  const x = box!.x + box!.width / 2
  const y = box!.y + box!.height / 2
  await page.touchscreen.tap(x, y)
  await page.waitForTimeout(gap)
  await page.touchscreen.tap(x, y)
}

/** The first Studio card by hand (needed before any draft exists): income, Salary, Same every month, Secure. */
async function answerIncomeCard(page: Page, amount: number) {
  await expect.poll(() => heading(page), { timeout: 30_000 }).toBe(Q('income'))
  await main(page).getByRole('textbox', { name: Q('income'), exact: true }).fill(String(amount))
  await blur(page)
  await main(page).getByRole('group', { name: Q('incomeType'), exact: true }).getByRole('button', { name: 'Salary', exact: true }).click()
  await radio(page, 'incomeStability', 'Same every month').click()
  await radio(page, 'jobSecurity', 'Secure').click()
  await cta(page).click()
}

/** Waits until the screen on show is the one the persisted draft points at (its first field's heading). */
async function settled(page: Page): Promise<FlowState | null> {
  const found: { s: FlowState | null } = { s: null }
  await expect.poll(async () => {
    if (await reviewCta(page).isVisible().catch(() => false)) { found.s = null; return true }
    const s = await draftState(page)
    const head = s ? nextQuestion(s) : undefined
    if (!s || !head) return false
    const first = screenNodes(s, head, {}, [])[0] ?? head
    found.s = s
    return headingFor(first, s).test(await heading(page))
  }, { timeout: 60_000, message: 'Studio screen matches the draft' }).toBe(true)
  return found.s
}

// ------------------------------------------------------------------ ENG-21 by the natural path
test.describe('STU-7 no income, natural path', () => {
  test.use({ onboarding: true })

  test('E1 ENG-21: "I don\'t have regular income" then Build my budget: the Studio income card cannot be passed without at least 1', async ({ page, user }) => {
    await toStep(page, user.id, 'budget', { accounts: 'later', income: 'none', goals: ['budget'] })
    await localWait(page, (s) => s.settings?.noIncomeDeclared === true)
    await page.getByRole('button', { name: 'Build my budget' }).click()
    await expect(page).toHaveURL(/\/budget-setup/, { timeout: 30_000 })
    await skipOpener(page)
    await expect.poll(() => heading(page), { message: 'no income known: no confirm card, the income question' }).toBe(Q('income'))
    const box = main(page).getByRole('textbox', { name: Q('income'), exact: true })
    await expect(cta(page), 'blank income').toBeDisabled()
    await box.fill('0')
    await blur(page)
    const type = main(page).getByRole('group', { name: Q('incomeType'), exact: true })
    if (await type.isVisible().catch(() => false)) await type.getByRole('button', { name: 'Allowance', exact: true }).click()
    await expect(cta(page), 'income 0 (ScreenStep.tsx:35 needs at least 1)').toBeDisabled()
    knownBug('ENG-21', 'a person with no income cannot finish the Studio without inventing an income: the income question needs at least 1 and has no skip, so the no-income plan (never activatable, stu-4 R5) is reached only through STU-02')
    note('finding', 'natural path blocked at the income card; nothing was built')
    await box.fill('1')
    await blur(page)
    if (await type.isVisible().catch(() => false)) await type.getByRole('button', { name: 'Allowance', exact: true }).click()
    await expect(cta(page), 'the smallest accepted income').toBeEnabled()
    expect(await plansNow(user.id)).toHaveLength(0)
  })
})

// ------------------------------------------------------------------ STU-11: leaving mid-build
type Point = 'started' | 'hang' | 'fallback'
type Exit = 'tab' | 'back' | 'goto'
const POINT: Record<Point, string> = { started: 'as the build starts', hang: '12 s into a hanging refinement', fallback: 'after the 30 s engine fallback' }
const EXIT: Record<Exit, string> = { tab: 'the in-app Flow tab', back: 'browser back', goto: 'a full navigation' }

async function leave(page: Page, exit: Exit) {
  if (exit === 'back') await page.goBack({ waitUntil: 'domcontentloaded' }).catch(() => undefined)
  else if (exit === 'goto') await page.goto('/flow', { waitUntil: 'domcontentloaded' })
  else {
    const nav = appNav(page)
    const header = page.getByRole('button', { name: /^Back to Flow/ }).first()
    if (await nav.isVisible().catch(() => false)) await nav.getByRole('link', { name: 'Flow', exact: true }).click()
    else if (await header.isVisible().catch(() => false)) {
      note('STU-11', 'no tab bar on this screen; the in-app exit is the header "Back to Flow"')
      await header.click()
    } else {
      note('STU-11', 'no in-app way out on this screen (no tab bar, no Back to Flow, no Close): fell back to browser back')
      await page.goBack({ waitUntil: 'domcontentloaded' }).catch(() => undefined)
    }
  }
  await expect(page).toHaveURL(/\/flow/, { timeout: 30_000 })
}

test.describe('STU-7 leaving mid-build (STU-11)', () => {
  for (const point of ['started', 'hang', 'fallback'] as Point[]) {
    for (const exit of ['tab', 'back', 'goto'] as Exit[]) {
      test(`L-${point}-${exit} STU-11: leaving ${POINT[point]} by ${EXIT[exit]}: plans counted before and after, never two, nothing activated`, async ({ page, user }) => {
        ai.build = 'hang'
        await openStudio(page, 'save')
        await skipOpener(page)
        expect(await plansNow(user.id), 'before').toHaveLength(0)
        if (point === 'fallback') {
          const w = await walk(page, PERSONAS.EG1.answers, { timeout: 90_000 })
          expect(w.end).toBe('review')
        } else {
          await walk(page, PERSONAS.EG1.answers, { untilBuilding: true })
          await expect(buildingHeading(page)).toBeVisible()
          await expect(main(page).getByRole('button', { name: 'Close', exact: true }), 'the Building screen offers no Close while it works (StudioPage.tsx BuildingScreen)').toHaveCount(0)
          if (point === 'hang') await page.waitForTimeout(12_000)
        }
        await leave(page, exit)
        // R4 B10 saw the late writes 1.5-4.3 s after leaving.
        await page.waitForTimeout(10_000)
        const after = await plansNow(user.id)
        note('STU-11', `${point}/${exit}: before 0, after ${after.length} [${after.map((p) => p.status).join(', ')}]; design (StudioPage.tsx:243): no plan after leaving mid-build`)
        if (point !== 'fallback' && after.length === 1) knownBug('STU-11', `a build left ${POINT[point]} by ${EXIT[exit]} still wrote a draft plan (R4 B10)`)
        expect(after.length, 'never more than one plan').toBeLessThanOrEqual(1)
        if (point === 'fallback') expect(after, 'the fallback plan was saved before leaving').toHaveLength(1)
        expect(after.every((p) => p.status === 'draft'), 'leaving activates nothing').toBe(true)
        expect(await activeId(user.id)).toBeNull()

        // Coming back: the chooser (draft kept, build resumes), or the Budget page showing a plan written after leaving.
        ai.build = 'unchanged'
        await goto(page, '/budget-setup')
        const seen: { at: string | null } = { at: null }
        await expect.poll(async () => {
          seen.at = (await chooserSave(page).isVisible().catch(() => false)) ? 'chooser'
            : (await reviewCta(page).isVisible().catch(() => false)) ? 'review'
              : (await main(page).getByRole('button', { name: /^New plan/ }).first().isVisible().catch(() => false)) ? 'budget page' : null
          return seen.at
        }, { timeout: 60_000, message: 'what /budget-setup shows after coming back' }).not.toBeNull()
        note('STU-11 return', `${point}/${exit}: /budget-setup shows ${seen.at}`)
        if (seen.at === 'chooser' && after.length === 0) {
          await chooserSave(page).click()
          await waitReview(page, 90_000)
        }
        await page.waitForTimeout(5_000)
        const final = await serverPlans(user.id, (r) => r.length >= 1, 60_000)
        expect(final, 'one plan in the end, never two').toHaveLength(1)
        expect(await serverRows('income_sources', user.id, 'select=id&deleted_at=is.null', () => true), 'the income record is reused, not duplicated').toHaveLength(1)
      })
    }
  }
})

// ------------------------------------------------------------------ double taps, refresh, two tabs, offline
test.describe('STU-7 taps, reloads, tabs and offline', () => {
  test('T1 a double tap on the last card\'s Continue builds once: one build call, one plan', async ({ page, user }) => {
    const persona = PERSONAS.AE2
    // R7b fix: the stub answers in under the 120 ms between taps, so the second tap hit the review. A 2 s delay keeps the
    // second tap on the Building screen (no button there); fallback() still reaches the guard stub, so builds are counted.
    await page.route('**/api/budget/ai', async (r) => { await new Promise((res) => setTimeout(res, 2_000)); await r.fallback() })
    await openStudio(page, 'save')
    await skipOpener(page)
    await walk(page, persona.answers, { stopBefore: (h) => h.id === 'priorities' })
    await main(page).getByRole('group', { name: Q('priorities'), exact: true }).getByRole('checkbox', { name: 'Safety net', exact: true }).click()
    await doubleTap(page, cta(page))
    // A check card may follow priorities; the walker finishes whatever is left.
    const w = await walk(page, persona.answers)
    expect(w.end).toBe('review')
    await page.waitForTimeout(5_000)
    expect(callsOf(ai, 'build'), 'one build').toHaveLength(1)
    await expect.poll(async () => ((await localState(page))?.budgetPlans ?? []).length, { timeout: 30_000 }).toBe(1)
    await serverPlans(user.id, (r) => r.length === 1)
  })

  test('T2 a double tap on "Good enough, build now" builds once', async ({ page, user }) => {
    // R7b fix: the stub answers in under the 120 ms between taps, so the second tap hit the review. A 2 s delay keeps the
    // second tap on the Building screen (no button there); fallback() still reaches the guard stub, so builds are counted.
    await page.route('**/api/budget/ai', async (r) => { await new Promise((res) => setTimeout(res, 2_000)); await r.fallback() })
    await openStudio(page, 'save')
    await skipOpener(page)
    const w = await walk(page, PERSONAS.AE2.answers, { stopBefore: (_h, s) => flowReadiness(s).enough })
    expect(w.end, 'readiness reached 85% before the last card').toBe('stopped')
    await expect(buildNowBtn(page)).toBeVisible()
    await doubleTap(page, buildNowBtn(page))
    await waitReview(page)
    await page.waitForTimeout(5_000)
    expect(callsOf(ai, 'build')).toHaveLength(1)
    await expect.poll(async () => ((await localState(page))?.budgetPlans ?? []).length, { timeout: 30_000 }).toBe(1)
    await serverPlans(user.id, (r) => r.length === 1)
  })

  test('T3 a human double tap on Activate makes one activation (R3 used dblclick)', async ({ page, user }) => {
    await openStudio(page, 'save')
    await skipOpener(page)
    expect((await walk(page, PERSONAS.SA3.answers)).end).toBe('review')
    await checkAllFlagged(page)
    await expect(activateBtn(page)).toBeEnabled()
    const plan = await latestPlan(page)
    await doubleTap(page, activateBtn(page))
    const st = await localWait(page, (s) => (s.activeBudgetPlanId === plan.id ? s : null))
    await page.waitForTimeout(3_000)
    expect((await localState(page)).budgetPlanActivations).toHaveLength(1)
    expect(st.budgetPlans).toHaveLength(1)
    await serverPlans(user.id, (r) => r.length === 1 && r[0].status === 'ready')
    const acts = await serverRows('budget_plan_activations', user.id, 'select=id&deleted_at=is.null', (r) => r.length >= 1)
    expect(acts).toHaveLength(1)
  })

  test('T4 a reload with a half-filled card resumes the same question, empty: unsaved choices are not kept', async ({ page, user }) => {
    void user
    await openStudio(page, 'save')
    await skipOpener(page)
    await walk(page, PERSONAS.EG1.answers, { stopBefore: (h) => h.id === 'housing' })
    await radio(page, 'housing', 'I rent').click()
    await main(page).getByRole('textbox', { name: Q('rent'), exact: true }).fill('4321')
    const before = await draftState(page)
    await page.reload({ waitUntil: 'domcontentloaded' })
    await openStudio(page, 'save')
    await expect.poll(() => heading(page)).toBe(Q('housing'))
    await expect(radio(page, 'housing', 'I rent')).toHaveAttribute('aria-checked', 'false')
    await expect(main(page).getByRole('textbox', { name: Q('rent'), exact: true })).toHaveCount(0)
    const after = await draftState(page)
    expect(after?.a, 'same answers as before the reload').toEqual(before?.a)
    expect(after?.a).not.toHaveProperty('housing')
    const w = await walk(page, PERSONAS.EG1.answers, { max: 1 })
    expect(w.heads[0], 'the resumed card is still answerable').toBe('housing')
  })

  test('T5 two tabs on the same account answering the same card: the last write wins, one income record, one plan', async ({ page, context, user }) => {
    await openStudio(page, 'save')
    await skipOpener(page)
    const b = await context.newPage()
    await goto(b, '/budget-setup')
    await chooserSave(b).click()
    await expect.poll(() => heading(b), { timeout: 30_000, message: 'tab B resumes the same draft at the income card' }).toBe(Q('income'))
    await answerIncomeCard(page, 7000)
    await expect.poll(async () => (await draftState(page))?.a.income ?? null).toBe(7000)
    await answerIncomeCard(b, 9000)
    await expect.poll(async () => (await draftState(b))?.a.income ?? null).toBe(9000)
    note('two-tabs', `after tab B: shared draft income ${(await draftState(page))?.a.income}`)
    await b.close()
    const w = await walk(page, PERSONAS.EG1.answers)
    expect(w.end).toBe('review')
    const facts = callsOf(ai, 'build').at(-1)?.body.facts as any
    note('two-tabs', `the build sized the plan on ${facts?.monthlyIncome} (tab A typed 7,000, tab B 9,000)`)
    expect([7000, 9000]).toContain(facts?.monthlyIncome)
    await serverPlans(user.id, (r) => r.length === 1)
    await page.waitForTimeout(3_000)
    expect(await serverRows('income_sources', user.id, 'select=id&deleted_at=is.null', () => true), 'one income record').toHaveLength(1)
  })

  test('T6 offline for the last cards and the build: the engine plan is kept locally and reaches the server once back online', async ({ page, context, user }) => {
    await openStudio(page, 'save')
    await skipOpener(page)
    // R7b fix: page routes answer inside the browser, so setOffline never blocked the stub; abort the AI call while offline.
    let offline = false
    await page.route('**/api/budget/ai', (r) => (offline ? r.abort('internetdisconnected') : r.fallback()))
    await walk(page, PERSONAS.AE2.answers, { stopBefore: (h) => h.id === 'priorities' })
    offline = true
    await context.setOffline(true)
    const w = await walk(page, PERSONAS.AE2.answers, { timeout: 90_000 })
    expect(w.end, 'offline: the build falls back to the engine and the review opens').toBe('review')
    expect(callsOf(ai, 'build'), 'offline: no build reached the stub, engine-only plan').toHaveLength(0)
    // R7b wait fix: poll the local store (a single read raced the offline save); the expected count is unchanged.
    await expect.poll(async () => ((await localState(page))?.budgetPlans ?? []).length, { timeout: 30_000 }).toBe(1)
    offline = false
    await context.setOffline(false)
    await serverPlans(user.id, (r) => r.length === 1, 90_000)
    await serverRows('income_sources', user.id, 'select=id&deleted_at=is.null', (r) => r.length === 1, 60_000)
  })
})

// ------------------------------------------------------------------ every intent x confirm cards Right / Not right
const seedAll = async (page: Page, userId: string, withIncome = true) => {
  if (withIncome) await seedRows(page, userId, 'income_sources', [SEED.income(8000)])
  await seedRows(page, userId, 'recurring_expenses', [SEED.bill(450)])
  await seedRows(page, userId, 'debts', [SEED.debt(3000)])
  await seedRows(page, userId, 'goals', [SEED.goal(20000)])
}
const CONFIRMS = ['confirmIncome', 'confirmBills', 'confirmDebts', 'confirmGoals']

async function confirmRun(page: Page, intent: Intent | 'mixed', right: boolean) {
  await skipOpener(page)
  await expect.poll(() => heading(page), { timeout: 30_000 }).toBe('Here is what I found')
  const answers: Answers = { ...PERSONAS.EG2.answers, hasDebts: false, hasGoal: false, moreDebts: false, ...Object.fromEntries(CONFIRMS.map((id) => [id, right])) }
  const w = await walk(page, answers, { stopBefore: (h) => h.mod === 'security' })
  const s = (await draftState(page))!
  expect(w.screens[0].ids, 'one card holds all four confirmations').toEqual(expect.arrayContaining(CONFIRMS))
  for (const id of CONFIRMS) expect(s.a[id], id).toBe(right)
  if (right) {
    expect(asked(w), 'confirmed income is not asked').not.toContain('income')
    expect(asked(w), 'confirmed debts: the plain question is not asked').not.toContain('hasDebts')
    // The debt intent presets hasDebts (flow.ts:25), so it still asks "What else do you owe?" on top of the tracked debt.
    const kinds = w.screens.find((x) => x.head === 'debtKinds')
    if (intent === 'debt') expect(kinds?.heading ?? 'What else do you owe?', 'debt intent: only what is not tracked').toBe('What else do you owe?')
    else expect(kinds, 'confirmed debts are not re-entered').toBeUndefined()
    expect(s.known).toMatchObject({ knownBillCount: 1, knownDebtCount: 1, knownGoalCount: 1 })
  } else {
    expect(w.heads[1], 'declined income is asked next').toBe('income')
    expect(s.known.income).toBeUndefined()
    expect(s.known).toMatchObject({ knownBillCount: 0, knownDebtCount: 0, knownDebtMinimum: 0, knownGoalCount: 0 })
    expect(asked(w), 'declined debts are asked about again').toContain(intent === 'debt' ? 'debtKinds' : 'hasDebts')
    if (intent === 'goal') expect(asked(w), 'declined goals: the goal intent asks for its goal').toContain('goalKind')
  }
  note('confirm', `${intent} ${right ? 'Right' : 'Not right'}: ${w.heads.join(' > ')}`)
}

test.describe('STU-7 intents x confirm cards', () => {
  for (const intent of ['save', 'goal', 'debt'] as Intent[]) {
    for (const right of [true, false]) {
      test(`C-${intent}-${right ? 'right' : 'notright'} ${intent}: seeded income, bill, debt and goal; every confirm card "${right ? 'Right' : 'Not right'}"`, async ({ page, user }) => {
        await seedAll(page, user.id)
        await openStudio(page, intent)
        await confirmRun(page, intent, right)
      })
    }
  }
})

test.describe('STU-7 mixed intent x confirm cards (onboarding hand-off)', () => {
  test.use({ onboarding: true })
  for (const right of [true, false]) {
    test(`C-mixed-${right ? 'right' : 'notright'} mixed: onboarding income plus seeded bill, debt and goal; every confirm card "${right ? 'Right' : 'Not right'}"`, async ({ page, user }) => {
      await toStep(page, user.id, 'budget', { accounts: 'later', income: { amount: 8000, day: 25 }, goals: ['budget'] })
      await seedAll(page, user.id, false)
      await expect(page.getByRole('button', { name: 'Build my budget' })).toBeVisible({ timeout: 60_000 })
      await page.getByRole('button', { name: 'Build my budget' }).click()
      await expect(page).toHaveURL(/\/budget-setup/, { timeout: 30_000 })
      await confirmRun(page, 'mixed', right)
    })
  }
})

// ------------------------------------------------------------------ "Not sure" everywhere, Build now at 85%, opener cap
test.describe('STU-7 skips, readiness and the opener cap', () => {
  async function skipRun(page: Page, intent: Intent, answers: Answers, tag: string) {
    await openStudio(page, intent)
    await skipOpener(page)
    // R7b fix: hold the build as L-* does; the instant stub cleared the draft before the walker could see the Building screen.
    ai.build = 'hang'
    const w = await walk(page, answers, { untilBuilding: true, timeout: 90_000 })
    expect(w.end).toBe('building')
    const met = SKIPPABLE.filter((id) => asked(w).includes(id) && answers[id] === 'skip')
    const s = w.last!
    note('not-sure', `${tag}: skipped ${met.length}/14 (${met.join(', ')}); not met here: ${SKIPPABLE.filter((id) => !met.includes(id)).join(', ')}`)
    expect(met.length, 'at least one skippable question was met').toBeGreaterThan(0)
    for (const id of met) {
      expect(s.skipped, `${id} recorded as skipped`).toContain(id)
      expect(s.a, `${id} has no typed answer`).not.toHaveProperty(id)
    }
    await waitReview(page, 90_000)
    await recordPersona(page, tag, 'every skippable question answered "Not sure"', ai)
  }

  test('N1 "Not sure" on every skippable question a debt-intent freelancer who owns with a mortgage and a toddler meets', async ({ page, user }) => {
    void user
    await skipRun(page, 'debt', {
      income: 12000, incomeType: 'freelance', lowMonth: 'skip', taxSetAside: 'not_yet', taxPct: 'skip',
      debtKinds: ['card', 'loan', 'bnpl'], cardPayFull: false, cardBalance: 6000, cardMin: 600, cardApr: 'skip', loanBalance: 30000, loanMin: 1500, loanApr: 'skip',
      bnplMonthly: 400, bnplLeft: 'skip', behind: false, debtStrategy: 'avalanche', debtExtra: 'skip',
      housing: 'own', ownType: 'mortgage', mortgagePayment: 3000, mortgageYears: 'skip', propertyCosts: 'skip',
      household: 'family', dependents: 1, youngestChild: 'under5', childcare: 'skip', partnerRole: 'no_income',
      healthCover: 'partial', healthCost: 'skip', chronicMeds: false, annualKinds: ['travel'], annualTotal: 'skip', bigSoon: ['move'], bigSoonAmount: 'skip', bigSoonMonths: 12,
    }, 'skips-debt-own-toddler')
  })

  test('N2 "Not sure" on the skippable questions the first run cannot reach: school fees, goal saved, business slow month', async ({ page, user }) => {
    void user
    await skipRun(page, 'goal', {
      income: 15000, incomeType: 'business', lowMonth: 'skip', taxSetAside: 'not_needed', goalKind: 'car', goalTarget: 60000, goalSaved: 'skip', goalTiming: 'by_date', goalMonths: 24,
      housing: 'rent', rent: 4000, rentFreq: 'monthly', rentIncludesUtilities: false, household: 'family', dependents: 2, youngestChild: 'school', schoolFees: 'skip',
      partnerRole: 'shares', healthCover: 'partial', healthCost: 'skip', annualKinds: ['school_start'], annualTotal: 'skip', bigSoon: ['baby'], bigSoonAmount: 'skip',
    }, 'skips-goal-business-school')
  })

  test('B1 "Good enough, build now" shows exactly when readiness reaches 85% (after a card in this visit), with the same percent', async ({ page, user }) => {
    void user
    await openStudio(page, 'save')
    await skipOpener(page)
    let answered = 0
    let firstAt: number | null = null
    for (let i = 0; i < 40; i++) {
      const s = await settled(page)
      if (!s) break
      const r = flowReadiness(s)
      const want = r.enough && !!nextQuestion(s) && answered > 0
      await expect.poll(() => buildNowBtn(page).isVisible().catch(() => false), { timeout: 5_000, message: `card ${i}: readiness ${r.percent}%` }).toBe(want)
      if (want) {
        firstAt ??= r.percent
        await expect(buildNowBtn(page)).toHaveText(`Good enough, build now (${r.percent}%)`)
        expect(r.percent).toBeGreaterThanOrEqual(85)
      }
      const w = await walk(page, PERSONAS.EG2.answers, { max: 1 })
      if (w.end === 'review') break
      answered++
    }
    note('readiness', `Build now first shown at ${firstAt ?? 'never'}% after ${answered} cards`)
    expect(firstAt, 'Build now appeared during the run').not.toBeNull()
  })

  test('O1 the opener accepts exactly 1,000 characters and sends them; 1,001 never reaches the box', async ({ page, user }) => {
    void user
    ai.situation = { income: 9000, incomeType: 'salary' }
    await openStudio(page, 'save')
    await expect(openerBox(page)).toBeVisible({ timeout: 30_000 })
    const thousand = `${'I earn 9000 a month on the 25th, rent 3000. '.repeat(30).slice(0, 999)}Z`
    expect(thousand).toHaveLength(1000)
    await openerBox(page).fill(`${thousand}!`)
    const typed = (await openerBox(page).inputValue()).length
    note('opener', `fill() of 1,001 characters left ${typed} in the box`)
    expect(typed, 'maxLength 1000 (OpenerStep)').toBeLessThanOrEqual(1000)
    await openerBox(page).fill(thousand)
    await expect(openerBox(page)).toHaveValue(thousand)
    await expect(page.getByText('0 characters left', { exact: true }).first()).toBeVisible()
    await cta(page).click()
    await expect(understoodHeading(page)).toBeVisible({ timeout: 40_000 })
    const sent = String(callsOf(ai, 'situation').at(-1)?.body.text ?? '')
    expect(sent).toHaveLength(1000)
    expect(sent).toBe(thousand)
    await looksRightContinue(page).click()
    await expect.poll(async () => (await draftState(page))?.a.income ?? null).toBe(9000)
  })
})

// ------------------------------------------------------------------ persona axes left open by rounds 2-4
test.describe('STU-7 persona axes via onboarding: Other + USD / EGP', () => {
  test.use({ onboarding: true })
  for (const cur of ['USD', 'EGP'] as const) {
    test(`P-${cur} Other + ${cur}: the Studio plans in ${cur} from the onboarding income, with no country set`, async ({ page, user }) => {
      const income = cur === 'USD' ? 3000 : 12000
      const rent = cur === 'USD' ? 1200 : 5000
      await toStep(page, user.id, 'budget', { country: 'OTHER', other: cur, accounts: 'later', income: { amount: income, day: 1 }, goals: ['budget'] })
      await page.getByRole('button', { name: 'Build my budget' }).click()
      await expect(page).toHaveURL(/\/budget-setup/, { timeout: 30_000 })
      await skipOpener(page)
      const w = await walk(page, { ...PERSONAS.EG2.answers, rent, savingsOnHand: income })
      expect(w.end).toBe('review')
      expect(w.heads[0], 'the onboarding income is confirmed').toBe('confirmIncome')
      const s = await localState(page)
      expect(s.settings.baseCurrency).toBe(cur)
      note('ONB-02', `profile.country is ${JSON.stringify(s.profile?.country ?? null)}: Other never sets it, so the plan uses the generic benchmark (benchmarks.ts:133-137)`)
      const facts = callsOf(ai, 'build').at(-1)?.body.facts as any
      expect(facts?.baseCurrency).toBe(cur)
      expect(facts?.monthlyIncome).toBe(income)
      const lines = await recordPersona(page, `OTHER-${cur}`, `Other + ${cur}, mixed via onboarding`, ai)
      expect(lineNamed(lines, /^Rent$/, 'bills')?.amount).toBe(rent)
    })
  }
})

test.describe('STU-7 persona axes', () => {
  test('P-types income types and pay frequencies: each type opens its own follow-up card, weekly and every-two-weeks drop the payday', async ({ page, user }) => {
    void user
    await openStudio(page, 'save')
    await skipOpener(page)
    const CASES: [string, string | undefined, string[]][] = [
      ['business', undefined, ['lowMonth', 'taxSetAside']],
      ['seasonal', undefined, ['lowMonth', 'taxSetAside']],
      ['mixed', undefined, ['lowMonth', 'taxSetAside']],
      ['benefits', 'weekly', ['payFrequency']],
      ['allowance', 'biweekly', ['payFrequency']],
    ]
    for (const [type, freq, ids] of CASES) {
      const w = await walk(page, { income: 6000, incomeType: type, lowMonth: 4000, taxSetAside: 'not_needed', payFrequency: freq ?? 'monthly' }, { max: 2 })
      expect(w.screens[0].ids, `${type}: the income card`).toEqual(['income', 'incomeType'])
      expect(w.screens[1].ids, `${type}: its follow-up card`).toEqual(ids)
      const s = await settled(page)
      expect(s && nextQuestion(s)?.id, `${type}: then housing`).toBe('housing')
      await backBtn(page).click()
      await backBtn(page).click()
      await expect.poll(() => heading(page), { message: `${type}: Back twice returns to the income card` }).toBe(Q('income'))
    }
  })

  test('P-own own with a mortgage, asked directly (not by reopening): the mortgage payment and home upkeep are planned; taxi transport', async ({ page, user }) => {
    void user
    await openStudio(page, 'save')
    await skipOpener(page)
    const w = await walk(page, { ...PERSONAS.EG2.answers, housing: 'own', ownType: 'mortgage', mortgagePayment: 4000, mortgageYears: 10, propertyCosts: 300, transportMode: 'taxi' })
    expect(w.end).toBe('review')
    expect(asked(w)).toEqual(expect.arrayContaining(['ownType', 'mortgagePayment']))
    const lines = await recordPersona(page, 'own-mortgage', 'own with mortgage, taxi', ai)
    expect(lineNamed(lines, /^Mortgage$/, 'bills')?.amount).toBe(4000)
    if (asked(w).includes('propertyCosts')) expect(lineNamed(lines, /^Home upkeep$/, 'bills')?.amount).toBe(300)
    expect(lineNamed(lines, /^Rent$/)).toBeUndefined()
  })

  test('P-paid own and paid off: no rent or mortgage line; on foot', async ({ page, user }) => {
    void user
    await openStudio(page, 'save')
    await skipOpener(page)
    const w = await walk(page, { ...PERSONAS.EG2.answers, housing: 'own', ownType: 'paid_off', propertyCosts: 500, transportMode: 'walk' })
    expect(w.end).toBe('review')
    expect(asked(w), 'no mortgage payment for a paid-off home').not.toContain('mortgagePayment')
    const lines = await recordPersona(page, 'own-paid-off', 'own paid off, on foot', ai)
    expect(lineNamed(lines, /^(Rent|Mortgage)$/)).toBeUndefined()
    if (asked(w).includes('propertyCosts')) expect(lineNamed(lines, /^Home upkeep$/, 'bills')?.amount).toBe(500)
  })

  test('P-family living with family and paying towards the household: one "Household contribution" bill, no rent', async ({ page, user }) => {
    void user
    await openStudio(page, 'save')
    await skipOpener(page)
    const w = await walk(page, { ...PERSONAS.EG2.answers, housing: 'family', familyContribution: true, familyContributionAmount: 1500 })
    expect(w.end).toBe('review')
    expect(w.screens.find((x) => x.head === 'housing')?.ids).toEqual(['housing', 'familyContribution', 'familyContributionAmount'])
    const lines = await recordPersona(page, 'with-family', 'lives with family, contributes 1,500', ai)
    expect(lineNamed(lines, /^Household contribution$/, 'bills')?.amount).toBe(1500)
    expect(lineNamed(lines, /^(Rent|Mortgage)$/)).toBeUndefined()
  })

  for (const [share, min] of [[40, 4000], [60, 6000]] as const) {
    test(`P-debt${share} debt payments at ${share}% of income: the debt minimums are planned and the ${share > 50 ? '50% hard' : '36%'} warning is in the plan's risks`, async ({ page, user }) => {
      void user
      await openStudio(page, 'debt')
      await skipOpener(page)
      const w = await walk(page, {
        income: 10000, incomeType: 'salary', incomeStability: 'fixed', jobSecurity: 'secure', payFrequency: 'monthly', payday: 25,
        debtKinds: ['loan'], loanBalance: 120000, loanMin: min, loanApr: 'under15', behind: false, debtExtra: 'skip',
        housing: 'rent', rent: 2000, rentFreq: 'monthly', rentIncludesUtilities: true, household: 'solo', savingsOnHand: 5000,
      })
      expect(w.end).toBe('review')
      expect(asked(w)).toContain('loanMin')
      const lines = await recordPersona(page, `debt-${share}pct`, `loan minimum ${min} on 10,000`, ai)
      expect(lines.filter((l) => l.block === 'debts').map((l) => l.amount)).toContain(min)
      const risks: string[] = (await latestPlan(page)).rationale?.risks ?? []
      note('risks', risks.join(' | '))
      const want = share > 50 ? new RegExp(`Debt payments take ${share}% of income\\. A budget alone cannot fix that`) : new RegExp(`Debt payments take ${share}% of income, above the 36% guide`)
      expect(risks.some((r) => want.test(r)), `risk text ${want}`).toBe(true)
    })
  }

  test('P-zakat zakat, own retirement and investing reach the plan, here only through the opener (STU-10: the question flow never asks them)', async ({ page, user }) => {
    void user
    ai.situation = {
      income: 15000, incomeType: 'salary', incomeStability: 'fixed', jobSecurity: 'secure', payFrequency: 'monthly', payday: 25,
      housing: 'rent', rent: 4000, rentFreq: 'monthly', rentIncludesUtilities: true, household: 'solo', hasDebts: false,
      savingsOnHand: 90000, retirement: 'self', retirementAmount: 500, investing: 'already', investMonthly: 700, zakatMode: 'yes_amount', zakatAmount: 300,
    }
    await openStudio(page, 'save')
    await readOpener(page, 'I earn 15000 a month, rent 4000, live alone, no debts, save 500 for retirement, invest 700 and give 300 zakat')
    await looksRightContinue(page).click()
    const w = await walk(page, { ...PERSONAS.EG2.answers, priorities: ['safety', 'invest'] })
    expect(w.end).toBe('review')
    for (const id of ['retirement', 'investing', 'zakatMode']) expect(asked(w), `${id} came from the opener`).not.toContain(id)
    const lines = await recordPersona(page, 'zakat-retire-invest', 'opener: zakat 300, retirement 500, investing 700', ai)
    expect(lineNamed(lines, /^Zakat$/)?.amount).toBe(300)
    expect(lineNamed(lines, /^Retirement$/)?.amount).toBe(500)
    const invest = lineNamed(lines, /^Investing$/)?.amount ?? 0
    expect(invest, 'investing is capped at the stated 700 (engine.ts:411)').toBeGreaterThan(0)
    expect(invest).toBeLessThanOrEqual(700)
  })

  test('P-history three months of ledger rent below the stored rent asks "Which is right?"; "What my records show" plans the ledger rent', async ({ page, user }) => {
    await seedRows(page, user.id, 'income_sources', [SEED.income(9000)])
    const day = (back: number) => { const d = new Date(); d.setDate(10); d.setMonth(d.getMonth() - back); return d.toISOString().slice(0, 10) }
    const ledger = [1, 2, 3].flatMap((n) => [SEED.expense(4000, 'Rent', day(n)), SEED.expense(1500, 'Groceries', day(n)), SEED.expense(300, 'Transport', day(n))])
    await seedRows(page, user.id, 'expenses', ledger)
    await patchProfile(user.id, { monthly_rent: 6000, updated_at: new Date(Date.now() + 5000).toISOString() })
    await page.reload({ waitUntil: 'domcontentloaded' })
    await localWait(page, (s) => s.profile?.monthlyRent === 6000, 60_000)
    await openStudio(page, 'save')
    await skipOpener(page)
    const w = await walk(page, { ...PERSONAS.EG2.answers, rentCheck: 'records' })
    expect(w.end).toBe('review')
    expect(asked(w), 'records 4,000 vs stored 6,000 (more than 20% apart, known.ts:9,17)').toContain('rentCheck')
    note('history', `cashHeavy asked: ${asked(w).includes('cashHeavy')}`)
    const lines = await recordPersona(page, 'history-rent-check', 'ledger rent 4,000, stored 6,000, chose records', ai)
    expect(lineNamed(lines, /^Rent$/, 'bills')?.amount).toBe(4000)
  })
})
