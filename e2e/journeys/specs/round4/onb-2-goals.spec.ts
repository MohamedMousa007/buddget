/* eslint-disable @typescript-eslint/no-explicit-any -- test code reads untyped store and PostgREST JSON */
// Onboarding step 2 (goals): all 16 goal classes, third-pick replacement, priorities mapping, draft behaviour.
import { localWait } from '../../lib/fixtures'
import { expect, test } from './guard'
import { GOAL_CLASSES, GOAL_LABEL, backBtn, cont, expectStep, pressedGoals, prioritiesOf, serverProfile, setGoals, toStep, type Goal } from './onb-helpers'

test.use({ onboarding: true })

/** Continue with `want` selected, check the persisted goals and priorities, then Back for the next class. */
async function pickAndCheck(page: import('@playwright/test').Page, want: Goal[]) {
  await setGoals(page, want)
  await cont(page).click()
  await expectStep(page, 'accounts')
  const s = await localWait(page, (st) => (JSON.stringify(st.profile?.financialProfile?.onboarding?.goals ?? null) === JSON.stringify(want) ? st : null))
  expect(s.profile.financialProfile.onboarding.goals, `goals ${want.join('+') || 'none'}`).toEqual(want)
  expect(s.profile.financialProfile.priorities ?? [], `priorities ${want.join('+') || 'none'}`).toEqual(prioritiesOf(want))
  await backBtn(page).click()
  await expectStep(page, 'goals')
}

test.describe('ONB-2 goals', () => {
  test('G1 no goal and each of the five single goals persist goals and priorities', async ({ page, user }) => {
    await toStep(page, user.id, 'goals')
    for (const want of GOAL_CLASSES.filter((g) => g.length <= 1)) await pickAndCheck(page, want)
  })

  test('G2 all ten goal pairs persist goals and priorities', async ({ page, user }) => {
    await toStep(page, user.id, 'goals')
    for (const want of GOAL_CLASSES.filter((g) => g.length === 2)) await pickAndCheck(page, want)
  })

  test('G3 a third pick replaces the oldest: see, runout, save keeps runout and save', async ({ page, user }) => {
    await toStep(page, user.id, 'goals')
    for (const g of ['see', 'runout', 'save'] as Goal[]) await page.getByRole('button', { name: GOAL_LABEL[g] }).click()
    expect(await pressedGoals(page)).toEqual(['runout', 'save'])
    await cont(page).click()
    await expectStep(page, 'accounts')
    const rec = await localWait(page, (s) => { const r = s.profile?.financialProfile?.onboarding; return r?.goals?.length === 2 && r })
    expect(rec.goals).toEqual(['runout', 'save'])
    const p = await serverProfile(user.id, (x) => Array.isArray(x.financial_profile?.priorities) && x.financial_profile.priorities.length === 2)
    expect(p.financial_profile.priorities).toEqual(['safety', 'goals'])
    expect(p.financial_profile.onboarding.goals).toEqual(['runout', 'save'])
    expect(p.financial_profile.onboarding.step).toBe(2)
  })

  test('G4 unselecting back to zero persists empty goals and empty priorities', async ({ page, user }) => {
    await toStep(page, user.id, 'accounts', { goals: ['debt', 'save'] })
    await backBtn(page).click()
    await expectStep(page, 'goals')
    expect(await pressedGoals(page)).toEqual(['save', 'debt'])
    await setGoals(page, [])
    await cont(page).click()
    await expectStep(page, 'accounts')
    const p = await serverProfile(user.id, (x) => Array.isArray(x.financial_profile?.onboarding?.goals) && x.financial_profile.onboarding.goals.length === 0)
    expect(p.financial_profile.priorities ?? []).toEqual([])
  })

  test('G5 goals restored after Continue; an unsaved pick is dropped when going Back without Continue', async ({ page, user }) => {
    await toStep(page, user.id, 'accounts', { goals: ['see'] })
    await backBtn(page).click()
    await expectStep(page, 'goals')
    expect(await pressedGoals(page)).toEqual(['see'])
    await page.getByRole('button', { name: GOAL_LABEL.debt }).click()
    expect(await pressedGoals(page)).toEqual(['see', 'debt'])
    await backBtn(page).click()
    await expectStep(page, 'about')
    await cont(page).click()
    await expectStep(page, 'goals')
    expect(await pressedGoals(page), 'the draft was not Continued, so only the saved goal returns').toEqual(['see'])
  })

  test('G6 goals reach the server profile as priorities for runout + debt', async ({ page, user }) => {
    await toStep(page, user.id, 'accounts', { name: 'Hana', goals: ['runout', 'debt'] })
    const p = await serverProfile(user.id, (x) => Array.isArray(x.financial_profile?.priorities) && x.financial_profile.priorities.length === 2)
    expect(p.financial_profile.priorities.sort()).toEqual(['debt', 'safety'])
    expect(p.financial_profile.onboarding.goals).toEqual(['runout', 'debt'])
    expect(p.name).toBe('Hana')
  })
})
