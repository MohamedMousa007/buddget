// Starting states shaped like the app's own records, as `selectPlannerRecords` reads them from the store (ported from
// simulation/data/app-records.js). This is what the onboarding tour leaves behind (document 24, section 2). Invented
// people; no figure comes from a real user. The tour writes `onboarding.tour` (stop ids as on the onboarding stack:
// `subs`, not `subscriptions`) and `onboarding.incomeVaries`, which replaces the prototype's `incomeAverage`.
// A fixture person is the records plus `builder`: what the builder holds with no record (S3 moves it to planner_answers).
import { APP_SOURCE, ACCOUNT_TYPES, CARD_TYPES, incomeOf, accountOf, savingsOf, holdingOf, lentOf, cardOf, debtOf, goalOf, subscriptionOf } from '../profile/fromStore'
import type { BuilderState, PlannerRecords, ProfileRecord, TourStop, TourStopStatus } from '../profile/fromStore'
import { stable } from '../money'
import type { Loose } from '../types'

export type AppPerson = PlannerRecords & { builder?: BuilderState }

export const AT = '2026-12-01'
const tour = (status: { [K in TourStop]?: TourStopStatus }) => ({ status })
const profile = (country: string, currency: string, fp: NonNullable<ProfileRecord['financialProfile']> = {}): ProfileRecord => ({ country, currency, financialProfile: fp })

/** A. The full tour: the onboarding v5 persona (BUILD_PLAN_V5 section 5). Every stop done; Budget not yet. */
export const MOHAMED: AppPerson = {
  id: 'mohamed',
  profile: profile('EG', 'EGP', { onboarding: { tour: tour({ flow: 'done', accounts: 'done', sms: 'done', income: 'done', subs: 'done', savings: 'done', debts: 'done', goals: 'done' }) } }),
  paymentMethods: [
    { id: 'pm.cib', name: 'CIB Current', type: 'bank_account', currency: 'EGP', balance: 44199 },
    { id: 'pm.cib.debit', name: 'CIB debit card', type: 'debit_card', currency: 'EGP', parentId: 'pm.cib' },
  ],
  incomeSources: [{ id: 'inc.salary', name: 'Salary', amount: 32000, currency: 'EGP', recurringFrequency: 'monthly', dayOfMonth: 25, nextPayday: '2026-12-24', paymentMethodId: 'pm.cib' }],
  subscriptions: [{ id: 'sub.netflix', name: 'Netflix', amount: 165, currency: 'EGP', billingCycle: 'monthly', status: 'active' }],
  savingsAccounts: [{ id: 'sav.emergency', name: 'Emergency', currency: 'EGP', currentBalance: 15000, heldInPaymentMethodId: 'pm.cib' }],
  holdings: [],
  debts: [
    { id: 'debt.valu', name: 'valU', debtType: 'installment', direction: 'i_owe', installmentProviderName: 'valU', currency: 'EGP', balance: 12000, installmentAmount: 1000, installmentFrequency: 'monthly' },
    { id: 'debt.ahmed', name: 'Ahmed', debtType: 'personal', direction: 'they_owe', personName: 'Ahmed', currency: 'EGP', balance: 2000 },
  ],
  goals: [{ id: 'goal.dahab', name: 'Dahab trip', targetAmount: 15000, currency: 'EGP', targetDate: '2027-07-01', monthlyContribution: 2143, manualCurrentAmount: 0, priority: 1 }],
}

/** B. Mixed: some stops `none`, some skipped. Savings says none but a gold record exists (a record beats a status). */
export const RANA: AppPerson = {
  id: 'rana',
  profile: profile('EG', 'EGP', { incomeStability: 'variable', onboarding: { incomeVaries: { kind: 'varies', average: 14000 }, tour: tour({ flow: 'done', accounts: 'done', sms: 'skipped', income: 'none', subs: 'skipped', savings: 'none', debts: 'none', goals: 'skipped' }) } }),
  paymentMethods: [{ id: 'pm.nbe', name: 'NBE account', type: 'bank_account', currency: 'EGP', balance: 12500 }, { id: 'pm.cash', name: 'Cash', type: 'cash', currency: 'EGP', balance: 800 }],
  incomeSources: [], subscriptions: [], savingsAccounts: [],
  holdings: [{ id: 'hold.gold', assetType: 'gold', name: 'Gold', quantity: 20, karat: 21, currency: 'EGP' }],
  debts: [], goals: [],
}

/** C. No tour ("I'll explore on my own"): the profile and nothing else. */
export const OMAR: AppPerson = {
  id: 'omar',
  profile: profile('EG', 'EGP', { onboarding: { tour: { status: {} } } }),
  paymentMethods: [], incomeSources: [], subscriptions: [], savingsAccounts: [], holdings: [], debts: [], goals: [],
}

/** D. An older user: records from before the tour, answers from the old onboarding, no tour status at all. */
export const SAMIR: AppPerson = {
  id: 'samir',
  profile: profile('EG', 'EGP', { housing: 'rent', dependents: 2, hasCar: false }),
  paymentMethods: [
    { id: 'pm.qnb', name: 'QNB account', type: 'bank_account', currency: 'EGP', balance: 21000 },
    { id: 'pm.qnb.visa', name: 'QNB Visa', type: 'credit_card', currency: 'EGP', parentId: 'pm.qnb' },
  ],
  incomeSources: [{ id: 'inc.salary', name: 'Salary', amount: 26000, currency: 'EGP', recurringFrequency: 'monthly', dayOfMonth: 1, nextPayday: '2027-01-01', paymentMethodId: 'pm.qnb' }],
  subscriptions: [{ id: 'sub.anghami', name: 'Anghami', amount: 70, currency: 'EGP', billingCycle: 'monthly', billingDay: 14, status: 'active' }],
  savingsAccounts: [], holdings: [],
  debts: [
    { id: 'debt.visa', name: 'QNB Visa', debtType: 'credit_card', direction: 'i_owe', linkedPaymentMethodId: 'pm.qnb.visa', currency: 'EGP', balance: 9000, creditLimit: 40000, paymentDueDay: 20 },
    { id: 'debt.car', name: 'Car instalment', debtType: 'installment', direction: 'i_owe', installmentProviderName: 'Car finance', currency: 'EGP', balance: 54000, installmentAmount: 3000, installmentFrequency: 'monthly', paymentDueDay: 5, installmentCount: 18 },
  ],
  goals: [],
}

export const STARTS = { mohamed: MOHAMED, rana: RANA, omar: OMAR, samir: SAMIR }

// ---- the earlier invented people, converted to app-shaped records ----
// Their starting profile (taps plus their recorded words) is written as app records: each engine record becomes the
// app record of its kind, and every field the record cannot hold stays on it under `planner` (the fields its sheet
// would add). fromStore(appFromProfile(p)) gives p back; ADAPT-ONE-PATH proves it for every person.
const KARAT: Record<number, number> = { 999: 24, 916: 22, 875: 21, 750: 18 }
const same = (a: unknown, b: unknown) => stable(a) === stable(b)
/** The fields of `engine` that `derived` (the adapter's reading of the app record) does not reproduce. */
function plannerFor(engine: Loose, derived: Loose) {
  const planner: Loose = {}
  for (const [k, v] of Object.entries(engine)) if (!same(v, derived[k])) planner[k] = v
  const drop = Object.keys(derived).filter((k) => !(k in engine))
  if (drop.length) planner.$drop = drop
  return Object.keys(planner).length ? planner : undefined
}
const amt = (v: Loose) => (v && v.amt !== undefined ? v.amt : undefined)
const clean = (r: Loose) => { for (const k of Object.keys(r)) if (r[k] === undefined) delete r[k]; return r }
const PROV = APP_SOURCE(AT)
const CYC: Record<string, string> = { monthly: 'monthly', annual: 'yearly', quarterly: 'quarterly', weekly: 'weekly' }
const KIND_TO_APP: Record<string, string> = { installment: 'installment', family: 'personal', friend: 'personal', bank_loan: 'general' }
const pad = (n: number) => String(n).padStart(2, '0')
type Kind = 'incomeSources' | 'paymentMethods' | 'savingsAccounts' | 'holdings' | 'debts' | 'goals' | 'subscriptions'

/** The adapter's reading of one app record (the engine record it gives, before `planner`). */
export function readRecord(kind: Kind, r: Loose): Loose {
  if (kind === 'incomeSources') return incomeOf(r, PROV)
  if (kind === 'paymentMethods') return CARD_TYPES[r.type as keyof typeof CARD_TYPES] ? cardOf(r, null, PROV) : accountOf(r, [], PROV)
  if (kind === 'savingsAccounts') return savingsOf(r, PROV)
  if (kind === 'holdings') return holdingOf(r, PROV)
  if (kind === 'debts') return r.direction === 'they_owe' ? lentOf(r, PROV) : debtOf(r, PROV)
  if (kind === 'goals') return goalOf(r, PROV)
  return subscriptionOf(r, PROV)
}

/** The app record an engine record belongs in, by its kind (its app fields only), or null when the app has none. */
export function appRecordOf(domain: string, e: Loose, planCur: string): { kind: Kind; rec: Loose } | null {
  if (domain === 'incomes') {
    const c = e.cadence ?? {}
    return { kind: 'incomeSources', rec: clean({ id: e.id, name: e.label, amount: amt(e.value), currency: e.value?.cur, irregular: c.type === 'irregular' || undefined, recurringFrequency: ['weekly', 'biweekly'].includes(c.type) ? c.type : 'monthly', dayOfMonth: c.day, paydayDays: c.type === 'semimonthly' ? c.days : undefined, nextPayday: c.anchor ?? c.next, ...(e.accountId ? { paymentMethodId: e.accountId } : {}) }) }
  }
  if (domain === 'accounts') {
    const pmType = Object.entries(ACCOUNT_TYPES).find(([, v]) => v === e.type)?.[0]
    if (e.role === 'spending' && pmType && e.balance?.amt !== undefined) return { kind: 'paymentMethods', rec: { id: e.id, name: e.label, type: pmType, currency: e.balance.cur, balance: e.balance.amt } }
    if (e.role === 'savings' && e.balance?.amt !== undefined) return { kind: 'savingsAccounts', rec: { id: e.id, name: e.label, currency: e.balance.cur, currentBalance: e.balance.amt, ...(e.maturesOn ? { maturityDate: e.maturesOn } : {}) } }
    if (e.type === 'gold' && e.balance?.mg !== undefined) return { kind: 'holdings', rec: { id: e.id, assetType: 'gold', name: e.label, quantity: e.balance.mg / 1000, karat: KARAT[e.balance.purity] ?? 21 } }
    if (e.type === 'receivable' && e.balance?.amt !== undefined) return { kind: 'debts', rec: { id: e.id, name: e.label, debtType: 'personal', direction: 'they_owe', currency: e.balance.cur, balance: e.balance.amt } }
    return null
  }
  if (domain === 'cards') return { kind: 'paymentMethods', rec: { id: e.id, name: e.label, type: Object.entries(CARD_TYPES).find(([, v]) => v === e.type)?.[0] ?? 'debit_card', currency: planCur, ...(e.accountId ? { parentId: e.accountId } : {}) } }
  if (domain === 'debts') {
    if (!KIND_TO_APP[e.kind]) return null
    return { kind: 'debts', rec: { id: e.id, name: e.label ?? e.creditor, creditor: e.creditor, debtType: KIND_TO_APP[e.kind], ...(['family', 'friend'].includes(e.kind) ? { relationship: e.kind } : {}), direction: 'i_owe', currency: e.value?.cur ?? e.payment?.cur ?? planCur, ...(amt(e.value) !== undefined ? { balance: amt(e.value) } : {}), ...(amt(e.payment) !== undefined ? { installmentAmount: amt(e.payment), installmentFrequency: 'monthly' } : {}), ...(e.cadence?.type === 'monthly' && e.cadence.day ? { paymentDueDay: e.cadence.day } : {}), ...(e.remaining != null ? { installmentCount: e.remaining } : {}) } }
  }
  if (domain === 'goals') return { kind: 'goals', rec: { id: e.id, name: e.label, currency: e.target?.cur ?? planCur, targetAmount: amt(e.target) ?? null, targetDate: e.deadline ?? null, monthlyContribution: amt(e.monthly) ?? null, ...(amt(e.saved) !== undefined ? { manualCurrentAmount: amt(e.saved) } : {}), ...(e.priority != null ? { priority: e.priority } : {}) } }
  if (domain === 'spend') {
    if (e.cat !== 'subscriptions.item' || !CYC[e.cadence?.type] || e.value?.amt === undefined) return null
    // The store holds a yearly subscription's month in its next billing date (there is no billing month).
    const next = e.cadence.anchor ?? (e.cadence.type === 'annual' ? `2027-${pad(e.cadence.month)}-${pad(e.cadence.day ?? 1)}` : undefined)
    return { kind: 'subscriptions', rec: { id: e.id, name: e.label ?? 'Subscription', amount: e.value.amt, currency: e.value.cur, billingCycle: CYC[e.cadence.type], ...(e.cadence.day ? { billingDay: e.cadence.day } : {}), ...(next ? { nextBillingDate: next } : {}), status: 'active' } }
  }
  return null
}

/**
 * The app record that reads back as exactly `e` (rule 6: a record's sheet writes the record): the app's own fields
 * from `e`, laid over what the record already holds (`old`), and `planner` for what the record has no field for.
 */
export function writeRecord(kind: Kind, old: Loose, e: Loose, planCur: string, domain: string) {
  const x = appRecordOf(domain, e, planCur)
  const merged = { ...(old ?? {}), ...(x?.rec ?? {}) }
  delete merged.planner
  const planner = plannerFor(e, readRecord(kind, merged))
  return planner ? { ...merged, planner } : merged
}

export function appFromProfile(p: Loose, fp: NonNullable<ProfileRecord['financialProfile']> = {}): AppPerson {
  const app: Loose = { id: p.id, profile: profile(p.country, p.planCur, fp), paymentMethods: [], incomeSources: [], subscriptions: [], savingsAccounts: [], holdings: [], debts: [], goals: [] }
  const rest = { ...p }
  for (const k of ['id', 'country', 'planCur', 'incomes', 'accounts', 'cards', 'debts', 'goals', 'spend']) delete rest[k]
  const extra: Loose = { accounts: [], debts: [], goals: [], spend: [] }
  for (const domain of ['incomes', 'accounts', 'cards', 'debts', 'goals', 'spend']) {
    for (const e of p[domain] ?? []) {
      const x = appRecordOf(domain, e, p.planCur)
      if (x) app[x.kind].push(writeRecord(x.kind, null, e, p.planCur, domain))
      else extra[domain].push(e)
    }
  }
  // Everything with no record in the app (housing, household, costs, yearly costs, circles, preferences, open cards)
  // is a builder answer.
  const planner = { ...rest }
  const empty = ['incomes', 'accounts', 'cards', 'debts', 'goals', 'spend'].filter((k) => Array.isArray(p[k]) && !p[k].length)
  if (stable(empty) !== stable(['incomes', 'accounts'].filter((k) => empty.includes(k)))) planner.$empty = empty
  for (const [k, v] of Object.entries<Loose>(extra)) if (v.length) planner[k] = v
  app.builder = { planner }
  return app
}
