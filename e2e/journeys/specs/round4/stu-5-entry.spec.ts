/* eslint-disable no-empty-pattern -- Playwright fixture functions take an empty first argument */
/* eslint-disable @typescript-eslint/no-explicit-any -- test code reads untyped store JSON */
// Other ways into a budget: the chooser's Template / Blank / Copy, continuing a draft, cancelling an empty one, and the
// Buddgy chat hand-off. Templates: only "Use my data" (mine) and "Start empty" are reachable; Essentials, Debt crusher and
// Saver live in ManualBuilder, which renders only with NEXT_PUBLIC_LEGACY_BUDGET_BUILDER=1 (BudgetPlanPage.tsx:112).
// The chat calls /api/buddgy/turn (SSE), which the guard does not stub, so every chat test fulfils it here and never
// lets it reach the model.
import type { BrowserContext, Page } from '@playwright/test'
import { goto, localWait } from '../../lib/fixtures'
import { dialog } from '../../lib/ui'
import { expect, test } from './guard'
import {
  Q, SEED, aiMode, draft, heading, main, note, openerBox, resetAi, seedRows, serverPlans, skipOpener, stuAi, waitReview,
} from './stu-helpers'

const ai = aiMode()
test.use({ ai: async ({}, provide) => { await provide(stuAi(ai)) } })
test.describe.configure({ timeout: 300_000 })
test.beforeEach(() => resetAi(ai))

const chooserBtn = (page: Page, name: 'Blank' | 'Template' | 'Copy a plan') => main(page).getByRole('button', { name, exact: true })
const closeBuilder = (page: Page) => main(page).getByRole('button', { name: 'Close builder', exact: true })
const finishBtn = (page: Page) => main(page).getByRole('button', { name: 'Finish and review', exact: true })
const plansLocal = (page: Page) => localWait(page, (s) => s.budgetPlans as any[], 15_000).catch(() => [] as any[])

async function addEverydayLine(page: Page, name: string, amount: number) {
  await main(page).getByRole('button', { name: 'Open Everyday', exact: true }).click()
  await main(page).getByRole('button', { name: 'Add to everyday', exact: true }).click()
  const sheet = dialog(page, 'Add to Everyday')
  await sheet.getByRole('textbox', { name: 'Name', exact: true }).fill(name)
  await sheet.getByRole('textbox', { name: 'Monthly amount', exact: true }).fill(String(amount))
  await sheet.getByRole('button', { name: 'Add line', exact: true }).click()
  await localWait(page, (s) => s.budgetPlans.some((p: any) => p.categories.some((c: any) => c.name === name && c.amount === amount)))
}

/** Opens the chooser when a plan already exists: the Budget page's plans strip carries "New plan". */
async function newPlan(page: Page) {
  await goto(page, '/budget-setup')
  await main(page).getByRole('button', { name: /^New plan/ }).first().click()
  await expect(main(page).getByRole('heading', { name: 'Build your budget' })).toBeVisible()
}

test.describe('STU-5 builder entry points', () => {
  // ENG-21 fixed (329298a): with no income "Use my data" no longer stops at "Add your income under Flow first"; the template is
  // sized on expected spending and the builder opens (G2 saw it open with seven empty segments for a bare account).
  test('E1 Template with no income: "Use my data" opens the builder, with no "add your income first" alert', async ({ page, user }) => {
    void user
    await goto(page, '/budget-setup')
    await chooserBtn(page, 'Template').click()
    await expect(main(page).getByRole('heading', { name: 'Build your plan' })).toBeVisible()
    await main(page).getByRole('button', { name: 'Use my data', exact: true }).click()
    await expect(finishBtn(page), 'the builder is open').toBeVisible()
    await expect(page.getByRole('alertdialog')).toHaveCount(0)
    await expect(page.getByText('Add your income under Flow first', { exact: false })).toHaveCount(0)
    note('template', `no income, mine: ${await main(page).getByText('Empty · tap to add').count()} empty segments`)
  })

  test('E1b Template with no income: "Start empty" opens the seven empty segments', async ({ page, user }) => {
    void user
    await goto(page, '/budget-setup')
    await chooserBtn(page, 'Template').click()
    await main(page).getByRole('button', { name: 'Start empty', exact: true }).click()
    await expect(main(page).getByText('Empty · tap to add')).toHaveCount(7)
    await expect(finishBtn(page)).toBeDisabled()
  })

  test('E2 Template "Use my data" with tracked income fills the plan from the engine, then Finish goes to review', async ({ page, user }) => {
    await seedRows(page, user.id, 'income_sources', [SEED.income(9000)])
    await goto(page, '/budget-setup')
    await chooserBtn(page, 'Template').click()
    await main(page).getByRole('button', { name: 'Use my data', exact: true }).click()
    await expect(finishBtn(page)).toBeEnabled()
    const plans = await localWait(page, (s) => (s.budgetPlans.length === 1 && s.budgetPlans[0].categories.length > 0 ? s.budgetPlans : null))
    note('template', `mine: ${plans[0].categories.map((c: any) => `${c.block}/${c.name}=${c.amount}`).join(', ')}`)
    console.log('QA_STUDIO_PERSONA ' + JSON.stringify({ persona: 'template-mine', tag: 'income 9,000 tracked, nothing else', lines: plans[0].categories.map((c: any) => ({ block: c.block, name: c.name, amount: c.amount })) }))
    await finishBtn(page).click()
    await waitReview(page)
    await serverPlans(user.id, (r) => r.length === 1 && r[0].status === 'draft')
  })

  test('E3 the Template start offers only "Use my data" and "Start empty"; Essentials, Debt crusher and Saver are not reachable', async ({ page, user }) => {
    void user
    await goto(page, '/budget-setup')
    await chooserBtn(page, 'Template').click()
    await expect(main(page).getByRole('button', { name: 'Use my data', exact: true })).toBeVisible()
    for (const name of ['From my numbers', 'Essentials first', 'Debt crusher', 'Saver']) await expect(main(page).getByText(name, { exact: true }), name).toHaveCount(0)
    note('finding', 'BUILD_TEMPLATES essentials / debt / saver render only in ManualBuilder behind NEXT_PUBLIC_LEGACY_BUDGET_BUILDER=1; the shipped Template button starts PlanFlow build mode (mine or empty)')
  })

  test('E4 Blank opens the manual builder; a line enables Finish; a skipped segment is not flagged in review', async ({ page, user }) => {
    await goto(page, '/budget-setup')
    await chooserBtn(page, 'Blank').click()
    await expect(main(page).getByText('Empty · tap to add')).toHaveCount(7)
    await expect(finishBtn(page)).toBeDisabled()
    await addEverydayLine(page, 'QA groceries', 2500)
    await main(page).getByRole('button', { name: 'Budget', exact: true }).click()
    await main(page).getByRole('button', { name: 'Open Goals', exact: true }).click()
    await main(page).getByRole('button', { name: 'Skip this segment', exact: true }).click()
    await main(page).getByRole('button', { name: 'Budget', exact: true }).click()
    await expect(main(page).getByRole('button', { name: 'Open Goals', exact: true })).toContainText('Skipped')
    await expect(main(page).getByText('Empty · tap to add')).toHaveCount(5)
    await expect(finishBtn(page)).toBeEnabled()
    await finishBtn(page).click()
    await waitReview(page)
    // Review of a hand-built plan flags empty segments (flagEmpty) except the skipped one: 7 - Everyday - Goals.
    await expect(main(page).getByRole('button', { name: 'Check 5 flagged', exact: true })).toBeVisible()
    await serverPlans(user.id, (r) => r.length === 1)
  })

  test('E5 closing an empty Blank draft deletes it, locally and on the server', async ({ page, user }) => {
    await goto(page, '/budget-setup')
    await chooserBtn(page, 'Blank').click()
    await expect(main(page).getByText('Empty · tap to add')).toHaveCount(7)
    await localWait(page, (s) => s.budgetPlans.length === 1)
    await closeBuilder(page).click()
    await expect(main(page).getByRole('heading', { name: 'Build your budget' })).toBeVisible()
    await localWait(page, (s) => s.budgetPlans.length === 0)
    await serverPlans(user.id, (r) => r.length === 0)
  })

  test('E6 a draft left with a line is offered as "Continue New budget" and reopens in the builder', async ({ page, user }) => {
    void user
    await goto(page, '/budget-setup')
    await chooserBtn(page, 'Blank').click()
    await addEverydayLine(page, 'QA rent share', 1800)
    await main(page).getByRole('button', { name: 'Budget', exact: true }).click()
    await closeBuilder(page).click()
    await localWait(page, (s) => s.budgetPlans.length === 1 && s.budgetPlans[0].status === 'draft')
    await newPlan(page)
    await main(page).getByRole('button', { name: /^Continue New budget/ }).click()
    await expect(main(page).getByRole('heading', { name: 'New budget' })).toBeVisible()
    await main(page).getByRole('button', { name: 'Open Everyday', exact: true }).click()
    await expect(main(page).getByRole('button', { name: /^QA rent share/ })).toBeVisible()
    expect(await plansLocal(page), 'continuing makes no new plan').toHaveLength(1)
  })

  test('E7 "Copy a plan" duplicates a plan with its lines and opens the copy in the builder', async ({ page, user }) => {
    await goto(page, '/budget-setup')
    await chooserBtn(page, 'Blank').click()
    await addEverydayLine(page, 'QA copy me', 999)
    await main(page).getByRole('button', { name: 'Budget', exact: true }).click()
    await closeBuilder(page).click()
    await localWait(page, (s) => s.budgetPlans.length === 1)
    await newPlan(page)
    await chooserBtn(page, 'Copy a plan').click()
    await expect(main(page).getByRole('heading', { name: 'Copy which plan?' })).toBeVisible()
    await main(page).getByRole('button', { name: /^New budget/ }).first().click()
    const plans = await localWait(page, (s) => (s.budgetPlans.length === 2 ? s.budgetPlans : null))
    for (const p of plans) expect(p.categories.some((c: any) => c.name === 'QA copy me' && c.amount === 999), `plan ${p.name}`).toBe(true)
    await expect(main(page).getByRole('heading', { name: 'New budget copy' })).toBeVisible()
    await serverPlans(user.id, (r) => r.length === 2)
  })
})

// ---- Buddgy chat hand-off. Frames per src/lib/buddgy/protocol.ts TurnEvent; start_budget_setup is a write tool that makes a
// "plan" proposal (pattern.ts:27), rendered as PlanStartBody ("Build it here with me" / "Open the budget builder").
async function stubTurn(context: BrowserContext) {
  let hops = 0
  await context.route('**/api/buddgy/turn', async (route) => {
    const req = route.request()
    const cors = { 'access-control-allow-origin': req.headers()['origin'] ?? '*', 'access-control-allow-credentials': 'true', 'access-control-allow-headers': '*', 'access-control-allow-methods': 'POST,OPTIONS' }
    if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors })
    hops++
    const body = (req.postDataJSON() ?? {}) as { hop?: boolean }
    const frames = [
      { t: 'meta', chatId: null, newChat: true, rolled: false, soft: false, tier: 'free' },
      ...(body.hop ? [{ t: 'text', d: 'Here is how we can build it.' }] : [{ t: 'calls', parts: [], calls: [{ name: 'start_budget_setup', args: {} }] }]),
      { t: 'done', units: 0, finish: 'STOP', truncated: false },
    ]
    return route.fulfill({ status: 200, headers: { ...cors, 'content-type': 'text/event-stream' }, body: frames.map((f) => `data: ${JSON.stringify(f)}\n\n`).join('') })
  })
  return () => hops
}

async function askForBudget(page: Page) {
  await goto(page, '/flow')
  await page.getByRole('button', { name: 'Ask Buddgy' }).click()
  const chat = dialog(page, 'Buddgy')
  await chat.getByRole('textbox', { name: 'Ask or tell Buddgy…' }).fill('build me a budget')
  await chat.getByRole('button', { name: 'Send' }).click()
  await expect(chat.getByRole('button', { name: /^Build it here with me/ })).toBeVisible({ timeout: 30_000 })
  return chat
}

test.describe('STU-5 Buddgy chat hand-off', () => {
  test('E8 "Open the budget builder" from the chat opens the Studio with the mixed intent', async ({ page, context, user }) => {
    void user
    const hops = await stubTurn(context)
    const chat = await askForBudget(page)
    await chat.getByRole('button', { name: /^Open the budget builder/ }).click()
    await expect(page).toHaveURL(/\/budget-setup/, { timeout: 30_000 })
    await skipOpener(page)
    await expect.poll(async () => (await draft(page))?.state.intent ?? null).toBe('mixed')
    expect((await draft(page))?.intent, 'the chat starts the Studio with no chooser intent').toBeNull()
    await expect.poll(() => heading(page)).toBe(Q('income'))
    expect(hops()).toBeGreaterThanOrEqual(1)
  })

  test('E9 "Build it here with me" asks the builder\'s first question inside the chat, with no opener', async ({ page, context, user }) => {
    void user
    await stubTurn(context)
    const chat = await askForBudget(page)
    await chat.getByRole('button', { name: /^Build it here with me/ }).click()
    await expect(chat.getByRole('textbox', { name: Q('income'), exact: true })).toBeVisible({ timeout: 20_000 })
    await expect(openerBox(page)).toHaveCount(0)
    await chat.getByRole('textbox', { name: Q('income'), exact: true }).fill('6000')
    await chat.getByRole('group', { name: Q('incomeType'), exact: true }).getByRole('button', { name: 'Salary', exact: true }).click()
    await expect(chat.getByText(/^Building your plan · question \d+ of about \d+$/).first()).toBeVisible()
    note('chat', 'the in-chat run to "Review and save in the builder" (handoverState -> StudioPage buildNow) is not driven here; stu README lists it as not reached')
  })
})
