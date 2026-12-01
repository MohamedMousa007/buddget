/* eslint-disable no-empty-pattern -- Playwright fixture functions take an empty first argument */
// Studio intents: which module follows income for save / goal / debt (chooser) and mixed (onboarding hand-off),
// the save, goal and debt presets, and the build refinement failure modes (500, malformed, 30 s hang) falling back to the engine.
// Intent questions are proved by the headings shown; the opener is skipped (a failed read), so no described answer moves
// the cursor (STU-02 is pinned in stu-3).
import { expect, test } from './guard'
import { toStep } from './onb-helpers'
import {
  NODE, PERSONAS, Q, aiMode, asked, callsOf, draft, firstAfterIncome, note, openStudio, openerBox, recordPersona, resetAi, serverPlans, setMarket, skipOpener, stuAi, walk,
} from './stu-helpers'

const ai = aiMode()
test.use({ ai: async ({}, provide) => { await provide(stuAi(ai)) } })
test.describe.configure({ timeout: 360_000 })
test.beforeEach(() => resetAi(ai))

test.describe('STU-1 intents from the chooser', () => {
  test('I1 save: income, then housing first; no goal or debt preset; engine plan when the refinement is unchanged', async ({ page, user }) => {
    const persona = PERSONAS.EG1
    await setMarket(page, user.id, persona)
    await openStudio(page, 'save')
    await skipOpener(page)
    const w = await walk(page, persona.answers)
    expect(w.end).toBe('review')
    expect(w.heads[0], 'first screen is the income card').toBe('income')
    expect(firstAfterIncome(w.heads), 'save walks housing right after income').toBe('housing')
    expect(w.heads, 'no debt preset: "Do you owe money anywhere?" is asked').toContain('hasDebts')
    expect(asked(w), 'debtExtra is debt-intent only').not.toContain('debtExtra')
    expect(w.heads.indexOf('housing')).toBeLessThan(w.heads.indexOf('hasDebts'))
    expect(callsOf(ai, 'build')).toHaveLength(1)
    await recordPersona(page, persona, 'save')
    await serverPlans(user.id, (r) => r.length === 1 && r[0].status === 'draft')
  })

  test('I2 save: "An amount I choose" opens "How much?" on the same card, then "What makes saving hard"; build 500 falls back', async ({ page, user }) => {
    const persona = PERSONAS.SA9
    ai.build = 'fail'
    await setMarket(page, user.id, persona)
    await openStudio(page, 'save')
    await skipOpener(page)
    const w = await walk(page, persona.answers)
    const target = w.screens.find((s) => s.head === 'saveTarget')
    expect(target, 'saveTarget is asked for the save intent').toBeDefined()
    expect(target!.heading).toBe(Q('saveTarget'))
    expect(target!.ids, 'custom amount is revealed on the saveTarget card').toEqual(['saveTarget', 'saveCustom'])
    expect(w.heads).toContain('saveObstacle')
    expect(w.heads.indexOf('saveObstacle')).toBeGreaterThan(w.heads.indexOf('saveTarget'))
    expect(w.end).toBe('review')
    expect(callsOf(ai, 'build')).toHaveLength(1)
    await recordPersona(page, persona, 'save, build 500')
  })

  test('I3 goal: the goal module follows income, the goal preset skips "Is there something big…"; malformed refinement falls back', async ({ page, user }) => {
    const persona = PERSONAS.SA10
    ai.build = 'malformed'
    await setMarket(page, user.id, persona)
    await openStudio(page, 'goal')
    await skipOpener(page)
    const w = await walk(page, persona.answers)
    expect(firstAfterIncome(w.heads), 'goal intent: the goal card comes right after income').toBe('goalKind')
    expect(w.heads).not.toContain('hasGoal')
    expect(w.heads).not.toContain('saveTarget')
    const goal = w.screens.find((s) => s.head === 'goalKind')!
    expect(goal.ids, 'goalKind, its target and saved amount share one card').toEqual(expect.arrayContaining(['goalKind', 'goalTarget']))
    expect(w.heads.indexOf('goalKind')).toBeLessThan(w.heads.indexOf('housing'))
    expect(w.end).toBe('review')
    expect(await draft(page), 'a finished build clears the Studio draft').toBeNull()
    await recordPersona(page, persona, 'goal, build malformed')
  })

  test('I4 debt: debt kinds come right after income (hasDebts preset), debtExtra is asked; a 30 s refinement hang falls back', async ({ page, user }) => {
    const persona = PERSONAS.AE7
    ai.build = 'hang'
    await setMarket(page, user.id, persona)
    await openStudio(page, 'debt')
    await skipOpener(page)
    const w = await walk(page, persona.answers, { timeout: 90_000 })
    expect(firstAfterIncome(w.heads), 'debt intent: debt kinds right after income').toBe('debtKinds')
    expect(w.heads, 'the debt preset answers hasDebts').not.toContain('hasDebts')
    expect(asked(w), 'debtExtra rides on the payoff card').toContain('debtExtra')
    expect(w.heads.indexOf('debtKinds')).toBeLessThan(w.heads.indexOf('housing'))
    // Debt intent walks debts before life, so a car card (when the 4-question standard budget allows it) asks carOverlap (STU-08 guard).
    note('std-budget', `transportMode asked: ${asked(w).includes('transportMode')}, carOverlap asked: ${asked(w).includes('carOverlap')}`)
    expect(w.end).toBe('review')
    expect(callsOf(ai, 'build')).toHaveLength(1)
    const lines = await recordPersona(page, persona, 'debt, build hang')
    expect(lines.length).toBeGreaterThan(0)
    const debtFields = asked(w).filter((id) => NODE.get(id)?.mod === 'debts')
    const missed = Object.keys(persona.answers).filter((id) => NODE.get(id)?.mod === 'debts' && !debtFields.includes(id))
    note('stake-floor', `debt fields asked: ${debtFields.join(', ')}; persona debt answers never asked (STU-01 candidates): ${missed.join(', ') || 'none'}`)
  })

  test('I5 another intent drops the unfinished draft of the first (studioDraft.ts:17)', async ({ page, user }) => {
    void user
    await openStudio(page, 'save')
    await skipOpener(page)
    await walk(page, PERSONAS.EG2.answers, { max: 1 })
    expect((await draft(page))?.intent).toBe('save')
    await page.getByRole('button', { name: 'Close', exact: true }).first().click()
    await page.getByRole('button', { name: /^Plan a big goal/ }).click()
    await expect(openerBox(page), 'a goal run starts over at the opener').toBeVisible({ timeout: 30_000 })
    note('behaviour', 'the save run is not resumed under the goal intent; its draft stays on the device until a run with no draft commits')
  })
})

test.describe('STU-1 mixed intent (onboarding hand-off)', () => {
  test.use({ onboarding: true })

  test('I6 mixed: the income confirm card first, housing after income, no save or debt-only questions', async ({ page, user }) => {
    await toStep(page, user.id, 'budget', { accounts: 'later', income: { amount: 5000, day: 25 }, goals: ['budget'] })
    await page.getByRole('button', { name: 'Build my budget' }).click()
    await expect(page).toHaveURL(/\/budget-setup/, { timeout: 30_000 })
    await skipOpener(page)
    const w = await walk(page, PERSONAS.EG2.answers)
    expect(w.heads[0], 'tracked income is confirmed, not asked').toBe('confirmIncome')
    expect(w.heads).not.toContain('income')
    expect(firstAfterIncome(w.heads)).toBe('housing')
    for (const id of ['saveTarget', 'saveObstacle', 'saveCustom', 'debtExtra']) expect(asked(w), `${id} is intent-only`).not.toContain(id)
    expect(w.end).toBe('review')
    await recordPersona(page, PERSONAS.EG2, 'mixed via onboarding (income 5,000 from onboarding, persona answers otherwise)')
  })
})
