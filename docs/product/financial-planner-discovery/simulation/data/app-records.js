// Starting states shaped like the app's own records (src/lib/store/types.ts on main: PaymentMethod, IncomeSource,
// Subscription, SavingsAccount, InvestmentHolding, Debt, Goal, UserProfile.financialProfile). This is what the
// onboarding tour leaves behind (document 24, section 2). Invented people; no figure comes from a real user.
// Prototype-only fields, named for what the real record holds: `balance` on an account and on a debt (the app derives
// both from transactions), `nextPayday` on an income source (the payday the app snapped to a working day),
// `value` and `priceDate` on a holding (the app's price table), `expectedBy` on money lent, `incomeAverage` on the
// profile (the tour's optional monthly average for irregular income), and `onboarding.tour`.
import { APP_SOURCE, ACCOUNT_TYPES, CARD_TYPES, incomeOf, accountOf, savingsOf, holdingOf, lentOf, cardOf, debtOf, goalOf, subscriptionOf } from '../adapter/fromApp.js'
import { stable } from '../engine/money.js'

export const AT = '2026-12-01'
const tour = (status, stop = 'budget') => ({ stop, paused: false, status })
const profile = (country, currency, secondaryCurrency, fp = {}) => ({ country, currency, secondaryCurrency, financialProfile: { budgetProfile: {}, ...fp } })

/** A. The full tour: the onboarding v5 persona (BUILD_PLAN_V5 section 5). Every stop done; Budget not yet. */
export const MOHAMED = {
  id: 'mohamed',
  profile: profile('EG', 'EGP', 'USD', { onboarding: { v: 1, tour: tour({ flow: 'done', accounts: 'done', sms: 'done', income: 'done', subscriptions: 'done', savings: 'done', debts: 'done', goals: 'done' }) } }),
  paymentMethods: [
    { id: 'pm.cib', name: 'CIB Current', type: 'bank_account', currency: 'EGP', balance: 44199, isDefault: true },
    { id: 'pm.cib.debit', name: 'CIB debit card', type: 'debit_card', currency: 'EGP', parentId: 'pm.cib', isDefault: false },
  ],
  incomeSources: [{ id: 'inc.salary', name: 'Salary', sourceType: 'salary', amount: 32000, currency: 'EGP', isRecurring: true, recurringFrequency: 'monthly', dayOfMonth: 25, nextPayday: '2026-12-24', paymentMethodId: 'pm.cib', effectiveStart: '2026-12-01' }],
  subscriptions: [{ id: 'sub.netflix', name: 'Netflix', amount: 165, currency: 'EGP', billingCycle: 'monthly', status: 'active' }],
  savingsAccounts: [{ id: 'sav.emergency', name: 'Emergency', category: 'savings', type: 'vault', currency: 'EGP', currentBalance: 15000, heldInPaymentMethodId: 'pm.cib', isEmergencyCover: true }],
  holdings: [],
  debts: [
    { id: 'debt.valu', name: 'valU', debtType: 'installment', direction: 'i_owe', installmentProvider: 'other', installmentProviderName: 'valU', currency: 'EGP', balance: 12000, installmentAmount: 1000, installmentFrequency: 'monthly' },
    { id: 'debt.ahmed', name: 'Ahmed', debtType: 'personal', direction: 'they_owe', personName: 'Ahmed', currency: 'EGP', balance: 2000 },
  ],
  goals: [{ id: 'goal.dahab', name: 'Dahab trip', category: 'vacation', targetAmount: 15000, currency: 'EGP', targetDate: '2027-07-01', monthlyContribution: 2143, manualCurrentAmount: 0, priority: 1, status: 'active' }],
}

/** B. Mixed: some stops `none`, some skipped. Savings says none but a gold record exists (a record beats a status). */
export const RANA = {
  id: 'rana',
  profile: profile('EG', 'EGP', null, { incomeStability: 'variable', incomeAverage: 14000, onboarding: { v: 1, tour: tour({ flow: 'done', accounts: 'done', sms: 'skipped', income: 'none', subscriptions: 'skipped', savings: 'none', debts: 'none', goals: 'skipped' }, 'goals') } }),
  paymentMethods: [{ id: 'pm.nbe', name: 'NBE account', type: 'bank_account', currency: 'EGP', balance: 12500, isDefault: true }, { id: 'pm.cash', name: 'Cash', type: 'cash', currency: 'EGP', balance: 800, isDefault: false }],
  incomeSources: [], subscriptions: [], savingsAccounts: [],
  holdings: [{ id: 'hold.gold', assetType: 'gold', name: 'Gold', quantity: 20, karat: 21, goldUnit: 'grams', currency: 'EGP' }],
  debts: [], goals: [],
}

/** C. No tour ("I'll explore on my own"): the profile and nothing else. */
export const OMAR = {
  id: 'omar',
  profile: profile('EG', 'EGP', null, { onboarding: { v: 1, tour: { stop: null, paused: true, status: {} } } }),
  paymentMethods: [], incomeSources: [], subscriptions: [], savingsAccounts: [], holdings: [], debts: [], goals: [],
}

/** D. An older user: records from before the tour, answers from the old onboarding, no tour status at all. */
export const SAMIR = {
  id: 'samir',
  profile: profile('EG', 'EGP', null, { housing: 'rent', dependents: 2, hasCar: false }),
  paymentMethods: [
    { id: 'pm.qnb', name: 'QNB account', type: 'bank_account', currency: 'EGP', balance: 21000, isDefault: true },
    { id: 'pm.qnb.visa', name: 'QNB Visa', type: 'credit_card', currency: 'EGP', parentId: 'pm.qnb', isDefault: false },
  ],
  incomeSources: [{ id: 'inc.salary', name: 'Salary', sourceType: 'salary', amount: 26000, currency: 'EGP', isRecurring: true, recurringFrequency: 'monthly', dayOfMonth: 1, nextPayday: '2027-01-01', paymentMethodId: 'pm.qnb', effectiveStart: '2025-03-01' }],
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
// would add). fromApp(appFromProfile(p)) gives p back; check.mjs proves it for every person.
const KARAT = { 999: 24, 916: 22, 875: 21, 750: 18 }
const same = (a, b) => stable(a) === stable(b)
/** The fields of `engine` that `derived` (the adapter's reading of the app record) does not reproduce. */
function plannerFor(engine, derived) {
  const planner = {}
  for (const [k, v] of Object.entries(engine)) if (!same(v, derived[k])) planner[k] = v
  const drop = Object.keys(derived).filter((k) => !(k in engine))
  if (drop.length) planner.$drop = drop
  return Object.keys(planner).length ? planner : undefined
}
const amt = (v) => (v && v.amt !== undefined ? v.amt : undefined)
const clean = (r) => { for (const k of Object.keys(r)) if (r[k] === undefined) delete r[k]; return r }
const PROV = APP_SOURCE(AT)
const CYC = { monthly: 'monthly', annual: 'yearly', quarterly: 'quarterly', weekly: 'weekly' }
const KIND_TO_APP = { installment: 'installment', family: 'personal', friend: 'personal', bank_loan: 'general' }

/** The adapter's reading of one app record (the engine record it gives, before `planner`). */
export function readRecord(kind, r) {
  if (kind === 'incomeSources') return incomeOf(r, PROV)
  if (kind === 'paymentMethods') return CARD_TYPES[r.type] ? cardOf(r, null, PROV) : accountOf(r, [], PROV)
  if (kind === 'savingsAccounts') return savingsOf(r, PROV)
  if (kind === 'holdings') return holdingOf(r, PROV)
  if (kind === 'debts') return r.direction === 'they_owe' ? lentOf(r, PROV) : debtOf(r, PROV)
  if (kind === 'goals') return goalOf(r, PROV)
  return subscriptionOf(r, PROV)
}

/** The app record an engine record belongs in, by its kind (its app fields only), or null when the app has none. */
export function appRecordOf(domain, e, planCur) {
  if (domain === 'incomes') {
    const c = e.cadence ?? {}
    return { kind: 'incomeSources', rec: clean({ id: e.id, name: e.label, amount: amt(e.value), currency: e.value?.cur, isRecurring: c.type !== 'irregular', irregular: c.type === 'irregular' || undefined, recurringFrequency: ['weekly', 'biweekly'].includes(c.type) ? c.type : 'monthly', dayOfMonth: c.day, paydayDays: c.type === 'semimonthly' ? c.days : undefined, nextPayday: c.anchor ?? c.next, ...(e.accountId ? { paymentMethodId: e.accountId } : {}) }) }
  }
  if (domain === 'accounts') {
    const pmType = Object.entries(ACCOUNT_TYPES).find(([, v]) => v === e.type)?.[0]
    if (e.role === 'spending' && pmType && e.balance?.amt !== undefined) return { kind: 'paymentMethods', rec: { id: e.id, name: e.label, type: pmType, currency: e.balance.cur, balance: e.balance.amt, isDefault: false } }
    if (e.role === 'savings' && e.balance?.amt !== undefined) return { kind: 'savingsAccounts', rec: { id: e.id, name: e.label, category: 'savings', type: 'bank', currency: e.balance.cur, currentBalance: e.balance.amt, ...(e.maturesOn ? { maturityDate: e.maturesOn } : {}) } }
    if (e.type === 'gold' && e.balance?.mg !== undefined) return { kind: 'holdings', rec: { id: e.id, assetType: 'gold', name: e.label, quantity: e.balance.mg / 1000, karat: KARAT[e.balance.purity] ?? 21, goldUnit: 'grams' } }
    if (e.type === 'receivable' && e.balance?.amt !== undefined) return { kind: 'debts', rec: { id: e.id, name: e.label, debtType: 'personal', direction: 'they_owe', currency: e.balance.cur, balance: e.balance.amt } }
    return null
  }
  if (domain === 'cards') return { kind: 'paymentMethods', rec: { id: e.id, name: e.label, type: Object.entries(CARD_TYPES).find(([, v]) => v === e.type)?.[0] ?? 'debit_card', currency: planCur, ...(e.accountId ? { parentId: e.accountId } : {}), isDefault: false } }
  if (domain === 'debts') {
    if (!KIND_TO_APP[e.kind]) return null
    return { kind: 'debts', rec: { id: e.id, name: e.label ?? e.creditor, creditor: e.creditor, debtType: KIND_TO_APP[e.kind], ...(['family', 'friend'].includes(e.kind) ? { relationship: e.kind } : {}), direction: 'i_owe', currency: e.value?.cur ?? e.payment?.cur ?? planCur, ...(amt(e.value) !== undefined ? { balance: amt(e.value) } : {}), ...(amt(e.payment) !== undefined ? { installmentAmount: amt(e.payment), installmentFrequency: 'monthly' } : {}), ...(e.cadence?.type === 'monthly' && e.cadence.day ? { paymentDueDay: e.cadence.day } : {}), ...(e.remaining != null ? { installmentCount: e.remaining } : {}) } }
  }
  if (domain === 'goals') return { kind: 'goals', rec: { id: e.id, name: e.label, currency: e.target?.cur ?? planCur, targetAmount: amt(e.target) ?? null, targetDate: e.deadline ?? null, monthlyContribution: amt(e.monthly) ?? null, ...(amt(e.saved) !== undefined ? { manualCurrentAmount: amt(e.saved) } : {}), ...(e.priority != null ? { priority: e.priority } : {}), status: 'active' } }
  if (domain === 'spend') {
    if (e.cat !== 'subscriptions.item' || !CYC[e.cadence?.type] || e.value?.amt === undefined) return null
    return { kind: 'subscriptions', rec: { id: e.id, name: e.label ?? 'Subscription', amount: e.value.amt, currency: e.value.cur, billingCycle: CYC[e.cadence.type], ...(e.cadence.day ? { billingDay: e.cadence.day } : {}), ...(e.cadence.month ? { billingMonth: e.cadence.month } : {}), ...(e.cadence.anchor ? { nextBillingDate: e.cadence.anchor } : {}), status: 'active' } }
  }
  return null
}

/**
 * The app record that reads back as exactly `e` (rule 6: a record's sheet writes the record): the app's own fields
 * from `e`, laid over what the record already holds (`old`), and `planner` for what the record has no field for.
 */
export function writeRecord(kind, old, e, planCur, domain) {
  const x = appRecordOf(domain, e, planCur)
  const merged = { ...(old ?? {}), ...(x?.rec ?? {}) }
  delete merged.planner
  const planner = plannerFor(e, readRecord(kind, merged))
  return planner ? { ...merged, planner } : merged
}

export function appFromProfile(p, fp = {}) {
  const app = { id: p.id, profile: profile(p.country, p.planCur, null, fp), paymentMethods: [], incomeSources: [], subscriptions: [], savingsAccounts: [], holdings: [], debts: [], goals: [] }
  const rest = { ...p }
  for (const k of ['id', 'country', 'planCur', 'incomes', 'accounts', 'cards', 'debts', 'goals', 'spend']) delete rest[k]
  const extra = { accounts: [], debts: [], goals: [], spend: [] }
  for (const domain of ['incomes', 'accounts', 'cards', 'debts', 'goals', 'spend']) {
    for (const e of p[domain] ?? []) {
      const x = appRecordOf(domain, e, p.planCur)
      if (x) app[x.kind].push(writeRecord(x.kind, null, e, p.planCur, domain))
      else extra[domain].push(e)
    }
  }
  // Everything with no record in the app (housing, household, costs, yearly costs, circles, preferences, open cards)
  // is a builder answer: it lives in budgetProfile.
  const planner = { ...rest }
  const empty = ['incomes', 'accounts', 'cards', 'debts', 'goals', 'spend'].filter((k) => Array.isArray(p[k]) && !p[k].length)
  if (stable(empty) !== stable(['incomes', 'accounts'].filter((k) => empty.includes(k)))) planner.$empty = empty
  for (const [k, v] of Object.entries(extra)) if (v.length) planner[k] = v
  app.profile.financialProfile.budgetProfile = { planner }
  return app
}
