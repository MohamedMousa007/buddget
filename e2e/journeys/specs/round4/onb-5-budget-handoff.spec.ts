/* eslint-disable @typescript-eslint/no-explicit-any -- test code reads untyped store and PostgREST JSON */
// Onboarding step 5 (web; step 6 in the apps): hand-off to the budget studio, plus the web pairwise matrix journeys.
import type { Page } from '@playwright/test'
import { expect, test } from './guard'
import {
  GOAL_LABEL, prioritiesOf, serverIncome, serverMethods, serverProfile, toStep, watchEvents,
  type Acct, type Country, type Goal, type Income, type Path,
} from './onb-helpers'

// A function option must be given as a fixture, or Playwright calls it as one.
// eslint-disable-next-line no-empty-pattern
test.use({ onboarding: true, ai: async ({}, provide) => provide((op: string) => (op === 'situation' ? { json: { data: { income: 5000, incomeType: 'salary', hasDebts: false } } } : undefined)) })

const build = (page: Page) => page.getByRole('button', { name: 'Build my budget' })
const maybeLater = (page: Page) => page.getByRole('button', { name: 'Maybe later' })

const draftIntent = (page: Page) =>
  page.evaluate(() => {
    try { return JSON.parse(localStorage.getItem('buddget-ui-settings') ?? '{}').state?.budgetStudioDraft?.state?.intent ?? null } catch { return null }
  })

async function openStudioOpener(page: Page) {
  await expect(page).toHaveURL(/budget-setup/, { timeout: 30_000 })
  await page.getByRole('textbox', { name: 'Tell me about yourself' }).fill('I earn 5000 a month on the 25th, no other details')
  await page.getByRole('button', { name: 'Continue', exact: true }).click()
}

test.describe('ONB-5 budget hand-off', () => {
  test('H1 Build my budget opens the studio, marks the journey done and sums up what was entered', async ({ page, user }) => {
    const events = watchEvents(page)
    await toStep(page, user.id, 'budget', { goals: ['save'], accounts: [{ kind: 'bank', provider: /^QNB Alahli/, balance: 1000 }], income: { amount: 5000, day: 25 } })
    await expect(page.locator('main')).toContainText(/Income\s*(E£\s*)?5,000/i)
    await expect(page.locator('main')).toContainText('1 account')
    await expect(page.locator('main')).toContainText(GOAL_LABEL.save)
    await build(page).click()
    await expect(page).toHaveURL(/\/budget-setup/)
    const p = await serverProfile(user.id, (x) => !!x.financial_profile?.onboarding?.doneAt)
    expect(p.financial_profile.onboarding.skippedAt ?? null).toBeNull()
    await expect.poll(() => events.some((e) => e.type === 'onboarding_completed' && e.meta?.budget === true), { timeout: 15_000 }).toBe(true)
  })

  test('H2 Maybe later goes to Flow, is final (no re-offer on reload or /start), and reports budget:false', async ({ page, user }) => {
    const events = watchEvents(page)
    await toStep(page, user.id, 'budget', { income: { amount: 3000, day: 15 } })
    await maybeLater(page).click()
    await expect(page).toHaveURL(/\/flow/)
    await serverProfile(user.id, (x) => !!x.financial_profile?.onboarding?.doneAt)
    await expect.poll(() => events.some((e) => e.type === 'onboarding_completed' && e.meta?.budget === false), { timeout: 15_000 }).toBe(true)
    await page.reload({ waitUntil: 'domcontentloaded' })
    await expect(page.getByRole('button', { name: /^Profile menu/ })).toBeVisible({ timeout: 60_000 })
    await expect(page).toHaveURL(/\/flow/)
    await page.goto('/start', { waitUntil: 'domcontentloaded' })
    await expect(page).toHaveURL(/\/flow/, { timeout: 30_000 })
  })

  // ONB-01 is pinned to today's behaviour (mixed) rather than test.fail, so a broken setup fails loudly instead of passing as "expected".
  // When ONB-01 is fixed this assertion fails: change it to 'debt'.
  test('H3 ONB-01: the debt goal opens the studio with the mixed intent (known bug: should be debt)', async ({ page, user }) => {
    test.info().annotations.push({ type: 'known-bug', description: 'ONB-01: finish(true) calls requestBudgetStudio() with no intent, so the studio always starts as mixed (useOnboarding.ts:53, StudioPage.tsx:78)' })
    await toStep(page, user.id, 'budget', { goals: ['debt'], accounts: [{ kind: 'bank', provider: /^QNB Alahli/, balance: 1000 }], income: { amount: 5000, day: 25 } })
    await build(page).click()
    await openStudioOpener(page)
    await page.getByRole('button', { name: 'Looks right, continue' }).click({ timeout: 90_000 })
    await expect.poll(() => draftIntent(page), { timeout: 60_000, message: 'studio draft intent' }).not.toBeNull()
    expect(await draftIntent(page), 'ONB-01 observed').toBe('mixed')
  })

  test('H4 known income shows the studio confirm card with the onboarding amount', async ({ page, user }) => {
    // Declining the card must re-ask the income question (flow.ts:81-85); its button label is unverified, so only the card is asserted here.
    await toStep(page, user.id, 'budget', { goals: ['see'], accounts: [{ kind: 'cash', balance: 800 }], income: { amount: 5000, day: 25 } })
    await build(page).click()
    await openStudioOpener(page)
    await expect(page.getByRole('button', { name: 'Looks right, continue' })).toBeVisible({ timeout: 90_000 })
    await expect(page.locator('main')).toContainText(/5,000/)
  })

  test('H5 with accounts "later" and no income the summary shows no income or account chip', async ({ page, user }) => {
    await toStep(page, user.id, 'budget', { accounts: 'later', income: 'none', goals: ['budget'] })
    await expect(page.locator('main')).toContainText(GOAL_LABEL.budget)
    await expect(page.locator('main')).not.toContainText(/Income\s*(E£\s*)?[\d,]+/i)
    await expect(page.locator('main')).not.toContainText(/\d+ accounts?/)
    await maybeLater(page).click()
    await expect(page).toHaveURL(/\/flow/)
  })
})

// ---- pairwise matrix, web rows (discovery 3.2). Language stays English here: the ar rows are covered by onb-1 B9 only. ----
interface Row { n: number; country: Country; other?: string; goals: Goal[]; accounts: Acct[] | 'later'; income: Income | 'none'; exit: 'build' | 'later'; day?: number; stability?: 'fixed' | 'variable' }
const Q = /^QNB Alahli/
const ROWS: Row[] = [
  { n: 1, country: 'EG', goals: ['see'], accounts: [{ kind: 'cash', balance: 1000 }], income: { amount: 5000, day: 25 }, exit: 'build', day: 25, stability: 'fixed' },
  { n: 2, country: 'AE', goals: ['runout'], accounts: [{ kind: 'bank', provider: 'first', balance: 2000 }], income: { amount: 8000, day: 1, varies: true }, exit: 'later', day: 1, stability: 'variable' },
  { n: 3, country: 'SA', goals: ['save'], accounts: [{ kind: 'wallet', balance: 300 }], income: { amount: 3000, day: 15 }, exit: 'build', day: 15, stability: 'fixed' },
  { n: 4, country: 'OTHER', other: 'USD', goals: ['debt'], accounts: [{ kind: 'cash', balance: 0 }], income: { amount: 1, day: 28, varies: true }, exit: 'later', day: 28, stability: 'variable' },
  { n: 5, country: 'OTHER', other: 'EUR', goals: ['budget'], accounts: [{ kind: 'bank', provider: Q, balance: 500 }, { kind: 'cash', balance: 50 }], income: { amount: 2500.5, custom: '29' }, exit: 'build', day: 29, stability: 'fixed' },
  { n: 6, country: 'OTHER', other: 'GBP', goals: [], accounts: 'later', income: { amount: 0.5, custom: '30', varies: true }, exit: 'later', day: 30, stability: 'variable' },
  { n: 7, country: 'OTHER', other: 'EGP', goals: ['see', 'runout'], accounts: [{ kind: 'bank', provider: Q, balance: 1200 }], income: { amount: 999999999999, custom: '31' }, exit: 'build', day: 31, stability: 'fixed' },
  { n: 8, country: 'OTHER', other: 'AED', goals: ['see', 'save'], accounts: [{ kind: 'bank', provider: 'first', balance: 100 }], income: 'none', exit: 'later' },
  { n: 9, country: 'OTHER', other: 'SAR', goals: ['see', 'debt'], accounts: [{ kind: 'wallet', balance: 75 }, { kind: 'bank', provider: 'first', balance: 25 }], income: { amount: 4000, custom: '32' }, exit: 'build', day: 31, stability: 'fixed' },
  { n: 11, country: 'AE', goals: ['runout', 'save'], accounts: [{ kind: 'bank', provider: 'first', balance: 3000 }, { kind: 'bank', provider: Q, balance: 500 }], income: { amount: 12000, day: 15 }, exit: 'build', day: 15, stability: 'fixed' },
]
const BASE: Record<string, string> = { EG: 'EGP', AE: 'AED', SA: 'SAR' }

test.describe('ONB-5 pairwise matrix (web rows)', () => {
  for (const r of ROWS) {
    test(`M${r.n} ${r.country}${r.other ? ':' + r.other : ''} goals[${r.goals.join('+') || '-'}] ${Array.isArray(r.accounts) ? r.accounts.map((a) => a.kind).join('+') : 'accounts later'} ${r.income === 'none' ? 'no income' : 'income'} exit ${r.exit}`, async ({ page, user }) => {
      const path: Path = { name: `Row${r.n}`, country: r.country, other: r.other, goals: r.goals, accounts: r.accounts, income: r.income }
      await toStep(page, user.id, 'budget', path)
      await (r.exit === 'build' ? build(page) : maybeLater(page)).click()
      await expect(page).toHaveURL(r.exit === 'build' ? /\/budget-setup/ : /\/flow/, { timeout: 30_000 })

      const base = r.other ?? BASE[r.country]
      const p = await serverProfile(user.id, (x) => !!x.financial_profile?.onboarding?.doneAt && x.base_currency === base)
      expect(p.name).toBe(`Row${r.n}`)
      expect(p.financial_profile.onboarding.goals).toEqual(r.goals)
      expect(p.financial_profile.priorities ?? []).toEqual(prioritiesOf(r.goals))
      if (r.country !== 'OTHER') expect(p.country).toBe(r.country)

      if (r.income === 'none') {
        expect(await serverIncome(user.id)).toHaveLength(0)
      } else {
        const inc = await serverIncome(user.id, (x) => x.length === 1)
        expect(Number(inc[0].amount)).toBe(Number(r.income.amount))
        expect(inc[0]).toMatchObject({ day_of_month: r.day, payday_days: [r.day], is_recurring: true })
        expect(p.financial_profile.incomeStability).toBe(r.stability)
      }

      if (Array.isArray(r.accounts)) {
        const want = r.accounts.length
        const m = await serverMethods(user.id, (x) => x.length >= want)
        for (const kind of new Set(r.accounts.map((a) => a.kind))) {
          const type = kind === 'bank' ? 'bank_account' : kind
          expect(m.filter((y) => y.type === type).length, `${kind} rows`).toBeGreaterThanOrEqual(r.accounts.filter((a) => a.kind === kind).length)
        }
      }
    })
  }
})
