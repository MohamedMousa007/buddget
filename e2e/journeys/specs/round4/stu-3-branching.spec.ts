/* eslint-disable no-empty-pattern -- Playwright fixture functions take an empty first argument */
// Studio branching: follow-ups unlocking and locking on one card, reopening answers from "What I know" (STU-03 fixed, STU-09),
// company housing utilities (STU-04), confirm cards with seeded records, Build now at readiness, resume after reload,
// leaving mid-build (STU-11 fixed), an opener reading in a later module (STU-02 fixed) and the car payment outside the debt
// intent (STU-08 fixed). Fixed defects are asserted as the corrected behaviour (gate 2026-11-30, runs/G1-stu-a.md, G5-stu11.md).
import type { Page } from '@playwright/test'
import { nextQuestion } from '../../../../src/lib/budget/flow/flow'
import { goto } from '../../lib/fixtures'
import { serverRows } from '../../lib/server'
import { expect, test } from './guard'
import {
  PERSONAS, Q, SEED, aiMode, asked, backBtn, buildingHeading, buildNowBtn, callsOf, cta, draftState, heading, knownBtn, knownBug, knownSheet, lineNamed,
  looksRightContinue, main, note, openStudio, openerBox, readOpener, recordPersona, resetAi, seedRows, serverPlans, setMarket, skipOpener, stuAi, understoodRows,
  walk, waitReview,
} from './stu-helpers'

const ai = aiMode()
test.use({ ai: async ({}, provide) => { await provide(stuAi(ai)) } })
test.describe.configure({ timeout: 360_000 })
test.beforeEach(() => resetAi(ai))

const group = (page: Page, id: string) => main(page).getByRole('radiogroup', { name: Q(id), exact: true })
const pick = (page: Page, id: string, label: string) => group(page, id).getByRole('radio', { name: label, exact: true })
const amount = (page: Page, id: string) => main(page).getByRole('textbox', { name: Q(id), exact: true })
const reopen = async (page: Page, id: string) => {
  await knownBtn(page).click()
  await knownSheet(page).getByRole('button', { name: `Change: ${Q(id)}`, exact: true }).click()
  await expect(knownSheet(page)).toBeHidden()
  await expect.poll(() => heading(page)).toBe(Q(id))
}
const untilLife = (h: { mod: string }) => h.mod === 'life'

test.describe('STU-3 branching', () => {
  test('B1 the housing card reveals and hides its follow-ups as the answer changes; only what is shown is saved', async ({ page, user }) => {
    void user
    await openStudio(page, 'save')
    await skipOpener(page)
    await walk(page, PERSONAS.EG1.answers, { stopBefore: (h) => h.id === 'housing' })
    await expect.poll(() => heading(page)).toBe(Q('housing'))
    await pick(page, 'housing', 'I rent').click()
    await expect(amount(page, 'rent')).toBeVisible()
    await pick(page, 'housing', 'With family').click()
    await expect(amount(page, 'rent')).toHaveCount(0)
    await expect(group(page, 'familyContribution')).toBeVisible()
    await pick(page, 'familyContribution', 'Yes').click()
    await expect(amount(page, 'familyContributionAmount')).toBeVisible()
    await pick(page, 'familyContribution', 'No').click()
    await expect(amount(page, 'familyContributionAmount')).toHaveCount(0)
    await pick(page, 'housing', 'Company housing').click()
    await expect(group(page, 'familyContribution')).toHaveCount(0)
    await expect(group(page, 'rentIncludesUtilities'), 'company housing asks about utilities on the same card').toBeVisible()
    await pick(page, 'housing', 'I own').click()
    await expect(group(page, 'rentIncludesUtilities')).toHaveCount(0)
    await expect(group(page, 'ownType')).toBeVisible()
    await pick(page, 'housing', 'I rent').click()
    await amount(page, 'rent').fill('3000')
    await pick(page, 'rentFreq', 'Monthly').click()
    await pick(page, 'rentIncludesUtilities', 'No').click()
    await cta(page).click()
    await expect.poll(async () => (await draftState(page))?.a.housing ?? null).toBe('rent')
    const a = (await draftState(page))!.a
    expect(a).toMatchObject({ housing: 'rent', rent: 3000, rentFreq: 'monthly', rentIncludesUtilities: false })
    for (const id of ['familyContribution', 'familyContributionAmount', 'ownType']) expect(a, `${id} was shown then hidden`).not.toHaveProperty(id)
  })

  test('B2 STU-03: reopening housing rent -> own (mortgage) prunes rent and asks the mortgage payment, which the plan carries', async ({ page, user }) => {
    await setMarket(page, user.id, PERSONAS.EG1)
    await openStudio(page, 'save')
    await skipOpener(page)
    await walk(page, PERSONAS.EG1.answers, { stopBefore: untilLife })
    await reopen(page, 'housing')
    await expect(pick(page, 'housing', 'I rent'), 'the reopened card shows the earlier answer').toHaveAttribute('aria-checked', 'true')
    await pick(page, 'housing', 'I own').click()
    await pick(page, 'ownType', 'Yes, a mortgage').click()
    await expect(amount(page, 'rent')).toHaveCount(0)
    await cta(page).click()
    await expect.poll(async () => (await draftState(page))?.a.ownType ?? null).toBe('mortgage')
    const a = (await draftState(page))!.a
    for (const id of ['rent', 'rentFreq', 'rentIncludesUtilities']) expect(a, `${id} is pruned`).not.toHaveProperty(id)
    const w = await walk(page, { ...PERSONAS.EG1.answers, mortgagePayment: 4000 })
    expect(w.end).toBe('review')
    expect(asked(w), 'the mortgage follow-up is asked after the reopen (STU-03 fixed)').toContain('mortgagePayment')
    const lines = await recordPersona(page, PERSONAS.EG1, 'STU-03 rent->own')
    expect(lineNamed(lines, /^Mortgage$/)?.amount, 'solo owner: the mortgage payment is a bill').toBe(4000)
    expect(lineNamed(lines, /^Rent$/), 'the pruned rent is not planned').toBeUndefined()
  })

  test('B3 STU-09: Back after a reopen restores the state before the last forward card and silently undoes the reopen', async ({ page, user }) => {
    void user
    await openStudio(page, 'save')
    await skipOpener(page)
    const w = await walk(page, PERSONAS.EG1.answers, { stopBefore: untilLife })
    const lastCard = w.screens.at(-1)!
    await reopen(page, 'housing')
    await pick(page, 'housing', 'With family').click()
    await pick(page, 'familyContribution', 'No').click()
    await cta(page).click()
    await expect.poll(async () => (await draftState(page))?.a.housing ?? null).toBe('family')
    await backBtn(page).click()
    knownBug('STU-09', 'reopen submits do not push the Back trail (StudioPage.tsx:187), so Back restores the snapshot taken before the last forward card and the reopen edit is lost without notice')
    await expect.poll(async () => (await draftState(page))?.a.housing ?? null, { message: 'reopen edit undone' }).toBe('rent')
    await expect.poll(() => heading(page)).toBe(lastCard.heading)
  })

  test('B4 STU-04: company housing asks whether utilities are covered, "No" says they are added as a bill, but no utilities line is planned', async ({ page, user }) => {
    const persona = PERSONAS.AEC
    await setMarket(page, user.id, persona)
    await openStudio(page, 'save')
    await skipOpener(page)
    const w = await walk(page, persona.answers)
    expect(w.end).toBe('review')
    const home = w.screens.find((s) => s.head === 'housing')!
    expect(home.ids).toEqual(['housing', 'rentIncludesUtilities'])
    knownBug('STU-04', 'nodes.ts:38 promises "we add them as a bill" for company housing, but engine.ts:95,112 adds utilities only for rent or own')
    const lines = await recordPersona(page, persona, 'company housing')
    expect(lines.filter((l) => /utilit|electric/i.test(l.name))).toEqual([])
  })

  test('B5 confirm cards "Right": seeded income and debt are confirmed, so income and "Do you owe money anywhere?" are never asked', async ({ page, user }) => {
    await seedRows(page, user.id, 'income_sources', [SEED.income(5000)])
    await seedRows(page, user.id, 'debts', [SEED.debt(2000)])
    await openStudio(page, 'save')
    await skipOpener(page)
    await expect.poll(() => heading(page)).toBe('Here is what I found')
    await expect(main(page).getByRole('radiogroup', { name: /^Your income is about .*5,000 a month\. Right\?$/ })).toBeVisible()
    await expect(main(page).getByRole('radiogroup', { name: 'We found 1 debt or instalment. Is it right?' })).toBeVisible()
    const w = await walk(page, PERSONAS.EG2.answers, { stopBefore: (h) => h.mod === 'security' })
    expect(w.screens[0].ids).toEqual(['confirmIncome', 'confirmDebts'])
    expect(asked(w)).not.toContain('income')
    expect(asked(w)).not.toContain('hasDebts')
    note('std-budget', `moreDebts asked: ${asked(w).includes('moreDebts')}`)
  })

  test('B6 confirm cards "Not right": income and the debt question are asked instead', async ({ page, user }) => {
    await seedRows(page, user.id, 'income_sources', [SEED.income(5000)])
    await seedRows(page, user.id, 'debts', [SEED.debt(2000)])
    await openStudio(page, 'save')
    await skipOpener(page)
    const w = await walk(page, { ...PERSONAS.EG2.answers, confirmIncome: false, confirmDebts: false }, { stopBefore: (h) => h.mod === 'security' })
    expect(w.heads[0]).toBe('confirmIncome')
    expect(w.heads[1], 'declined income is asked next').toBe('income')
    expect(w.heads).toContain('hasDebts')
    expect(asked(w)).not.toContain('moreDebts')
    const s = await draftState(page)
    expect(s?.known.knownDebtCount).toBe(0)
    expect(s?.known.income).toBeUndefined()
  })

  test('B7 "What I know" lists the answers; reopening household solo -> couple reveals the partner fields on the same card', async ({ page, user }) => {
    void user
    await openStudio(page, 'save')
    await skipOpener(page)
    const w = await walk(page, PERSONAS.EG1.answers, { stopBefore: untilLife })
    const lifeHeading = await heading(page)
    await knownBtn(page).click()
    for (const id of ['income', 'housing', 'household']) await expect(knownSheet(page).getByRole('button', { name: `Change: ${Q(id)}`, exact: true })).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(knownSheet(page)).toBeHidden()
    await reopen(page, 'household')
    await pick(page, 'household', 'Two of us').click()
    await pick(page, 'partnerRole', 'Earns, we share costs').click()
    await expect(main(page).getByRole('slider', { name: Q('partnerSharePct'), exact: true })).toHaveValue('50')
    await cta(page).click()
    await expect.poll(async () => (await draftState(page))?.a.partnerRole ?? null).toBe('shares')
    expect((await draftState(page))!.a).toMatchObject({ household: 'couple', partnerSharePct: 50 })
    await expect.poll(() => heading(page), { message: 'back on the card that was next' }).toBe(lifeHeading)
    await knownBtn(page).click()
    await expect(knownSheet(page).getByRole('button', { name: `Change: ${Q('partnerRole')}`, exact: true })).toBeVisible()
    note('walk', `cards before the reopen: ${w.heads.join(' > ')}`)
  })

  test('B8 "Good enough, build now" shows once enough is known and builds with questions left', async ({ page, user }) => {
    const persona = PERSONAS.AE2
    await setMarket(page, user.id, persona)
    await openStudio(page, 'save')
    await skipOpener(page)
    const w = await walk(page, persona.answers, { buildNow: true })
    expect(w.end, 'Build now appeared before the last card').toBe('buildNow')
    expect(w.last && nextQuestion(w.last), 'a question was still pending when it was tapped').toBeTruthy()
    note('readiness', `build now after ${w.screens.length} cards; next was ${w.last ? nextQuestion(w.last)?.id : '-'}`)
    await recordPersona(page, persona, 'build now')
    await serverPlans(user.id, (r) => r.length === 1)
  })

  test('B9 reload resumes the draft at the next card with no opener; there is no Back until a card is answered', async ({ page, user }) => {
    void user
    await openStudio(page, 'save')
    await skipOpener(page)
    await walk(page, PERSONAS.EG1.answers, { stopBefore: (h) => h.id === 'housing' })
    const before = await draftState(page)
    const next = await heading(page)
    expect(before?.opener).toBe('done')
    await page.reload({ waitUntil: 'domcontentloaded' })
    await openStudio(page, 'save')
    await expect.poll(() => heading(page)).toBe(next)
    await expect(openerBox(page)).toHaveCount(0)
    expect((await draftState(page))?.a).toEqual(before?.a)
    knownBug('STU-09', 'the Back trail is component state (StudioPage.tsx:84), so a resumed run has no Back and no Build now until one more card is answered')
    await expect(backBtn(page)).toHaveCount(0)
    await expect(buildNowBtn(page)).toHaveCount(0)
  })

  test('B10 leaving mid-build creates no plan; coming back builds once and reuses the records already made', async ({ page, user }) => {
    ai.build = ['hang', 'unchanged']
    await openStudio(page, 'save')
    await skipOpener(page)
    const w = await walk(page, PERSONAS.EG1.answers, { untilBuilding: true })
    expect(w.end).toBe('building')
    await serverRows('income_sources', user.id, 'select=id&deleted_at=is.null', (r) => r.length === 1)
    await goto(page, '/flow')
    await expect(buildingHeading(page)).toHaveCount(0)
    // R4 / G1 saw the late write land 1.5-7 s after leaving; read only once it would have synced (STU-11 fixed, G5).
    await page.waitForTimeout(10_000)
    expect(await serverPlans(user.id), 'no plan from the abandoned build').toHaveLength(0)
    await openStudio(page, 'save')
    await waitReview(page)
    await serverPlans(user.id, (r) => r.length === 1)
    const income = await serverRows('income_sources', user.id, 'select=id&deleted_at=is.null', () => true)
    expect(income, 'the income record made before the first build is reused').toHaveLength(1)
    expect(callsOf(ai, 'build')).toHaveLength(2)
    await recordPersona(page, PERSONAS.EG1, 'resumed build')
  })

  test('B11 STU-02: an opener reading in a later module still asks income, household and life, and the plan is built on the income', async ({ page, user }) => {
    await setMarket(page, user.id, PERSONAS.EG2)
    ai.situation = { housing: 'rent', rent: 4000, hasDebts: false }
    await openStudio(page, 'save')
    await readOpener(page, 'I work for a company, rent a flat for 4000, no debts')
    // housing, rent, the rent's defaulted frequency (Monthly) and hasDebts (R4 B11).
    await expect(understoodRows(page)).toHaveCount(4)
    await looksRightContinue(page).click()
    const w = await walk(page, PERSONAS.EG2.answers)
    expect(w.end).toBe('review')
    // STU-02 fixed: a description moves no cursor, so the earlier modules are still asked; what it read is not asked again.
    for (const id of ['income', 'incomeType', 'household', 'transportMode']) expect(asked(w), `${id} is asked`).toContain(id)
    for (const id of ['housing', 'hasDebts']) expect(asked(w), `${id} came from the reading`).not.toContain(id)
    expect(w.heads[0], 'first card after the opener: income').toBe('income')
    const lines = await recordPersona(page, PERSONAS.EG2, 'STU-02 opener in a later module')
    expect(lineNamed(lines, /^Rent$/)?.amount).toBe(4000)
    await serverRows('income_sources', user.id, 'select=id&deleted_at=is.null', (r) => r.length === 1)
  })

  test('B12 STU-08: outside the debt intent a financed car listed among the loans is asked about and counted once', async ({ page, user }) => {
    const persona = PERSONAS.SA7
    await setMarket(page, user.id, persona)
    await openStudio(page, 'save')
    await skipOpener(page)
    const w = await walk(page, { ...persona.answers, carOverlap: 'listed' })
    expect(w.end).toBe('review')
    expect(asked(w), 'the car card is in the 4-question standard budget for the save intent').toContain('carPayment')
    expect(asked(w)).toContain('loanMin')
    expect(asked(w), 'carOverlap is asked once the loan is known (STU-08 fixed)').toContain('carOverlap')
    const lines = await recordPersona(page, persona, 'STU-08 car + loan')
    const debtAmounts = lines.filter((l) => l.block === 'debts').map((l) => l.amount)
    expect(debtAmounts, 'the loan is planned').toContain(1200)
    expect(debtAmounts, '"Yes, it is listed": the car payment is inside the loan, not a second debt').not.toContain(1431)
  })
})
