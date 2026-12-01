/* eslint-disable no-empty-pattern -- Playwright fixture functions take an empty first argument */
/* eslint-disable @typescript-eslint/no-explicit-any -- test code reads untyped store and PostgREST JSON */
// Round 5: the three Studio defects that need records the app already holds (discovery studio-graph section 5).
// Seeds are service-role inserts for the fixture's own user, minimal columns, as round3/seed.ts and stu-helpers SEED do;
// remembered answers are written where recordBuild keeps them (profile.financialProfile.budgetProfile, learnHooks.ts:39-43).
// Every defect is pinned as today's behaviour with a known-bug annotation; when one is fixed its assertion turns red.
import { NODE_BY_ID } from '../../../../src/lib/budget/flow/nodes'
import { expect, test } from './guard'
import {
  PERSONAS, Q, SEED, aiMode, asked, draftState, heading, knownBtn, knownBug, knownSheet, lineNamed, main, openStudio, recordPersona, rememberAnswers, resetAi, seedRows,
  skipOpener, stuAi, walk, waitReview,
} from './stu-helpers'

const ai = aiMode()
test.use({ ai: async ({}, provide) => { await provide(stuAi(ai)) } })
test.describe.configure({ timeout: 360_000 })
test.beforeEach(() => resetAi(ai))

test.describe('STU-6 seeded records', () => {
  test('S5 STU-05: "Not right" on the bills card asks nothing more and the bill stays in the plan (known bug)', async ({ page, user }) => {
    await seedRows(page, user.id, 'income_sources', [SEED.income(9000)])
    await seedRows(page, user.id, 'recurring_expenses', [SEED.bill(450)])
    await openStudio(page, 'save')
    await skipOpener(page)
    await expect.poll(() => heading(page)).toBe('Here is what I found')
    await expect(main(page).getByRole('radiogroup', { name: 'We found 1 regular bill or subscription. Is it right?' })).toBeVisible()
    const w = await walk(page, { ...PERSONAS.EG2.answers, confirmIncome: true, confirmBills: false })
    expect(w.end).toBe('review')
    expect(w.screens[0].ids).toEqual(expect.arrayContaining(['confirmIncome', 'confirmBills']))
    expect(asked(w), 'a declined income is not involved here').not.toContain('income')
    knownBug('STU-05', 'confirmBills=false only sets known.knownBillCount = 0 (flow.ts:91); no question follows and planRecords keeps f.bills (studioPreview.ts:22-28), so the "wrong" bill is still a plan line (engine.ts:127)')
    const lines = await recordPersona(page, 'S5-bills-declined', 'STU-05', ai)
    expect(lineNamed(lines, /^QA gym bill$/, 'bills')?.amount, 'today: the declined bill is planned').toBe(450)
  })

  test('S6 STU-06: declining a tracked card debt keeps knownHighApr, so "Goal first, or safety first?" fires with savings in hand and investing is gated off (known bug)', async ({ page, user }) => {
    await seedRows(page, user.id, 'income_sources', [SEED.income(10000)])
    await seedRows(page, user.id, 'debts', [SEED.card(8000)])
    await openStudio(page, 'goal')
    await skipOpener(page)
    await expect(main(page).getByRole('radiogroup', { name: 'We found 1 debt or instalment. Is it right?' })).toBeVisible({ timeout: 30_000 })
    // Ample savings: monthsHeld is far above 1, so only a high-interest debt can make goalVsSafety fire or gate investing.
    const answers = { ...PERSONAS.SA10.answers, confirmIncome: true, confirmDebts: false, hasDebts: false, savingsOnHand: 200000, goalSaved: 0 }
    const w = await walk(page, answers, { stopBefore: (h) => h.id === 'goalVsSafety' || ((h.mod === 'annual' || h.mod === 'priorities') && !h.needs) })
    // R7b fix: follow-up checks such as housingChange (priorities, needs income+housing) fire right after housing; only the main
    // annual/priorities questions end the walk, so the debts module (hasDebts) is reached.
    const s = w.last ?? (await draftState(page))
    expect(s?.a.confirmDebts).toBe(false)
    expect(s?.known.knownDebtCount, 'the decline zeroed the count').toBe(0)
    expect(asked(w), 'declined debts: the plain question is asked').toContain('hasDebts')
    knownBug('STU-06', 'confirmDebts=false zeroes count, minimum and balance but not known.knownHighApr (flow.ts:85-89), so highAprDebt stays true (derive.ts:71): investing is never offered and goalVsSafety fires')
    expect(s?.known.knownHighApr, 'today: the card\'s high-interest flag survives the decline').toBe(true)
    expect(NODE_BY_ID.get('investing')!.when!(s!), 'today: investing is gated off by the declined card').toBe(false)
    expect(w.end, `today: the walk stops at the goal-vs-safety check; cards: ${w.heads.join(' > ')}`).toBe('stopped')
    expect(await heading(page), 'today: "Goal first, or safety first?" although savings cover many months').toBe(Q('goalVsSafety'))
  })

  test('S7 STU-07: remembered couple answers survive a switch to "Just me", and the old 50% partner share halves the rent (known bug)', async ({ page, user }) => {
    await rememberAnswers(page, user.id, { household: 'couple', partnerRole: 'shares', partnerSharePct: 50 })
    await openStudio(page, 'save')
    await skipOpener(page)
    const answers = { ...PERSONAS.EG2.answers, rent: 6000 }
    const w = await walk(page, answers, { stopBefore: (h) => h.mod === 'life' })
    expect(asked(w), 'a remembered household is not asked again').not.toContain('household')
    await knownBtn(page).click()
    await expect(knownSheet(page).getByRole('button', { name: `Change: ${Q('partnerRole')}`, exact: true }), 'the remembered partner answer is listed').toBeVisible()
    await knownSheet(page).getByRole('button', { name: `Change: ${Q('household')}`, exact: true }).click()
    await expect(knownSheet(page)).toBeHidden()
    await expect.poll(() => heading(page)).toBe(Q('household'))
    await main(page).getByRole('radiogroup', { name: Q('household'), exact: true }).getByRole('radio', { name: 'Just me', exact: true }).click()
    await expect(main(page).getByRole('radiogroup', { name: Q('partnerRole'), exact: true }), 'solo hides the partner question').toHaveCount(0)
    await main(page).getByRole('button', { name: 'Continue', exact: true }).click()
    await expect.poll(async () => (await draftState(page))?.a.household ?? null).toBe('solo')
    const s = await draftState(page)
    knownBug('STU-07', 'pruneInapplicable filters answers only (flow.ts:216-224); known.partnerRole stays "shares" (derive.ts:31) and studioFacts lays the whole budgetProfile under the answers (studioPreview.ts:14), so the old share still applies')
    expect(s?.known.partnerRole, 'today: the remembered partner role survives').toBe('shares')
    const rest = await walk(page, answers)
    expect(rest.end).toBe('review')
    await waitReview(page)
    const lines = await recordPersona(page, 'S7-solo-after-couple', 'STU-07', ai)
    expect(lineNamed(lines, /^Rent$/, 'bills')?.amount, 'today: a solo renter is planned half the 6,000 rent').toBe(3000)
  })
})
