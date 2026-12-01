/* eslint-disable @typescript-eslint/no-explicit-any -- test code reads untyped store and PostgREST JSON */
// Shared steps for the Studio campaign specs (stu-*.spec.ts). English selectors only, taken from the real copy files:
// studioCopy.ts, flowCopy.ts (option labels, mirrored in OPT_EN below), builderCopy.ts, segmentCopy.ts, sheetsCopy.ts.
// The walker drives the Studio from the draft it persists (buddget-ui-settings) with the app's own reducer
// (nextQuestion / screenNodes), so it answers exactly the fields on screen. Assertions in the specs use literal copy.
import { randomUUID } from 'node:crypto'
import type { Locator, Page } from '@playwright/test'
import { NODES } from '../../../../src/lib/budget/flow/nodes'
import { defaultFor, nextQuestion, screenNodes } from '../../../../src/lib/budget/flow/flow'
import type { FlowNode, FlowState, FlowValue } from '../../../../src/lib/budget/flow/types'
import { rows } from '../../lib/admin'
import { env } from '../../lib/env'
import { goto, localState, localWait, waitSynced } from '../../lib/fixtures'
import { serverRows } from '../../lib/server'
import { blur } from '../../lib/ui'
import { expect, test, type AiAnswer, type AiHandler } from './guard'
import { patchProfile } from './onb-helpers'

export const NODE = new Map(NODES.map((n) => [n.id, n]))
export const Q = (id: string): string => NODE.get(id)?.q ?? id

// ---------------------------------------------------------------- AI stub (/api/budget/ai)
export type Reading = Record<string, unknown>
/** What the opener's read returns: a canned reading (valid per the situation contract) or a failure kind. */
export type SituationMode = Reading | 'fail' | 'empty' | 'quota' | 'hang' | 'malformed' | 'real'
/**
 * What the build refinement returns. `unchanged`: a usable body with no matching line (applyRefinement -> null, engine
 * draft kept). `malformed`: no `data`. `fail`: 500. `hang`: never answered (30 s client timeout). `echo`: every unlinked line
 * echoed at its own amount (forces the client repair pass). `rent-25`: Rent lowered by a quarter (inside the AI band).
 */
export type BuildMode = 'unchanged' | 'malformed' | 'fail' | 'hang' | 'echo' | 'rent-25' | 'real'
export interface AiMode {
  situation: SituationMode | SituationMode[]
  build: BuildMode | BuildMode[]
  calls: { op: string; body: Record<string, unknown> }[]
}
export const aiMode = (): AiMode => ({ situation: 'fail', build: 'unchanged', calls: [] })
export function resetAi(m: AiMode, patch: Partial<AiMode> = {}) {
  m.situation = 'fail'
  m.build = 'unchanged'
  m.calls = []
  Object.assign(m, patch)
}
/** An array is a sequence: each call takes the next item, and the last item repeats. */
function take<T>(v: T | T[]): T {
  if (!Array.isArray(v)) return v
  return (v.length > 1 ? v.shift() : v[0]) as T
}

const REASONS = ['QA stub reason one.', 'QA stub reason two.', 'QA stub reason three.']
export const lineKey = (l: { block: string; name: string }) => `${l.block}:${l.name.trim().toLowerCase()}`
export const draftLines = (body: Record<string, unknown>): any[] => ((body.draft as any)?.lines ?? []) as any[]

function situationAnswer(s: SituationMode): AiAnswer {
  if (s === 'real') return 'real'
  if (s === 'hang') return 'hang'
  if (s === 'fail') return { status: 500, json: { error: 'qa stub: situation failed' } }
  if (s === 'quota') return { status: 429, json: { error: 'qa stub: quota' } }
  if (s === 'empty') return { json: { data: {} } }
  if (s === 'malformed') return { json: { nope: true } }
  return { json: { data: s } }
}

function buildAnswer(b: BuildMode, body: Record<string, unknown>): AiAnswer {
  if (b === 'real') return 'real'
  if (b === 'hang') return 'hang'
  if (b === 'fail') return { status: 500, json: { error: 'qa stub: build failed' } }
  if (b === 'malformed') return { json: { lines: 'not a refinement' } }
  if (b === 'unchanged') return { json: { data: { lines: [] } } }
  const lines = draftLines(body)
  if (b === 'echo') {
    const echo = lines.filter((l) => (l.linkType ?? 'none') === 'none' && l.amount > 0).map((l) => ({ key: lineKey(l), amount: l.amount }))
    return { json: { data: { lines: echo, reasons: REASONS, risks: [] } } }
  }
  const rent = lines.find((l) => l.block === 'bills' && /^rent$/i.test(l.name))
  const out = rent ? [{ key: lineKey(rent), amount: Math.round(rent.amount * 0.75), rationale: 'QA stub: rent lowered by a quarter.' }] : []
  return { json: { data: { lines: out, reasons: REASONS, risks: [] } } }
}

/** The guard's `ai` handler, reading the spec's module-level mode at call time (set it at the top of each test). */
export function stuAi(m: AiMode): AiHandler {
  return (op, body) => {
    m.calls.push({ op, body })
    if (op === 'situation') return situationAnswer(take(m.situation))
    if (op === 'build') return buildAnswer(take(m.build), body)
    return { status: 503, json: { error: `qa stub: op ${op} not stubbed` } }
  }
}
export const callsOf = (m: AiMode, op: string) => m.calls.filter((c) => c.op === op)

// ---------------------------------------------------------------- personas (discovery/market-*.md section "Ten personas")
export type Answer = FlowValue | 'skip'
export type Answers = Record<string, Answer>
export type Market = 'EG' | 'AE' | 'SA'
export interface Persona {
  key: string
  market: Market
  currency: 'EGP' | 'AED' | 'SAR'
  who: string
  income: number
  answers: Answers
}
const CUR = { EG: 'EGP', AE: 'AED', SA: 'SAR' } as const
const salaried = (income: number): Answers => ({ income, incomeType: 'salary', incomeStability: 'fixed', jobSecurity: 'secure', payFrequency: 'monthly', payday: 25 })
const renter = (rent: number): Answers => ({ housing: 'rent', rent, rentFreq: 'monthly', rentIncludesUtilities: false })
const p = (key: string, market: Market, who: string, income: number, answers: Answers): Persona => ({ key, market, currency: CUR[market], who, income, answers })

export const PERSONAS = {
  EG1: p('EG1', 'EG', 'Single low-income renter, Giza (market-eg #1)', 7000, {
    ...salaried(7000), ...renter(3000), household: 'solo', supportsOthers: false, transportMode: 'public', foodFrequency: 'rarely', lifestyle: 'minimal',
    healthCover: 'none', healthCost: 'skip', chronicMeds: false, hasDebts: false, saveTarget: 'p10', saveObstacle: ['unplanned'], savingsOnHand: 2000,
    emergencyMonths: 3, retirement: 'employer', zakatMode: 'no', hasGoal: false, annualKinds: ['festive'], annualTotal: 'skip', bigSoon: [], priorities: ['safety'],
  }),
  EG2: p('EG2', 'EG', 'Single median renter, Nasr City (market-eg #2)', 10000, {
    ...salaried(10000), ...renter(7500), household: 'solo', supportsOthers: false, transportMode: 'public', foodFrequency: 'sometimes', lifestyle: 'balanced',
    healthCover: 'partial', healthCost: 500, chronicMeds: false, hasDebts: false, savingsOnHand: 5000, hasGoal: false, annualKinds: [], bigSoon: [], priorities: ['safety', 'enjoy'],
  }),
  EG4: p('EG4', 'EG', 'Variable-income freelancer, Alexandria (market-eg #4)', 11000, {
    income: 11000, incomeType: 'freelance', lowMonth: 6000, taxSetAside: 'not_yet', taxPct: 15, ...renter(7000), household: 'solo', supportsOthers: false,
    transportMode: 'public', foodFrequency: 'sometimes', lifestyle: 'balanced', healthCover: 'none', healthCost: 400, chronicMeds: false, hasDebts: false,
    saveTarget: 'unsure', saveObstacle: ['irregular'], savingsOnHand: 3000, hasGoal: false, annualKinds: [], bigSoon: [], priorities: ['safety'],
  }),
  EG5: p('EG5', 'EG', 'Family with two school-age children, Dokki (market-eg #5)', 20000, {
    ...salaried(20000), ...renter(9000), household: 'family', dependents: 2, youngestChild: 'school', schoolFees: 6000, partnerRole: 'no_income',
    supportsOthers: false, transportMode: 'car', carOwnership: 'owned', foodFrequency: 'sometimes', lifestyle: 'balanced', healthCover: 'partial', healthCost: 800,
    chronicMeds: false, hasDebts: false, saveTarget: 'p10', saveObstacle: ['bills'], savingsOnHand: 15000, lifeInsurance: false, hasGoal: false,
    annualKinds: ['school_start', 'festive'], annualTotal: 12000, bigSoon: [], priorities: ['family', 'safety'],
  }),
  // Stress variant of market-eg #6 (rent 8,000-10,000 on 12,000): rent above income so the fixed lines alone exceed it.
  EG6: p('EG6', 'EG', 'Couple, non-earning partner, rent above income (market-eg #6, stress variant)', 12000, {
    ...salaried(12000), ...renter(13000), household: 'couple', partnerRole: 'no_income', supportsOthers: false, transportMode: 'public', foodFrequency: 'rarely',
    lifestyle: 'minimal', healthCover: 'none', healthCost: 'skip', chronicMeds: false, hasDebts: false, saveTarget: 'unsure', saveObstacle: ['bills'],
    savingsOnHand: 0, lifeInsurance: false, hasGoal: false, annualKinds: [], bigSoon: [], priorities: ['safety'],
  }),
  // No income (market-eg #8): rent covered by family or savings. Since ENG-21 (#103) the Studio takes an income of 0; the persona
  // leaves income and housing out, so callers pass income: 0 and the rent (stu-4 R5, onb-5 H6), or the walker types 5,000.
  EG8: p('EG8', 'EG', 'No income, rent 5,000 covered by savings (market-eg #8)', 0, {
    savingsOnHand: 30000, savingsInTracked: false, emergencyMonths: 3, retirement: 'none', zakatMode: 'no', hasGoal: false, annualKinds: [], bigSoon: [], priorities: ['safety'],
  }),
  EG9: p('EG9', 'EG', 'Supports extended family, Cairo (market-eg #9)', 15000, {
    ...salaried(15000), ...renter(8000), household: 'solo', supportsOthers: true, supportAmount: 2000, transportMode: 'public', foodFrequency: 'sometimes',
    lifestyle: 'balanced', healthCover: 'full', hasDebts: false, saveTarget: 'p10', saveObstacle: ['unplanned'], savingsOnHand: 8000, hasGoal: false,
    annualKinds: [], bigSoon: [], priorities: ['family'],
  }),
  AE2: p('AE2', 'AE', 'Single median renter, Dubai Karama (market-ae #2)', 10000, {
    ...salaried(10000), ...renter(3431), household: 'solo', supportsOthers: false, transportMode: 'public', foodFrequency: 'mostdays', lifestyle: 'balanced',
    healthCover: 'full', hasDebts: false, saveTarget: 'p20', saveObstacle: ['dining'], savingsOnHand: 12000, hasGoal: false, annualKinds: ['renewals'], annualTotal: 3000,
    bigSoon: [], priorities: ['safety', 'invest'],
  }),
  // market-ae has no company-housing persona; this is persona #2's income with employer housing (common for UAE expats).
  AEC: p('AEC', 'AE', 'Company housing, Dubai (market-ae #2 income, employer housing)', 10000, {
    ...salaried(10000), housing: 'company', rentIncludesUtilities: false, household: 'solo', supportsOthers: false, transportMode: 'public', foodFrequency: 'sometimes',
    lifestyle: 'balanced', healthCover: 'full', hasDebts: false, saveTarget: 'p20', saveObstacle: ['dining'], savingsOnHand: 6000, hasGoal: false, annualKinds: [],
    bigSoon: [], priorities: ['safety'],
  }),
  AE5: p('AE5', 'AE', 'Family with two children in school, Abu Dhabi (market-ae #5)', 30000, {
    ...salaried(30000), ...renter(8667), household: 'family', dependents: 2, youngestChild: 'school', schoolFees: 8830, partnerRole: 'no_income', supportsOthers: false,
    transportMode: 'car', carOwnership: 'owned', foodFrequency: 'sometimes', lifestyle: 'comfortable', healthCover: 'full', hasDebts: false, saveTarget: 'p10',
    saveObstacle: ['bills'], savingsOnHand: 40000, lifeInsurance: true, insurancePremium: 400, hasGoal: false, annualKinds: ['school_start', 'travel'], annualTotal: 20000,
    bigSoon: [], priorities: ['family', 'safety'],
  }),
  AE7: p('AE7', 'AE', 'Several debts, Dubai Silicon Oasis (market-ae #7)', 12000, {
    ...salaried(12000), ...renter(5417), debtKinds: ['loan', 'card'], loanBalance: 60000, loanMin: 1800, loanApr: 'under15', cardPayFull: false, cardBalance: 8000,
    cardMin: 600, cardApr: 'over25', behind: false, debtStrategy: 'avalanche', debtExtra: 500, household: 'solo', supportsOthers: false, transportMode: 'car',
    carOverlap: 'separate', carPayment: 1500, foodFrequency: 'sometimes', lifestyle: 'balanced', healthCover: 'full', savingsOnHand: 2000, hasGoal: false,
    annualKinds: ['car_yearly'], annualTotal: 2500, bigSoon: [], priorities: ['debt'],
  }),
  SA3: p('SA3', 'SA', 'Comfortable professional, Riyadh (market-sa #3)', 25000, {
    ...salaried(25000), ...renter(5500), household: 'solo', supportsOthers: false, transportMode: 'car', carOwnership: 'financed', carPayment: 1431,
    foodFrequency: 'mostdays', lifestyle: 'comfortable', healthCover: 'full', hasDebts: false, saveTarget: 'p20', saveObstacle: ['dining', 'shopping'],
    savingsOnHand: 30000, hasGoal: false, annualKinds: ['travel'], annualTotal: 15000, bigSoon: [], priorities: ['invest', 'enjoy'],
  }),
  SA5: p('SA5', 'SA', 'Family with children, private school, Jeddah (market-sa #5)', 18000, {
    ...salaried(18000), ...renter(5500), household: 'family', dependents: 2, youngestChild: 'school', schoolFees: 6600, partnerRole: 'no_income', supportsOthers: false,
    transportMode: 'car', carOwnership: 'financed', carPayment: 1431, foodFrequency: 'sometimes', lifestyle: 'balanced', healthCover: 'full', hasDebts: false,
    saveTarget: 'p10', saveObstacle: ['bills'], savingsOnHand: 10000, lifeInsurance: false, hasGoal: false, annualKinds: ['school_start'], annualTotal: 6000,
    bigSoon: [], priorities: ['family'],
  }),
  SA7: p('SA7', 'SA', 'Several debts incl. car instalment, Riyadh (market-sa #7)', 11000, {
    ...salaried(11000), ...renter(2500), household: 'solo', supportsOthers: false, transportMode: 'car', carOwnership: 'financed', carPayment: 1431,
    foodFrequency: 'sometimes', lifestyle: 'balanced', healthCover: 'full', hasDebts: true, debtKinds: ['loan', 'card'], loanBalance: 40000, loanMin: 1200,
    loanApr: 'under15', cardPayFull: false, cardBalance: 10000, cardMin: 800, cardApr: 'over25', behind: false, debtStrategy: 'avalanche', saveTarget: 'p10',
    saveObstacle: ['debt'], savingsOnHand: 1500, hasGoal: false, annualKinds: [], bigSoon: [], priorities: ['debt'],
  }),
  SA9: p('SA9', 'SA', 'Supports extended family, Riyadh (market-sa #9)', 5500, {
    ...salaried(5500), ...renter(2000), household: 'solo', supportsOthers: true, supportAmount: 1500, transportMode: 'public', foodFrequency: 'rarely', lifestyle: 'minimal',
    healthCover: 'full', hasDebts: false, saveTarget: 'custom', saveCustom: 300, saveObstacle: ['bills', 'unplanned'], savingsOnHand: 1000, hasGoal: false,
    annualKinds: [], bigSoon: [], priorities: ['family'],
  }),
  SA10: p('SA10', 'SA', 'Savings and multiple goals, Riyadh (market-sa #10)', 20000, {
    ...salaried(20000), ...renter(5500), goalKind: 'car', goalTarget: 40000, goalSaved: 10000, goalTiming: 'by_date', goalMonths: 18, household: 'solo',
    supportsOthers: false, transportMode: 'car', carOwnership: 'owned', foodFrequency: 'sometimes', lifestyle: 'balanced', healthCover: 'full', hasDebts: false,
    savingsOnHand: 50000, emergencyMonths: 6, retirement: 'self', retirementAmount: 1000, investing: 'not_now', annualKinds: ['travel'], annualTotal: 10000,
    bigSoon: [], priorities: ['goals', 'safety'],
  }),
} satisfies Record<string, Persona>

/** Sets the account's country and base currency the way a second device would (service role, newer updated_at), then reloads. */
export async function setMarket(page: Page, userId: string, persona: Persona) {
  await patchProfile(userId, { country: persona.market, base_currency: persona.currency, updated_at: new Date(Date.now() + 5000).toISOString() })
  await page.reload({ waitUntil: 'domcontentloaded' })
  await waitSynced(page)
  await localWait(page, (s) => s.settings?.baseCurrency === persona.currency && s.profile?.country === persona.market, 60_000)
}

/** Service-role insert for the fixture's own synthetic user, returning ids only, then a reload so the app pulls the rows. */
export async function seedRows(page: Page, userId: string, table: string, data: Record<string, unknown>[]): Promise<string[]> {
  const key = env('SUPABASE_SECRET_KEY')
  const r = await fetch(`${env('NEXT_PUBLIC_SUPABASE_URL')}/rest/v1/${table}?select=id`, {
    method: 'POST',
    headers: { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json', Prefer: 'return=representation' },
    body: JSON.stringify(data.map((x) => ({ id: randomUUID(), ...x, user_id: userId }))),
  })
  expect(r.status, `seed ${table}`).toBeLessThan(300)
  const ids = ((await r.json()) as { id: string }[]).map((x) => x.id)
  await page.reload({ waitUntil: 'domcontentloaded' })
  await waitSynced(page)
  return ids
}
/** Column sets reused from round3 p-planner-conflicts (known to insert cleanly). */
export const SEED = {
  income: (amount: number, currency = 'EGP') => ({ name: 'QA Pay', amount, currency, is_recurring: true, recurring_frequency: 'monthly', day_of_month: 1, payday_days: [1], effective_start: '2026-01-01', source_type: 'salary' }),
  debt: (amount: number, currency = 'EGP') => ({ name: 'QA STU loan', person: 'Sara', amount, remaining_amount: amount, currency, debt_type: 'personal', direction: 'i_owe', status: 'active' }),
  /** A revolving card with no linked account: its balance is the starting balance (cardOwed), so knownHighApr is set (known.ts:43). */
  card: (amount: number, currency = 'EGP') => ({ name: 'QA STU card', person: 'Bank', amount, remaining_amount: amount, starting_balance: amount, currency, debt_type: 'credit_card', direction: 'i_owe', status: 'active' }),
  /** A recurring bill (factsFromStore billsOf: active, not a subscription, not Rent/Debt/Savings). */
  bill: (amount: number, description = 'QA gym bill', currency = 'EGP') => ({ amount, currency, description, category: 'Other', frequency: 'monthly', day_of_month: 10, is_active: true }),
  /** An active saving goal (liveLinks savingGoals). */
  goal: (target: number, currency = 'EGP') => ({ name: 'QA STU trip', target_amount: target, currency, category: 'vacation', status: 'active', monthly_contribution: 1000 }),
  /** One ledger row on a given day (YYYY-MM-DD). */
  expense: (amount: number, category: string, day: string, currency = 'EGP') => ({ amount, currency, category, description: `QA ${category}`, expense_date: day }),
}

/**
 * Answers remembered from an earlier build, written the way recordBuild stores them (learnHooks.ts:39-43:
 * profile.financialProfile.budgetProfile, merged), by the service role on the fixture's own profile, then a reload.
 */
export async function rememberAnswers(page: Page, userId: string, budgetProfile: Record<string, FlowValue>) {
  const cur = await serverRows<any>('profiles', userId, 'select=financial_profile', (r) => r.length === 1)
  const fp = cur[0]?.financial_profile ?? {}
  await patchProfile(userId, { financial_profile: { ...fp, budgetProfile: { ...(fp.budgetProfile ?? {}), ...budgetProfile } }, updated_at: new Date(Date.now() + 5000).toISOString() })
  await page.reload({ waitUntil: 'domcontentloaded' })
  await waitSynced(page)
  await localWait(page, (s) => s.profile?.financialProfile?.budgetProfile && Object.keys(budgetProfile).every((k) => JSON.stringify(s.profile.financialProfile.budgetProfile[k]) === JSON.stringify(budgetProfile[k])), 60_000)
}

// ---------------------------------------------------------------- Studio entry and opener
export type Intent = 'save' | 'goal' | 'debt'
const INTENT_BUTTON: Record<Intent, RegExp> = { save: /^Save more/, goal: /^Plan a big goal/, debt: /^Get out of debt/ }
export const main = (page: Page) => page.locator('main')
export const openerBox = (page: Page) => page.getByRole('textbox', { name: 'Tell me about yourself' })
export const cta = (page: Page) => main(page).getByRole('button', { name: 'Continue', exact: true })
export const skipOpenerBtn = (page: Page) => page.getByRole('button', { name: 'Continue without it' })
export const understoodHeading = (page: Page) => page.getByRole('heading', { name: /^I picked up \d+ things?$/ })
export const understoodRows = (page: Page) => main(page).getByRole('button', { name: /^Change: / })
export const looksRightContinue = (page: Page) => page.getByRole('button', { name: 'Looks right, continue' })
export const knownBtn = (page: Page) => page.getByRole('button', { name: 'What I know' })
export const knownSheet = (page: Page) => page.getByRole('dialog', { name: 'What Buddgy knows' })
export const backBtn = (page: Page) => page.getByRole('button', { name: 'Previous question' })
export const closeStudio = (page: Page) => main(page).getByRole('button', { name: 'Close', exact: true })
export const buildNowBtn = (page: Page) => main(page).getByRole('button', { name: /^Good enough, build now \(\d+%\)$/ })
export const buildingHeading = (page: Page) => page.getByRole('heading', { name: 'Building your plan' })
export const heading = async (page: Page) => ((await main(page).locator('h2').first().textContent().catch(() => '')) ?? '').trim()

export async function openStudio(page: Page, intent: Intent) {
  await goto(page, '/budget-setup')
  await page.getByRole('button', { name: INTENT_BUTTON[intent] }).click()
}

/** The opener only offers "Continue without it" after a failed or empty read, so the spec's situation mode must be 'fail', 'empty' or 'quota'. */
export async function skipOpener(page: Page, text = 'QA: carry on with the questions please') {
  await expect(openerBox(page)).toBeVisible({ timeout: 30_000 })
  await openerBox(page).fill(text)
  await cta(page).click()
  await skipOpenerBtn(page).click({ timeout: 40_000 })
  await expect(openerBox(page)).toHaveCount(0)
}

/** Sends a description; the spec's situation mode must return a reading. Leaves the "I picked up" screen open. */
export async function readOpener(page: Page, text: string) {
  await expect(openerBox(page)).toBeVisible({ timeout: 30_000 })
  await openerBox(page).fill(text)
  await cta(page).click()
  await expect(understoodHeading(page)).toBeVisible({ timeout: 40_000 })
}

// ---------------------------------------------------------------- the persisted draft
export const draft = (page: Page): Promise<{ intent: string | null; state: FlowState } | null> =>
  page.evaluate(() => {
    try { return JSON.parse(localStorage.getItem('buddget-ui-settings') ?? '{}').state?.budgetStudioDraft ?? null } catch { return null }
  })
export const draftState = async (page: Page): Promise<FlowState | null> => (await draft(page))?.state ?? null
const stateKey = (s: FlowState | null) => (s ? JSON.stringify([s.a, s.skipped, s.cursor, s.opener ?? null]) : 'none')

// ---------------------------------------------------------------- option labels (flowCopy.ts OPTS, English)
const OPT_EN: Record<string, Record<string, string>> = {
  incomeType: { salary: 'Salary', freelance: 'Freelance', business: 'My own business', seasonal: 'Seasonal work', mixed: 'Salary plus extras', benefits: 'Pension or benefits', allowance: 'Allowance' },
  incomeStability: { fixed: 'Same every month', variable: 'Changes a lot', mixed: 'Base plus extras' },
  jobSecurity: { secure: 'Secure', uncertain: 'Uncertain', expecting_change: 'A change is coming' },
  taxSetAside: { already: 'Yes, already', not_yet: 'Not yet', not_needed: 'No tax on my income' },
  payFrequency: { monthly: 'Monthly', biweekly: 'Every two weeks', weekly: 'Weekly' },
  housing: { rent: 'I rent', own: 'I own', family: 'With family', company: 'Company housing' },
  ownType: { mortgage: 'Yes, a mortgage', paid_off: 'No, it is paid off' },
  rentFreq: { monthly: 'Monthly', quarterly: 'Every 3 months', yearly: 'Yearly' },
  rentCheck: { stated: 'What I entered', records: 'What my records show' },
  household: { solo: 'Just me', couple: 'Two of us', family: 'Family' },
  youngestChild: { under5: 'Under 5', school: 'School age', teen: 'Teenager', adult: 'Grown up' },
  partnerRole: { shares: 'Earns, we share costs', separate: 'Earns, money kept separate', no_income: 'Has no income', no_partner: 'No partner' },
  transportMode: { public: 'Public', car: 'My car', taxi: 'Taxis', walk: 'On foot' },
  carOwnership: { owned: 'Paid off', financed: 'Financed', leased: 'Leased' },
  carOverlap: { listed: 'Yes, it is listed', separate: 'No, it is separate', paid_off: 'The car is paid off' },
  foodFrequency: { everyday: 'Every day', mostdays: 'Most days', sometimes: 'Sometimes', rarely: 'Rarely' },
  lifestyle: { minimal: 'Minimal', balanced: 'Balanced', comfortable: 'Comfortable' },
  healthCover: { full: 'Fully covered', partial: 'Partly covered', none: 'Not covered' },
  cardApr: { under15: 'Under 15%', '15_25': '15 to 25%', over25: 'Over 25%', unknown: 'Not sure' },
  loanApr: { under15: 'Under 15%', '15_25': '15 to 25%', over25: 'Over 25%', unknown: 'Not sure' },
  taxPlan: { plan: 'A payment plan', lump_sum: 'One payment soon', none: 'Nothing arranged' },
  debtStrategy: { avalanche: 'Highest interest first', snowball: 'Smallest balance first', balanced: 'You choose for me' },
  debtKinds: { card: 'Credit card', loan: 'Personal or car loan', bnpl: 'Buy now, pay later', family: 'Family or friends', student: 'Student loan', tax: 'Taxes or fines' },
  saveTarget: { p10: '10% of income', p20: '20% of income', p30: '30% of income', custom: 'An amount I choose', unsure: 'Not sure' },
  saveObstacle: { dining: 'Eating out', shopping: 'Shopping', bills: 'Heavy bills', irregular: 'Irregular income', debt: 'Debt payments', unplanned: 'Unplanned spending' },
  retirement: { employer: 'Employer plan or social insurance', self: 'I save for it myself', none: 'Nothing yet' },
  investing: { already: 'I already invest', want_to: 'I want to start', not_now: 'Not now' },
  zakatMode: { yes_auto: 'Yes, calculate it for me', yes_amount: 'Yes, I know the amount', no: 'No' },
  goalKind: { vacation: 'Trip', house: 'Home', car: 'Car', education: 'Education', wedding: 'Wedding', pilgrimage: 'Hajj or Umrah', business: 'Business', other: 'Something else' },
  houseScope: { full_price: 'Full price', down_payment: 'Down payment' },
  educationFor: { me: 'Me', child: 'A child' },
  goalTiming: { by_date: 'By a date', by_amount: 'A monthly amount' },
  goalAdjust: { extend: 'Move the date later', lower: 'Lower the target', keep: 'Keep it anyway' },
  goalVsSafety: { goal_first: 'Goal first', balanced: 'Both together', safety_first: 'Safety first' },
  annualKinds: { car_yearly: 'Car insurance or renewal', school_start: 'School start', travel: 'Travel', festive: 'Festivals and gifts', home_repairs: 'Home repairs', medical: 'Medical', renewals: 'Visas and renewals' },
  bigSoon: { baby: 'A baby', wedding: 'A wedding', move: 'A move', car: 'A car', medical: 'Medical' },
  priorities: { safety: 'Safety net', debt: 'Clear debt', goals: 'Goals', invest: 'Invest', enjoy: 'Enjoy life', family: 'Family' },
  housingChange: { stable: 'Stable', lease_end: 'Lease ends soon', can_reduce: 'I can reduce it', will_rise: 'Will go up' },
  deficitPlan: { lower_rent: 'Lower my housing cost', refinance: 'Refinance a debt', extra_income: 'Earn extra', pause_goals: 'Pause goals', family_help: 'Help from family', none: 'Nothing for now' },
  cutFirst: { dining: 'Dining out', fun: 'Fun', shopping: 'Shopping', subscriptions: 'Subscriptions', transport: 'Transport', groceries: 'Groceries' },
}
export const optLabel = (id: string, o: string) => OPT_EN[id]?.[o] ?? o.replace(/_/g, ' ').replace(/^./, (c) => c.toUpperCase())

/** flowCopy.ts VARIANTS (English) for headings; controls keep the plain label. */
const VARIANT_EN: Record<string, Record<string, string>> = {
  hasDebts: { mortgage: 'Besides your mortgage, do you owe money anywhere?', car: 'Besides your car payment, do you owe money anywhere?' },
  debtKinds: { known: 'What else do you owe?' },
  rentIncludesUtilities: { company: 'Does your company housing cover electricity and water?' },
  goalTarget: { down: 'How much is the down payment?' },
}
const CONFIRM_NAME: Record<string, RegExp> = {
  confirmIncome: /^Your income is about .+ a month\. Right\?$/,
  confirmBills: /^We found .* regular bills? (and|or) subscriptions?\./,
  confirmDebts: /^We found .* debts? (and|or) instalments?\./,
  confirmGoals: /^We found .* goals?\./,
}
const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
export function headingFor(head: FlowNode, s: FlowState): RegExp {
  if (head.control === 'confirm') return /^Here is what I found$/
  const v = head.variant?.(s)
  return new RegExp(`^${escape((v && VARIANT_EN[head.id]?.[v]) || head.q)}$`)
}

/** What the walker answers when the persona says nothing: realistic and always valid for the control. */
const FALLBACK: Record<string, FlowValue> = {
  income: 5000, incomeType: 'salary', incomeStability: 'fixed', jobSecurity: 'secure', payFrequency: 'monthly', taxSetAside: 'not_needed', housing: 'rent', rent: 3000,
  ownType: 'paid_off', rentFreq: 'monthly', rentCheck: 'stated', rentIncludesUtilities: false, household: 'solo', youngestChild: 'school', partnerRole: 'shares',
  transportMode: 'public', carOwnership: 'owned', carOverlap: 'listed', foodFrequency: 'sometimes', lifestyle: 'balanced', healthCover: 'full', cardApr: 'unknown',
  loanApr: 'unknown', taxPlan: 'plan', debtStrategy: 'balanced', debtKinds: ['card'], saveTarget: 'p10', retirement: 'employer', investing: 'not_now', zakatMode: 'no',
  goalKind: 'vacation', houseScope: 'down_payment', educationFor: 'me', goalTiming: 'by_date', housingChange: 'stable', goalAdjust: 'keep', goalVsSafety: 'balanced',
  goalTarget: 20000, cardBalance: 5000, cardMin: 500, loanBalance: 20000, loanMin: 1000, bnplMonthly: 500, familyOwed: 5000, studentBalance: 10000, taxOwed: 2000,
  carPayment: 1000, mortgagePayment: 4000, supportAmount: 1000, familyContributionAmount: 1000, goalMonthly: 1000, goal2Target: 10000, extraIncome: 1000,
}
function fallback(x: FlowNode, s: FlowState): FlowValue {
  if (x.id in FALLBACK) return FALLBACK[x.id]
  const d = defaultFor(x, s)
  if (d !== undefined) return d
  if (x.control === 'chips') return x.opts?.[0] ?? ''
  if (x.control === 'toggle') return false
  if (x.control === 'amount') return 0
  return []
}

// ---------------------------------------------------------------- controls
const roomy = (x: FlowNode) => (x.opts?.length ?? 0) > 6
function controlOf(page: Page, x: FlowNode): Locator {
  const m = main(page)
  switch (x.control) {
    case 'confirm': return m.getByRole('radiogroup', { name: CONFIRM_NAME[x.id] })
    case 'chips': return m.getByRole(roomy(x) ? 'group' : 'radiogroup', { name: x.q, exact: true })
    case 'multi': return m.getByRole('group', { name: x.q, exact: true })
    case 'toggle': return m.getByRole('radiogroup', { name: x.q, exact: true })
    case 'amount': return m.getByRole('textbox', { name: x.q, exact: true })
    case 'slider': return m.getByRole('slider', { name: x.q, exact: true })
    case 'stepper': return stepper(page)
    default: throw new Error(`no control for ${x.id}`)
  }
}
/** The one stepper on a screen (its +/- buttons carry no question name, UI-03). */
export const stepper = (page: Page) =>
  main(page).locator('div').filter({ has: page.getByRole('button', { name: 'Less', exact: true }) }).filter({ has: page.getByRole('button', { name: 'More', exact: true }) }).last()
export const stepperValue = async (page: Page) => parseInt(((await stepper(page).locator(':scope > span').first().textContent()) ?? '').trim(), 10)

export async function setControl(page: Page, x: FlowNode, v: FlowValue) {
  const c = controlOf(page, x)
  await expect(c, `control for ${x.id}`).toBeVisible()
  switch (x.control) {
    case 'confirm':
      if (v === false) await c.getByRole('radio', { name: 'Not right', exact: true }).click()
      return
    case 'chips':
      await c.getByRole(roomy(x) ? 'button' : 'radio', { name: optLabel(x.id, String(v)), exact: true }).click()
      return
    case 'multi':
      for (const o of v as string[]) await c.getByRole(roomy(x) ? 'button' : 'checkbox', { name: optLabel(x.id, o), exact: true }).click()
      return
    case 'toggle':
      await c.getByRole('radio', { name: v === true ? 'Yes' : 'No', exact: true }).click()
      return
    case 'amount':
      await c.fill(String(v))
      await blur(page)
      return
    case 'stepper': {
      const want = Math.min(x.max ?? Infinity, Math.max(x.min ?? 0, Number(v)))
      for (let k = 0; k < 250; k++) {
        const cur = await stepperValue(page)
        if (cur === want) break
        await c.getByRole('button', { name: cur < want ? 'More' : 'Less', exact: true }).click()
      }
      await expect.poll(() => stepperValue(page), { message: `stepper ${x.id}` }).toBe(want)
      return
    }
    case 'slider': {
      const step = x.id === 'securityLean' ? 5 : 1
      await c.focus()
      await c.press('Home')
      for (let k = (x.min ?? 0); k < Number(v); k += step) await c.press('ArrowRight')
      await expect(c).toHaveValue(String(v))
      return
    }
  }
}

// ---------------------------------------------------------------- the walker
export const reviewCta = (page: Page) => main(page).getByRole('button', { name: /^(Check \d+ flagged|Activate plan)$/ })
export const activateBtn = (page: Page) => main(page).getByRole('button', { name: 'Activate plan', exact: true })

export interface Screen { head: string; heading: string; ids: string[] }
export interface Walk { screens: Screen[]; heads: string[]; end: 'review' | 'stopped' | 'buildNow' | 'building' | 'limit'; last: FlowState | null }
export interface WalkOpts {
  /** Return before answering the screen whose head matches. */
  stopBefore?: (head: FlowNode, s: FlowState) => boolean
  /** Tap "Good enough, build now" as soon as it shows (`last` is then the state it was tapped on). */
  buildNow?: boolean
  /** Return as soon as the last card is answered and the build has started (the Building screen), instead of waiting for the review. */
  untilBuilding?: boolean
  max?: number
  /** Budget for one transition, including a build (30 s AI timeout plus the save). */
  timeout?: number
}

/** Waits for the next question screen (returns its state and head) or the review (returns null). */
async function nextScreen(page: Page, timeout: number): Promise<{ s: FlowState; head: FlowNode } | null> {
  const found: { at: { s: FlowState; head: FlowNode } | null; review: boolean } = { at: null, review: false }
  await expect
    .poll(async () => {
      if (await reviewCta(page).isVisible().catch(() => false)) { found.review = true; return true }
      const s = await draftState(page)
      const head = s ? nextQuestion(s) : undefined
      // No draft yet, a build in progress, or a conflict to settle: keep waiting. The heading proves the screen matches the draft.
      if (!s || !head || s.pending) return false
      // The card's title is its first field, which can be a group sibling shown before the head (ScreenStep.tsx:55).
      const first = screenNodes(s, head, {}, [])[0] ?? head
      if (!headingFor(first, s).test(await heading(page))) return false
      found.at = { s, head }
      return true
    }, { timeout, intervals: [250, 500, 1000], message: 'next Studio screen or the review' })
    .toBe(true)
  return found.review ? null : found.at
}

/**
 * Answers screen after screen from `answers` (question id -> value or 'skip'), with a valid fallback for anything the persona
 * leaves out, until the review shows. Every field on a screen is answered in the order the app reveals it.
 */
export async function walk(page: Page, answers: Answers, o: WalkOpts = {}): Promise<Walk> {
  const screens: Screen[] = []
  const timeout = o.timeout ?? 80_000
  let last: FlowState | null = null
  for (let i = 0; i < (o.max ?? 60); i++) {
    const at = await nextScreen(page, timeout)
    if (!at) return { screens, heads: screens.map((x) => x.head), end: 'review', last }
    const { s, head } = at
    last = s
    if (o.stopBefore?.(head, s)) return { screens, heads: screens.map((x) => x.head), end: 'stopped', last }
    const values: Record<string, FlowValue> = {}
    const skips: string[] = []
    const ids: string[] = []
    for (let k = 0; k < 20; k++) {
      const nodes = screenNodes(s, head, values, skips)
      const x = nodes.find((n) => !ids.includes(n.id))
      if (!x) break
      ids.push(x.id)
      const want = x.id in answers ? answers[x.id] : undefined
      if (want === 'skip' && x.skippable) {
        const index = nodes.filter((n) => n.skippable).indexOf(x)
        await main(page).getByRole('button', { name: 'Not sure, let Buddgy estimate', exact: true }).nth(index).click()
        skips.push(x.id)
        continue
      }
      const v = want === undefined || want === 'skip' ? fallback(x, s) : want
      const shown = defaultFor(x, s)
      if (!(x.control === 'stepper' || x.control === 'slider') || JSON.stringify(shown) !== JSON.stringify(v)) await setControl(page, x, v)
      values[x.id] = v
    }
    screens.push({ head: head.id, heading: await heading(page), ids })
    const before = stateKey(s)
    await cta(page).click()
    await expect.poll(async () => stateKey(await draftState(page)) !== before, { timeout, message: `screen ${head.id} saved` }).toBe(true)
    const after = await draftState(page)
    const done = (end: Walk['end']): Walk => ({ screens, heads: screens.map((x) => x.head), end, last: after })
    if (o.untilBuilding && !after) throw new Error('walk untilBuilding: the build already finished and cleared the draft; hold it with ai.build = "hang"')
    if (o.untilBuilding && after && !nextQuestion(after)) {
      await expect(buildingHeading(page)).toBeVisible()
      return done('building')
    }
    if (o.buildNow && after && nextQuestion(after) && (await buildNowBtn(page).isVisible().catch(() => false))) {
      await buildNowBtn(page).click()
      await waitReview(page, timeout)
      return done('buildNow')
    }
  }
  return { screens, heads: screens.map((x) => x.head), end: 'limit', last }
}

export async function waitReview(page: Page, timeout = 80_000) {
  await expect(reviewCta(page)).toBeVisible({ timeout })
}

/** Review: "Check N flagged", then "Looks right" on each flagged segment, until the overview shows "Activate plan". */
export async function checkAllFlagged(page: Page) {
  const looks = main(page).getByRole('button', { name: 'Looks right', exact: true })
  const flagged = main(page).getByRole('button', { name: /^Check \d+ flagged$/ })
  for (let i = 0; i < 10; i++) {
    const seen: { which: 'looks' | 'flagged' | 'activate' | null } = { which: null }
    await expect
      .poll(async () => {
        seen.which = (await looks.isVisible().catch(() => false)) ? 'looks' : (await flagged.isVisible().catch(() => false)) ? 'flagged' : (await activateBtn(page).isVisible().catch(() => false)) ? 'activate' : null
        return seen.which
      }, { timeout: 20_000, message: 'review step' })
      .not.toBeNull()
    if (seen.which === 'activate') return
    await (seen.which === 'looks' ? looks : flagged).click()
  }
  await expect(activateBtn(page)).toBeVisible()
}

// ---------------------------------------------------------------- plans, lines, persona record
export interface PlanLine { block: string; name: string; amount: number; confidence: string | null; link: string }
export async function latestPlan(page: Page): Promise<any> {
  return localWait(page, (s) => [...(s.budgetPlans ?? [])].sort((a: any, b: any) => String(a.createdAt).localeCompare(String(b.createdAt))).at(-1), 30_000)
}
export async function planLines(page: Page): Promise<PlanLine[]> {
  const plan = await latestPlan(page)
  return (plan.categories ?? []).map((c: any) => ({ block: c.block ?? 'everyday', name: c.name, amount: c.amount, confidence: c.confidence ?? null, link: c.linkType ?? 'none' }))
}
export const lineNamed = (lines: PlanLine[], re: RegExp, block?: string) => lines.find((l) => re.test(l.name) && (!block || l.block === block))

/**
 * The income the plan is measured against, as the app holds it: the plan's incomeOverride, else the live recurring income
 * sources (blocks.ts planIncome), plus the income the engine sized the draft on when the build call is known. R4 logged the
 * persona's constant here, which hid that EG2-mixed was planned on the onboarding income (lead-verification ENG-23 note).
 */
async function planIncomeOf(page: Page, plan: any, ai?: AiMode): Promise<{ income: number; tracked: number; override: number | null; engine: number | null; base: string | null }> {
  const s = await localState(page)
  const live = (s?.incomeSources ?? []).filter((i: any) => !i.deletedAt && i.isRecurring !== false)
  const tracked = live.reduce((t: number, i: any) => t + (Number(i.amount) || 0), 0)
  const override = typeof plan.incomeOverride === 'number' ? plan.incomeOverride : null
  const sent = ai ? (callsOf(ai, 'build').at(-1)?.body.draft as any) : undefined
  const engine = typeof sent?.income === 'number' ? sent.income : null
  return { income: override ?? tracked, tracked, override, engine, base: s?.settings?.baseCurrency ?? null }
}

/** Logs the plan the Studio built for one persona (QA_STUDIO_PERSONA {json}) for the market comparison, and returns its lines. */
export async function recordPersona(page: Page, persona: Persona | string, tag = '', ai?: AiMode): Promise<PlanLine[]> {
  const plan = await latestPlan(page)
  const lines = await planLines(page)
  const pr = typeof persona === 'string' ? null : persona
  const inc = await planIncomeOf(page, plan, ai)
  const out = {
    persona: pr?.key ?? persona, tag, who: pr?.who ?? null, market: pr?.market ?? null, currency: inc.base ?? pr?.currency ?? null,
    income: inc.income, incomeTracked: inc.tracked, incomeOverride: inc.override, incomeEngine: inc.engine, personaIncome: pr?.income ?? null,
    intent: plan.intent ?? null, origin: plan.origin ?? null, status: plan.status ?? null, total: lines.reduce((t, l) => t + l.amount, 0), lines,
  }
  console.log('QA_STUDIO_PERSONA ' + JSON.stringify(out))
  test.info().annotations.push({ type: 'persona', description: `${out.persona}${tag ? ` ${tag}` : ''}: income ${out.income} (persona ${out.personaIncome ?? '-'}), ${lines.length} lines, total ${out.total}` })
  return lines
}

/** Server plans for the synthetic user: ids and status only. */
export const serverPlans = (userId: string, ok: (r: { id: string; status: string }[]) => boolean = () => true, timeout?: number) =>
  serverRows<{ id: string; status: string }>('budget_plans', userId, 'select=id,status&deleted_at=is.null', ok, timeout)
export const serverCount = async (table: string, userId: string, extra = 'deleted_at=is.null') => (await rows(table, userId, `select=id${extra ? `&${extra}` : ''}`)).length

/** Pins today's behaviour of a defect proved by code: the caller asserts it normally; this records why it is a known bug. */
export const knownBug = (id: string, why: string) => test.info().annotations.push({ type: 'known-bug', description: `${id}: ${why}` })
export const note = (type: string, description: string) => test.info().annotations.push({ type, description })

/** Every field answered or skipped on any card of the walk (heads and the siblings on their cards). */
export const asked = (w: Walk) => w.screens.flatMap((x) => x.ids)
export const firstAfterIncome =(heads: string[]) => heads.find((id) => !['found', 'income'].includes(NODE.get(id)?.mod ?? ''))
export const NOT_SURE = 'Not sure, let Buddgy estimate'
export { localState }
