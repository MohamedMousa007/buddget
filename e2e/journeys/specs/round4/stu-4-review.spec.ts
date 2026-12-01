/* eslint-disable no-empty-pattern -- Playwright fixture functions take an empty first argument */
/* eslint-disable @typescript-eslint/no-explicit-any -- test code reads untyped store JSON */
// Studio review (PlanFlow mode "review"): the seven segments, flagged estimated lines and "Looks right", Activate gated by
// flags and over-income, a no-income spend-basis plan that activates (ENG-21 fixed), editing and deleting a line, a double tap
// on Activate, and three engine fixes visible in the saved plan (ENG-01 stated rent kept, ENG-02 tax reserve kept, ENG-03
// family support once). Fixed defects are asserted as the corrected behaviour (gate 2026-11-30, runs/G1-stu-a.md, G3-onb.md H6).
import type { Page } from '@playwright/test'
import { localWait } from '../../lib/fixtures'
import { serverRows } from '../../lib/server'
import { blur } from '../../lib/ui'
import { expect, test } from './guard'
import {
  PERSONAS, activateBtn, aiMode, asked, callsOf, checkAllFlagged, draftLines, latestPlan, lineNamed, main, note, openStudio, recordPersona, resetAi, serverPlans,
  setMarket, skipOpener, stuAi, walk, type Persona,
} from './stu-helpers'

const ai = aiMode()
test.use({ ai: async ({}, provide) => { await provide(stuAi(ai)) } })
test.describe.configure({ timeout: 360_000 })
test.beforeEach(() => resetAi(ai))

const BLOCKS = ['Home & bills', 'Subscriptions', 'Debts', 'Everyday', 'Safety net', 'Goals', 'Grow & give']
const segmentRow = (page: Page, name: string) => main(page).getByRole('button', { name: `Open ${name}`, exact: true })
const headline = (page: Page) => main(page).locator('p').filter({ hasText: /^(\d+ to check before you activate|Ready to activate|Over income by .+ · fix before activating)$/ }).first()

async function buildFor(page: Page, userId: string, persona: Persona, intent: 'save' | 'goal' | 'debt' = 'save') {
  await setMarket(page, userId, persona)
  await openStudio(page, intent)
  await skipOpener(page)
  const w = await walk(page, persona.answers)
  expect(w.end).toBe('review')
  return w
}

test.describe('STU-4 review', () => {
  test('R1 the review lists all seven segments with a headline and flags estimated ones', async ({ page, user }) => {
    const persona = PERSONAS.EG5
    await buildFor(page, user.id, persona)
    for (const b of BLOCKS) await expect(segmentRow(page, b), b).toBeVisible()
    await expect(headline(page)).toBeVisible()
    await expect(main(page).getByRole('button', { name: /^Check \d+ flagged$/ }), 'engine everyday lines without history are estimated').toBeVisible()
    await expect(segmentRow(page, 'Everyday')).toContainText(/\d+ estimated/)
    const lines = await recordPersona(page, persona, 'family, two school-age children')
    expect(lineNamed(lines, /^Rent$/, 'bills')?.amount).toBe(9000)
    expect(lines.some((l) => l.block === 'everyday' && l.confidence === 'estimated')).toBe(true)
  })

  test('R2 "Check N flagged" walks each flagged segment; "Looks right" clears it and Activate makes the plan live', async ({ page, user }) => {
    const persona = PERSONAS.AE5
    await buildFor(page, user.id, persona)
    await main(page).getByRole('button', { name: /^Check \d+ flagged$/ }).click()
    await expect(main(page).getByText('Some amounts here are estimates. Check them, then confirm.', { exact: true })).toBeVisible()
    await checkAllFlagged(page)
    await expect(headline(page)).toHaveText('Ready to activate')
    await expect(activateBtn(page)).toBeEnabled()
    const plan = await latestPlan(page)
    await recordPersona(page, persona, 'family, Abu Dhabi')
    await activateBtn(page).click()
    await localWait(page, (s) => s.activeBudgetPlanId === plan.id)
    await serverPlans(user.id, (r) => r.length === 1 && r[0].id === plan.id && r[0].status === 'ready')
    await serverRows('profiles', user.id, 'select=active_budget_plan_id', (r: any[]) => r[0]?.active_budget_plan_id === plan.id)
  })

  test('R3 a double tap on Activate makes exactly one plan and one activation', async ({ page, user }) => {
    const persona = PERSONAS.SA3
    await buildFor(page, user.id, persona)
    await checkAllFlagged(page)
    await expect(activateBtn(page)).toBeEnabled()
    await recordPersona(page, persona, 'comfortable professional')
    await activateBtn(page).dblclick()
    const st = await localWait(page, (s) => (s.activeBudgetPlanId ? s : null))
    expect(st.budgetPlans).toHaveLength(1)
    expect(st.budgetPlanActivations).toHaveLength(1)
    await serverPlans(user.id, (r) => r.length === 1 && r[0].status === 'ready')
    const acts = await serverRows('budget_plan_activations', user.id, 'select=id&deleted_at=is.null', (r) => r.length >= 1)
    expect(acts).toHaveLength(1)
  })

  test('R4 a plan over income says so and keeps Activate disabled after every flag is cleared', async ({ page, user }) => {
    const persona = PERSONAS.EG6
    await buildFor(page, user.id, persona)
    await checkAllFlagged(page)
    await expect(headline(page)).toHaveText(/^Over income by .+ · fix before activating$/)
    await expect(activateBtn(page)).toBeDisabled()
    const lines = await recordPersona(page, persona, 'rent above income')
    expect(lineNamed(lines, /^Rent$/)?.amount).toBe(13000)
    // R7b wait fix: poll until the draft reaches the server (a bare serverPlans() reads once and raced the sync).
    expect(await serverPlans(user.id, (r) => r.length >= 1, 60_000).catch(() => serverPlans(user.id)), 'nothing activated').toEqual([expect.objectContaining({ status: 'draft' })])
  })

  test('R5 ENG-21: income answered 0 gets a spend-basis plan that is ready to activate, with no income record made up', async ({ page, user }) => {
    const persona = PERSONAS.EG8
    const w = await buildFor(page, user.id, { ...persona, answers: { ...persona.answers, income: 0, housing: 'rent', rent: 5000, rentFreq: 'monthly', rentIncludesUtilities: false } })
    expect(asked(w).filter((id) => ['incomeType', 'incomeStability', 'jobSecurity', 'payFrequency', 'payday'].includes(id)), 'income follow-ups skipped at 0').toEqual([])
    await checkAllFlagged(page)
    const lines = await recordPersona(page, persona, 'no income (income 0)')
    expect(lineNamed(lines, /^Rent$/)?.amount).toBe(5000)
    await expect(headline(page)).toHaveText('Ready to activate')
    await expect(activateBtn(page)).toBeEnabled()
    const plan = await latestPlan(page)
    expect(plan.rationale?.basis ?? null, 'sized on spending').toBe('spend')
    expect(typeof plan.incomeOverride, 'the plan carries its spend basis as income').toBe('number')
    expect(await serverRows('income_sources', user.id, 'select=id&deleted_at=is.null', () => true), 'no income record').toHaveLength(0)
  })

  test('R6 a line can be edited from its segment and deleted, locally and on the server', async ({ page, user }) => {
    const persona = PERSONAS.SA5
    await buildFor(page, user.id, persona)
    await recordPersona(page, persona, 'family, Jeddah')
    await segmentRow(page, 'Everyday').click()
    await main(page).getByRole('button', { name: /^Groceries/ }).first().click()
    const sheet = page.getByRole('dialog', { name: 'Groceries' })
    await sheet.getByRole('textbox', { name: 'Monthly amount' }).fill('1234')
    // Save sits in the sheet's .sheet-cta, hidden while the keyboard is up (globals.css:745, data-keyboard-open): R4 saw only
    // "Delete line" and "Close". Drop focus as a user closing the keyboard would, then Save (enabled once the amount changed).
    await blur(page)
    const save = sheet.getByRole('button', { name: 'Save', exact: true })
    await expect(save).toBeEnabled()
    await save.click()
    await expect(sheet).toBeHidden()
    const edited = await localWait(page, (s) => s.budgetPlans.at(-1)?.categories.find((c: any) => c.name === 'Groceries' && c.amount === 1234))
    await serverRows('budget_categories', user.id, `select=id,amount&id=eq.${edited.id}`, (r: any[]) => Number(r[0]?.amount) === 1234)

    await main(page).getByRole('button', { name: /^Groceries/ }).first().click()
    await page.getByRole('dialog', { name: 'Groceries' }).getByRole('button', { name: 'Delete line' }).click()
    const confirm = page.getByRole('alertdialog', { name: 'Delete Groceries?' })
    await confirm.getByRole('button', { name: 'Delete', exact: true }).click()
    await localWait(page, (s) => !s.budgetPlans.at(-1)?.categories.some((c: any) => c.id === edited.id))
    await serverRows('budget_categories', user.id, `select=id,deleted_at&id=eq.${edited.id}`, (r: any[]) => r.length === 0 || !!r[0].deleted_at)
  })

  test('R7 ENG-01: a refinement that lowers Rent by 25% is not applied; the plan keeps the stated rent', async ({ page, user }) => {
    const persona = PERSONAS.EG2
    ai.build = 'rent-25'
    await buildFor(page, user.id, persona)
    const sent = draftLines(callsOf(ai, 'build')[0].body)
    expect(sent.find((l) => l.name === 'Rent')?.amount, 'the engine draft carries the stated rent').toBe(7500)
    const lines = await recordPersona(page, persona, 'ENG-01 refinement tried to lower rent')
    expect(lineNamed(lines, /^Rent$/)?.amount, 'a stated amount is never moved by the model (ENG-01 fixed)').toBe(7500)
  })

  test('R8 ENG-02: when rent plus the tax reserve exceed a freelancer\'s slow-month income, the repair pass keeps the tax reserve', async ({ page, user }) => {
    const persona = PERSONAS.EG4
    ai.build = 'echo'
    const w = await buildFor(page, user.id, persona)
    // R4 saw repairDraft (studioPreview.ts engineDraft) trim the reserve with grow savings; since ENG-02 it is never trimmed.
    expect(asked(w), 'freelancer card: slow month, tax set-aside and its share').toEqual(expect.arrayContaining(['lowMonth', 'taxSetAside', 'taxPct']))
    const facts = callsOf(ai, 'build')[0].body.facts as any
    expect(facts.taxReservePct, 'taxSetAside not_yet + taxPct 15 reached the facts (toFacts.ts:52)').toBeCloseTo(0.15)
    const engineTax = Math.round(Math.min(6000, 11000) * 0.15) // engine.ts:342 on the 6,000 slow month (incomeBasis)
    const sentTax = draftLines(callsOf(ai, 'build')[0].body).find((l) => l.name === 'Tax reserve')?.amount ?? 0
    note('ENG-02', `engine reserve ${engineTax}, in the draft sent to the model ${sentTax}`)
    const lines = await recordPersona(page, persona, 'ENG-02 freelancer, tax reserve after repair', ai)
    expect(lineNamed(lines, /^Tax reserve$/)?.amount ?? 0, 'the engine reserve survives the repair pass (ENG-02 fixed)').toBe(engineTax)
  })

  test('R9 ENG-03: family support is planned once, as the bill, not again inside everyday Family', async ({ page, user }) => {
    const persona = PERSONAS.EG9
    // supportsOthers is a standard question (stake 0.42): the save intent's 4-question budget spends it on life questions
    // (R4 EG9 never saw it). The goal intent ranks it first among standard questions (flow.ts:53-60), so it is asked.
    const w = await buildFor(page, user.id, persona, 'goal')
    expect(asked(w), 'the family-support card is asked').toEqual(expect.arrayContaining(['supportsOthers', 'supportAmount']))
    expect((callsOf(ai, 'build')[0].body.facts as any).supportsOthers, 'supportsOthers reached the facts').toBe(true)
    const lines = await recordPersona(page, persona, 'ENG-03 supports family (goal intent)', ai)
    expect(lineNamed(lines, /^Family support$/)?.amount).toBe(2000)
    expect(lineNamed(lines, /^Family$/, 'everyday')?.amount ?? 0, 'solo, no dependants: no support benchmark on top of the bill (ENG-03 fixed)').toBe(0)
  })
})

test.describe('STU-4 review with the real model', () => {
  test.use({ realAi: true, ai: async ({}, provide) => { await provide(stuAi(ai)) } })
  test.describe.configure({ retries: 0 })

  test('R10 @real-ai the real build refinement keeps fixed obligations and the plan balances to the review', async ({ page, user }) => {
    ai.build = 'real'
    const persona = PERSONAS.AE2
    await buildFor(page, user.id, persona)
    expect(callsOf(ai, 'build')).toHaveLength(1)
    const lines = await recordPersona(page, persona, 'real refinement')
    const rent = lineNamed(lines, /^Rent$/)?.amount ?? 0
    note('real-ai', `Rent after the real refinement: ${rent} (stated 3,431; ENG-01 allows up to 25% either way)`)
    expect(rent).toBeGreaterThanOrEqual(Math.floor(3431 * 0.75))
    expect(rent).toBeLessThanOrEqual(Math.ceil(3431 * 1.25))
  })
})
