/* eslint-disable no-empty-pattern -- Playwright fixture functions take an empty first argument */
// Studio opener ("Tell me about yourself"): the 12-1000 character gate, what is sent, every reading outcome (full, empty,
// partial, not-applicable), failures (500 + retry, 429, 20 s hang), offline skip, and one real-model read (@real-ai).
// Readings are canned per the situation contract (discovery/studio-graph.md section 7): question ids from ANSWERABLE plus
// commitments / utilities / holdings, values already validated the way parseSituation would.
import { expect, test } from './guard'
import {
  Q, aiMode, callsOf, cta, draftState, looksRightContinue, note, knownBug, openStudio, openerBox, readOpener, resetAi, skipOpenerBtn, stuAi,
  understoodHeading, understoodRows, heading, main, walk, asked, lineNamed, planLines,
} from './stu-helpers'

const ai = aiMode()
test.use({ ai: async ({}, provide) => { await provide(stuAi(ai)) } })
test.describe.configure({ timeout: 240_000 })
test.beforeEach(() => resetAi(ai))

const problem = (page: import('@playwright/test').Page) => main(page).getByRole('alert')
const sentText = () => String(callsOf(ai, 'situation').at(-1)?.body.text ?? '')

test.describe('STU-2 opener', () => {
  test('O1 length gate: 0 and 11 characters keep Continue disabled, 12 enables it; 1000 is the cap and 1001 is never sent', async ({ page, user }) => {
    void user
    ai.situation = 'empty'
    await openStudio(page, 'save')
    await expect(openerBox(page)).toBeVisible({ timeout: 30_000 })
    await expect(cta(page)).toBeDisabled()
    await openerBox(page).fill('12345678901')
    await expect(cta(page)).toBeDisabled()
    await openerBox(page).fill('123456789012')
    await expect(cta(page)).toBeEnabled()
    await openerBox(page).fill('            x           ')
    await expect(cta(page), 'the gate counts trimmed text').toBeDisabled()
    expect(callsOf(ai, 'situation'), 'nothing is read before Continue').toHaveLength(0)

    const long = ('I earn 9000 a month and rent a flat for 3000. ').repeat(30)
    await openerBox(page).fill(long.slice(0, 1001))
    note('needs-runtime', `fill() of 1001 characters left ${(await openerBox(page).inputValue()).length} in the textarea (maxLength 1000)`)
    await openerBox(page).fill(long.slice(0, 1000))
    await openerBox(page).press('End')
    await page.keyboard.type('Z')
    expect((await openerBox(page).inputValue()).length, 'typing past the cap is refused').toBe(1000)
    await expect(page.getByText('0 characters left', { exact: true }).first()).toBeVisible()
    await cta(page).click()
    await expect(problem(page)).toContainText('I could not pick anything out of that.')
    expect(sentText().length, 'what is sent never exceeds SITUATION_MAX_TEXT').toBeLessThanOrEqual(1000)
  })

  test('O2 Arabic, emoji and line breaks are sent as typed (trimmed); the "I picked up" list shows every extracted fact', async ({ page, user }) => {
    void user
    ai.situation = { income: 12000, incomeType: 'salary', commitments: ['Gym|500'], utilities: 800, holdings: ['gold|50000'] }
    const text = '  أنا أكسب 12000 جنيه في الشهر 💰\nراتب ثابت\nGym 500, utilities 800 ✨ and gold worth 50000  '
    await openStudio(page, 'save')
    await readOpener(page, text)
    expect(sentText()).toBe(text.trim())
    expect(String(callsOf(ai, 'situation')[0].body.currency), 'the base currency goes with the text').toMatch(/^[A-Z]{3}$/)
    await expect(understoodHeading(page)).toHaveText('I picked up 5 things')
    await expect(understoodRows(page)).toHaveCount(5)
    await expect(page.getByRole('button', { name: new RegExp(`^Change: ${Q('income').replace('?', '\\?')}, .*12,000$`) })).toBeVisible()
    await expect(page.getByRole('button', { name: `Change: ${Q('incomeType')}, Salary` })).toBeVisible()
    await expect(page.getByRole('button', { name: /^Change: Gym, .*500$/ })).toBeVisible()
    await expect(page.getByRole('button', { name: /^Change: Electricity, water and gas, .*800$/ })).toBeVisible()
    await expect(page.getByRole('button', { name: /^Change: Gold, .*50,000$/ })).toBeVisible()
    await expect(page.getByText('Noted, not counted as cash savings. Add it in Wealth to track its value.')).toBeVisible()
    await looksRightContinue(page).click()
    await expect.poll(async () => (await draftState(page))?.a.income ?? null).toBe(12000)
  })

  test('O3 an empty reading says so and offers "Continue without it", which starts at the income question', async ({ page, user }) => {
    void user
    ai.situation = 'empty'
    await openStudio(page, 'save')
    await openerBox(page).fill('nothing useful in here at all')
    await cta(page).click()
    await expect(problem(page)).toHaveText('I could not pick anything out of that. Add amounts like your pay or rent, or carry on with the questions.')
    await expect(openerBox(page), 'the text stays').toHaveValue('nothing useful in here at all')
    await skipOpenerBtn(page).click()
    await expect.poll(() => heading(page)).toBe(Q('income'))
    expect((await draftState(page))?.opener).toBe('done')
  })

  test('O4 a partial reading lands only what it found; the rest of its module is still asked', async ({ page, user }) => {
    void user
    ai.situation = { income: 8000, incomeType: 'salary' }
    await openStudio(page, 'save')
    await readOpener(page, 'I make 8000 a month from my salary')
    await expect(understoodHeading(page)).toHaveText('I picked up 2 things')
    await looksRightContinue(page).click()
    await expect.poll(() => heading(page), { message: 'next card is the salary follow-up, not income again' }).toBe(Q('incomeStability'))
    const s = await draftState(page)
    expect(s?.a).toMatchObject({ income: 8000, incomeType: 'salary' })
    expect(s?.cursor, 'a description moves no cursor (STU-02 fixed): still on the first module').toBe(0)
  })

  test('O5 answers that do not apply are listed as "Not used for now"; unknown ids are ignored', async ({ page, user }) => {
    void user
    // schoolFees needs a school-age child; "favouriteColour" is not a question. household no longer moves the cursor (STU-02 fixed, stu-3 B11).
    ai.situation = { income: 6000, household: 'solo', schoolFees: 1500, favouriteColour: 'teal' }
    await openStudio(page, 'save')
    await readOpener(page, 'I earn 6000, I live alone, school is 1500')
    await expect(understoodHeading(page)).toHaveText('I picked up 2 things')
    await expect(main(page)).toContainText(`Not used for now: ${Q('schoolFees')}. I will ask if it matters.`)
    await expect(main(page)).not.toContainText('favouriteColour')
    await looksRightContinue(page).click()
    const s = await draftState(page)
    expect(Object.keys(s?.a ?? {}).sort()).toEqual(['household', 'income'])
  })

  test('O6 a 500 and then a malformed body (no data) show the failure and keep the text; "Try again" finally reads it', async ({ page, user }) => {
    void user
    ai.situation = ['fail', 'malformed', { income: 7000, incomeType: 'salary', housing: 'rent', rent: 2500 }]
    await openStudio(page, 'save')
    await openerBox(page).fill('I earn 7000 and pay 2500 rent')
    await cta(page).click()
    await expect(problem(page)).toHaveText('I could not read that just now. Your text is still here.')
    await expect(openerBox(page)).toHaveValue('I earn 7000 and pay 2500 rent')
    await expect(skipOpenerBtn(page)).toBeVisible()
    await page.getByRole('button', { name: 'Try again', exact: true }).click()
    await expect.poll(() => callsOf(ai, 'situation').length).toBe(2)
    await expect(problem(page), 'a 200 without data is a failed read too').toHaveText('I could not read that just now. Your text is still here.')
    await page.getByRole('button', { name: 'Try again', exact: true }).click()
    // 4 facts read, 5 rows: a rent also lists its frequency, defaulted to Monthly (situationAi.ts:15, conflicts.ts:17,45; R4 O6).
    await expect(understoodHeading(page)).toHaveText('I picked up 5 things', { timeout: 30_000 })
    await expect(page.getByRole('button', { name: `Change: ${Q('rentFreq')}, Monthly` })).toBeVisible()
    expect(callsOf(ai, 'situation')).toHaveLength(3)
  })

  test('O7 a 429 shows the quota message; Continue keeps its label and skipping goes to the questions', async ({ page, user }) => {
    void user
    ai.situation = 'quota'
    await openStudio(page, 'save')
    await openerBox(page).fill('I earn 7000 a month from a salary')
    await cta(page).click()
    await expect(problem(page)).toHaveText('Buddgy has read a lot today. Try again later, or carry on and answer the questions.')
    await expect(cta(page)).toBeVisible()
    await skipOpenerBtn(page).click()
    await expect.poll(() => heading(page)).toBe(Q('income'))
  })

  test('O8 a read that never answers gives up after 20 s with the failure message', async ({ page, user }) => {
    void user
    ai.situation = 'hang'
    await openStudio(page, 'save')
    await openerBox(page).fill('I earn 7000 a month from a salary')
    await cta(page).click()
    await expect(page.getByText('Reading what you wrote')).toBeVisible()
    await expect(problem(page)).toHaveText('I could not read that just now. Your text is still here.', { timeout: 35_000 })
    await expect(openerBox(page)).toBeEnabled()
  })

  test('O9 offline the opener is skipped; back online with no Back trail it returns and overwrites the earlier answer', async ({ page, context, user }) => {
    void user
    ai.situation = { income: 9999 }
    await openStudio(page, 'save')
    await expect(openerBox(page)).toBeVisible({ timeout: 30_000 })
    await page.getByRole('button', { name: 'Close', exact: true }).first().click()
    await context.setOffline(true)
    await page.getByRole('button', { name: /^Save more/ }).click()
    await expect.poll(() => heading(page), { message: 'offline: no opener, straight to income' }).toBe(Q('income'))
    // No draft exists before the first answer (nothing was committed), so this card is answered by hand.
    await page.getByRole('textbox', { name: Q('income'), exact: true }).fill('7000')
    await page.getByRole('group', { name: Q('incomeType'), exact: true }).getByRole('button', { name: 'Salary', exact: true }).click()
    await page.getByRole('radiogroup', { name: Q('incomeStability'), exact: true }).getByRole('radio', { name: 'Same every month', exact: true }).click()
    await page.getByRole('radiogroup', { name: Q('jobSecurity'), exact: true }).getByRole('radio', { name: 'Secure', exact: true }).click()
    await cta(page).click()
    await expect.poll(async () => (await draftState(page))?.a.income ?? null).toBe(7000)
    expect((await draftState(page))?.opener, 'the offline skip never marks the opener done').toBeUndefined()
    await context.setOffline(false)
    await page.reload({ waitUntil: 'domcontentloaded' })
    await openStudio(page, 'save')
    // studio-graph.md section 5 "Offline opener skip" (confirmed by code, no STU id): StudioPage.tsx:332 hides the opener offline
    // without setting opener 'done', and acceptDescribed checks isKnown, not `id in s.a` (flow.ts:168).
    knownBug('STU-OFFLINE', 'a draft resumed online with an empty trail shows the opener again, and its reading overwrites answers already given')
    await readOpener(page, 'Actually I earn 9999 a month')
    await looksRightContinue(page).click()
    await expect.poll(async () => (await draftState(page))?.a.income ?? null).toBe(9999)
  })
})

test.describe('STU-2 opener: partner share after a reading (STU-16)', () => {
  test('O11 STU-16: a reading of couple/shares still asks the partner share, and the plan uses the answer, not a silent 50%', async ({ page, user }) => {
    void user
    ai.situation = { income: 15000, incomeType: 'salary', housing: 'rent', rent: 6000, rentFreq: 'monthly', household: 'couple', partnerRole: 'shares' }
    await openStudio(page, 'save')
    await readOpener(page, 'I earn 15000 a month, salary. We rent for 6000 and I share costs with my partner')
    await looksRightContinue(page).click()
    const w = await walk(page, { partnerSharePct: 60, hasDebts: false })
    note('finding', `STU-16 cards: ${w.screens.map((x) => `${x.head}[${x.ids.join(',')}]`).join(' > ')}`)
    expect(asked(w), 'partnerSharePct is asked after the opener reading').toContain('partnerSharePct')
    expect(w.end).toBe('review')
    const rent = lineNamed(await planLines(page), /^Rent$/)
    note('finding', `STU-16 Rent line ${rent?.amount ?? 'none'} (6000 at a 60% share is 3600; a silent 50% is 3000)`)
    expect(rent?.amount, 'Rent follows the 60% share').toBe(3600)
  })
})

test.describe('STU-2 opener with the real model', () => {
  test.use({ realAi: true, ai: async ({}, provide) => { await provide(stuAi(ai)) } })
  test.describe.configure({ retries: 0 })

  test('O10 @real-ai a realistic Cairo description is read into at least income and housing', async ({ page, user }) => {
    void user
    ai.situation = 'real'
    await openStudio(page, 'save')
    await readOpener(page, 'I take home 14000 EGP a month on the 25th, I rent a flat in Nasr City for 7000, I live alone and have no debts')
    const labels = await understoodRows(page).evaluateAll((els) => els.map((e) => e.getAttribute('aria-label') ?? ''))
    note('real-ai', `rows: ${labels.join(' | ')}`)
    expect(labels.some((l) => l.startsWith(`Change: ${Q('income')}`) && /14,000/.test(l))).toBe(true)
    expect(labels.some((l) => l.startsWith(`Change: ${Q('housing')}`))).toBe(true)
    expect(callsOf(ai, 'situation')).toHaveLength(1)
  })
})
