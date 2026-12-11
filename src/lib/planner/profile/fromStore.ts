// The app's own records (what the onboarding tour writes) turned into the engine's profile (document 24, sections 2
// and 3; ported from simulation/adapter/fromApp.js). The engine never reads an app shape: everything it gets passes
// through here. Rules, in order:
//   1. a record beats a status;  2. `none` closes debts, savings, subscriptions and goals, only without a record;
//   3. income `none` is irregular income, not no income;  4. `skipped` or no status means ask;
//   5. nothing the tour wrote is re-asked: a gap in a record is asked as that record's field;
//   6. one write path per record (the page opens the record's own sheet).
// The input is the store's record types with the values the app derives (balances, the next payday, a holding's price)
// already read by `selectPlannerRecords`, so this file is pure. A record may carry `planner`: fields its sheet has no
// place for yet, laid over the reading; `planner.$drop` lists derived fields the record does not have.
import type { Debt, FinancialProfile, Goal, IncomeSource, InvestmentHolding, PaymentMethod, SavingsAccount, Subscription } from '@/lib/store/types'
import { answerChecked, answerFromFields, questionTarget } from '../intake/resolve'
import type { Loose, Profile } from '../types'

/** Planner-only fields kept on a record until its sheet can hold them (S3 columns or `record:<id>` answers). */
export type PlannerOverlay = Loose
interface Overlaid { planner?: PlannerOverlay }

/** A payment method with its ledger balance (`computeBalances().balance`); no balance = not known (no opening balance). */
export type AccountRecord = Pick<PaymentMethod, 'id' | 'name' | 'type' | 'currency' | 'parentId'> & Overlaid & { balance?: number }
/** An income source with the next payday the app snapped to a working day. */
export type IncomeRecord = Pick<IncomeSource, 'id' | 'name' | 'amount' | 'currency' | 'recurringFrequency' | 'irregular' | 'dayOfMonth' | 'paydayDays' | 'paymentMethodId'> & Overlaid & { nextPayday?: string }
export type SubscriptionRecord = Pick<Subscription, 'id' | 'name' | 'amount' | 'currency' | 'billingCycle' | 'status'> & Partial<Pick<Subscription, 'billingDay' | 'nextBillingDate'>> & Overlaid
export type PocketRecord = Pick<SavingsAccount, 'id' | 'name' | 'currency' | 'currentBalance' | 'heldInPaymentMethodId' | 'maturityDate'> & Overlaid
/** A holding with its value at the app's price and that price's date; no value = not priced. */
export type HoldingRecord = Pick<InvestmentHolding, 'id' | 'name' | 'assetType' | 'quantity' | 'currency' | 'karat'> & Overlaid & { value?: number; priceDate?: string }
/** A debt with what is left on it (`calculateDebtRemaining`); `expectedBy` is when money lent is expected back. */
export type DebtRecord = Pick<Debt, 'id' | 'name' | 'currency' | 'debtType' | 'direction' | 'relationship' | 'creditor' | 'installmentProviderName' | 'personName' | 'installmentAmount' | 'installmentFrequency' | 'installmentCount' | 'paymentDueDay' | 'interestFree' | 'creditLimit' | 'linkedPaymentMethodId'>
  & Partial<Pick<Debt, 'apr' | 'rateType' | 'standing' | 'repaymentAgreed' | 'paysInFull' | 'cardPayment' | 'statementDay'>> & Overlaid & { balance?: number; expectedBy?: string; firstDue?: string }
export type GoalRecord = Pick<Goal, 'id' | 'name' | 'currency'> & Partial<Pick<Goal, 'targetAmount' | 'targetDate' | 'monthlyContribution' | 'manualCurrentAmount' | 'priority' | 'createdAt'>> & Overlaid

/** The tour's stops and statuses (onboarding stack, `TourRecord`); declared here so the adapter builds with or without them. */
export type TourStop = 'flow' | 'accounts' | 'sms' | 'income' | 'subs' | 'savings' | 'debts' | 'goals' | 'budget'
export type TourStopStatus = 'done' | 'none' | 'skipped'
export interface TourFields {
  tour?: { status?: { [K in TourStop]?: TourStopStatus } } | null
  /** "What's your income like?" with no fixed payday (`onboarding.incomeVaries`). */
  incomeVaries?: { kind: 'varies' | 'not_earning' | 'supported'; average?: number } | null
}
export interface ProfileRecord {
  country?: string
  /** The plan currency: the user's base currency. */
  currency: string
  financialProfile?: (Pick<FinancialProfile, 'housing' | 'dependents' | 'hasCar' | 'supportsOthers' | 'incomeStability'> & { onboarding?: TourFields | null }) | null
}

/** Everything the planner reads from the store, as `selectPlannerRecords` gives it. */
export interface PlannerRecords {
  id: string
  profile: ProfileRecord
  paymentMethods: AccountRecord[]
  incomeSources: IncomeRecord[]
  subscriptions: SubscriptionRecord[]
  savingsAccounts: PocketRecord[]
  holdings: HoldingRecord[]
  debts: DebtRecord[]
  goals: GoalRecord[]
}

/** One builder answer, replayed in order: engine facts, a question's typed fields, a removal or a "leave it out". */
export interface BuilderAnswer {
  q: string
  facts?: Loose[]
  values?: Record<string, unknown>
  question?: Loose
  estimate?: Loose
  remove?: boolean
  leaveout?: boolean
  /** Skipped on Change: the question is open again. */
  skipped?: boolean
  /** A cost the person wrote down himself (Build it yourself): kept as it is, never matched with or merged into another. */
  record?: { domain: 'spend'; data: Loose } | null
}
/** What the builder holds with no record in the app: the base profile parts and the answers (S3: `planner_answers`). */
export interface BuilderState { planner?: Loose; answers?: BuilderAnswer[] }
export interface AnswerResult { q: string; result: string; reason: string | null }

export const APP_SOURCE = (at: string) => ({ source: 'app', status: 'confirmed', at })
const money = (amt: number | undefined, cur: string) => ({ amt, cur })
const overlay = (derived: Loose, planner?: PlannerOverlay): Loose => {
  if (!planner) return derived
  const { $drop = [], ...rest } = planner
  const out = { ...derived, ...rest }
  for (const k of $drop) delete out[k]
  return out
}

/** Payment methods that hold money (accounts) and those that spend it (cards). BNPL and other are neither. */
export const ACCOUNT_TYPES: Partial<Record<PaymentMethod['type'], string>> = { bank_account: 'bank', wallet: 'wallet', cash: 'cash', prepaid_card: 'wallet' }
export const CARD_TYPES: Partial<Record<PaymentMethod['type'], string>> = { debit_card: 'debit', credit_card: 'credit' }
const KARAT_PURITY: Record<number, number> = { 24: 999, 22: 916, 21: 875, 18: 750 }

// ---- one function per record kind: the app's fields to the engine's ----
export function incomeOf(src: IncomeRecord, prov: Loose): Loose {
  const cadence = src.irregular ? { type: 'irregular' }
    : src.recurringFrequency === 'weekly' ? { type: 'weekly', anchor: src.nextPayday }
      : src.recurringFrequency === 'biweekly' ? { type: 'biweekly', anchor: src.nextPayday }
        : src.paydayDays?.length === 2 ? { type: 'semimonthly', days: [...src.paydayDays] }
          : { type: 'monthly', ...(src.dayOfMonth ? { day: src.dayOfMonth } : {}), ...(src.nextPayday ? { next: src.nextPayday } : {}) }
  // An income source holds what reaches the account, so it is net. The next payday the app snapped to a working day
  // (`nextPayday`) is used as given (document 24, section 2).
  return overlay({ id: src.id, label: src.name, value: money(src.amount, src.currency), cadence, net: true, stability: src.irregular ? 'variable' : 'fixed', ...(src.paymentMethodId ? { accountId: src.paymentMethodId } : {}), prov }, src.planner)
}
/** Cash the person does not track (no balance yet) is not a gap in the plan: no one is asked what is in a wallet they never counted. */
export const untrackedCash = (pm: AccountRecord): boolean => pm.type === 'cash' && pm.balance == null

export function accountOf(pm: AccountRecord, pockets: PocketRecord[], prov: Loose): Loose {
  const inside = pockets.filter((s) => s.heldInPaymentMethodId === pm.id && s.currency === pm.currency).reduce((t, s) => t + s.currentBalance, 0)
  // Free to spend is the balance less the pockets kept inside the account (each pocket becomes its own savings). With
  // no balance known the account has none, and the engine asks for it.
  return overlay({ id: pm.id, label: pm.name, type: ACCOUNT_TYPES[pm.type], role: 'spending', ...(pm.balance != null ? { balance: money(pm.balance - inside, pm.currency) } : {}), prov }, pm.planner)
}
export function savingsOf(s: PocketRecord, prov: Loose): Loose {
  return overlay({ id: s.id, label: s.name, type: s.maturityDate ? 'certificate' : 'savings', role: 'savings', balance: money(s.currentBalance, s.currency), ...(s.maturityDate ? { maturesOn: s.maturityDate } : {}), prov }, s.planner)
}
export function holdingOf(h: HoldingRecord, prov: Loose): Loose {
  // Gold stays in grams at its karat; stocks, crypto and property arrive at the app's price with its date. A holding
  // the app could not price has no balance.
  const balance = h.assetType === 'gold' ? { balance: { mg: Math.round(h.quantity * 1000), purity: KARAT_PURITY[h.karat ?? 21] ?? 875 } } : h.value != null ? { balance: money(h.value, h.currency) } : {}
  return overlay({ id: h.id, label: h.name, type: h.assetType, role: 'store', ...balance, prov: h.priceDate ? { ...prov, at: h.priceDate } : prov }, h.planner)
}
/** Money lent: an "owed to you" record. Its repayment is money coming back: never spending, never monthly income. */
export function lentOf(d: DebtRecord, prov: Loose): Loose {
  return overlay({ id: d.id, label: d.name, type: 'receivable', role: 'store', balance: money(d.balance, d.currency), ...(d.expectedBy ? { expectedBy: d.expectedBy } : {}), prov }, d.planner)
}
export function cardOf(pm: AccountRecord, debt: DebtRecord | null | undefined, prov: Loose): Loose {
  return overlay({
    id: pm.id, label: pm.name, type: CARD_TYPES[pm.type], accountId: pm.parentId ?? null, prov,
    ...(debt?.creditLimit != null ? { limit: money(debt.creditLimit, debt.currency) } : {}),
    ...(debt?.balance != null ? { balance: money(debt.balance, debt.currency) } : {}),
    ...(debt?.paymentDueDay ? { dueDay: debt.paymentDueDay } : {}),
    // The card sheet's "For your plan" fields (document 26, section 3.1); null is not known.
    ...(debt?.apr != null ? { apr: debt.apr } : {}),
    ...(debt?.cardPayment != null ? { payment: money(debt.cardPayment, debt.currency) } : {}),
    ...(debt?.paysInFull ? { paysInFull: debt.paysInFull } : {}),
    ...(debt?.statementDay ? { statementDay: debt.statementDay } : {}),
    ...(debt?.standing ? { consequence: debt.standing } : {}),
  }, pm.planner)
}
const INSTALMENT_PER_MONTH: Record<string, number> = { weekly: 52 / 12, biweekly: 26 / 12, quarterly: 1 / 3, yearly: 1 / 12, annually: 1 / 12 }
export const DEBT_KIND: Record<string, string> = { installment: 'installment', credit_card: 'credit_card', general: 'bank_loan' }
export function debtOf(d: DebtRecord, prov: Loose): Loose {
  const kind = d.debtType === 'personal' ? (d.relationship === 'friend' ? 'friend' : 'family') : DEBT_KIND[d.debtType ?? ''] ?? 'bank_loan'
  const pay = d.installmentAmount != null
  // QA1-8: an instalment paid weekly, every two weeks, quarterly or yearly is planned at its monthly equivalent (the app
  // holds no date for the other days, so the amount is scaled, not scheduled).
  const perMonth = INSTALMENT_PER_MONTH[d.installmentFrequency ?? ''] ?? 1
  return overlay({
    // A borrow's "For" field is optional: without it the debt is named after the person.
    id: d.id, label: d.name || d.personName || d.creditor || d.installmentProviderName, creditor: d.creditor ?? d.installmentProviderName ?? d.personName ?? d.name, kind,
    ...(d.balance != null ? { value: money(d.balance, d.currency) } : {}),
    ...(pay ? { payment: money(perMonth === 1 ? d.installmentAmount : Math.round(d.installmentAmount! * perMonth * 100) / 100, d.currency), cadence: { type: 'monthly', ...(d.paymentDueDay ? { day: d.paymentDueDay } : {}), ...(d.firstDue && perMonth === 1 ? { next: d.firstDue } : {}) } } : {}),
    ...(d.installmentCount != null ? { remaining: perMonth === 1 ? d.installmentCount : Math.ceil(d.installmentCount / perMonth) } : {}),
    ...(d.interestFree ? { apr: 0 } : {}),
    // The debt sheet's "For your plan" fields (document 26, section 3.1); null is not known.
    ...(d.apr != null ? { apr: d.apr } : {}),
    ...(d.rateType ? { rateType: d.rateType } : {}),
    ...(d.standing ? { consequence: d.standing } : {}),
    ...(d.repaymentAgreed != null ? { agreed: d.repaymentAgreed } : {}),
    ...(d.expectedBy ? { expectedBy: d.expectedBy } : {}),
    prov,
  }, d.planner)
}
export function goalOf(g: GoalRecord, prov: Loose): Loose {
  return overlay({
    id: g.id, label: g.name,
    ...(g.targetAmount != null ? { target: money(g.targetAmount, g.currency) } : {}),
    ...(g.targetDate ? { deadline: g.targetDate } : {}),
    ...(g.monthlyContribution != null ? { monthly: money(g.monthlyContribution, g.currency) } : {}),
    ...(g.manualCurrentAmount != null && g.manualCurrentAmount > 0 ? { saved: money(g.manualCurrentAmount, g.currency) } : {}),
    ...(g.priority != null ? { priority: g.priority } : {}),
    ...(g.createdAt ? { since: g.createdAt.slice(0, 10) } : {}),
    prov,
  }, g.planner)
}
const dayOf = (iso?: string | null) => (iso ? Number(iso.slice(8, 10)) : null)
const CYCLE: Record<string, (s: SubscriptionRecord) => Loose> = {
  monthly: (s) => ({ type: 'monthly', ...(s.billingDay ? { day: s.billingDay } : {}) }),
  // The month comes from the next billing date (the store has no billing month); the day from the billing day.
  yearly: (s) => {
    const day = s.billingDay ?? dayOf(s.nextBillingDate)
    return { type: 'annual', month: s.nextBillingDate ? Number(s.nextBillingDate.slice(5, 7)) : 1, ...(day ? { day } : {}) }
  },
  quarterly: (s) => ({ type: 'quarterly', anchor: s.nextBillingDate }),
  weekly: (s) => ({ type: 'weekly', anchor: s.nextBillingDate }),
}
export function subscriptionOf(s: SubscriptionRecord, prov: Loose): Loose {
  // The engine has no six-monthly schedule: a semiannual subscription is planned at its monthly equivalent, as an
  // instalment on another schedule is (QA1-8).
  if (s.billingCycle === 'semiannual') return overlay({ id: s.id, cat: 'subscriptions.item', label: s.name, value: money(Math.round((s.amount / 6) * 100) / 100, s.currency), cadence: { type: 'monthly', ...(s.billingDay ? { day: s.billingDay } : {}) }, prov }, s.planner)
  return overlay({ id: s.id, cat: 'subscriptions.item', label: s.name, value: money(s.amount, s.currency), cadence: (CYCLE[s.billingCycle] ?? CYCLE.monthly)(s), prov }, s.planner)
}

/** What each tour stop closes when it is done, or `none` with no record (rules 1, 2 and 4). */
const CLOSES: Partial<Record<TourStop, string[]>> = { debts: ['debts.any', 'debts.more:no', 'owed.to.you'], savings: ['savings.any'], subs: ['subs.any'], goals: ['goals.any'] }
const HOUSING: Record<string, string> = { rent: 'rent', own: 'own', family: 'family', company: 'work' }
const LISTS = ['incomes', 'accounts', 'cards', 'debts', 'goals', 'spend'] as const

/**
 * The app's records to the engine's profile, then the builder's own answers on top. `at` is the day the records were
 * read (no clock is read here).
 */
export function fromStore(app: PlannerRecords, { at, builder = {} }: { at: string; builder?: BuilderState }): { profile: Profile; results: AnswerResult[] } {
  const prov = APP_SOURCE(at)
  const fp = app.profile.financialProfile ?? {}
  const pms = app.paymentMethods
  const pockets = app.savingsAccounts
  const debts = app.debts
  const cardDebt = (pm: AccountRecord) => debts.find((d) => d.debtType === 'credit_card' && d.linkedPaymentMethodId === pm.id)
  const planner: Loose = structuredClone(builder.planner ?? {})
  const p: Loose = {
    ...planner,
    id: app.id, country: app.profile.country, planCur: app.profile.currency,
    incomes: app.incomeSources.map((s) => incomeOf(s, prov)),
    accounts: [
      ...pms.filter((x) => ACCOUNT_TYPES[x.type] && !untrackedCash(x)).map((x) => accountOf(x, pockets, prov)),
      ...pockets.map((s) => savingsOf(s, prov)),
      ...app.holdings.map((h) => holdingOf(h, prov)),
      ...debts.filter((d) => d.direction === 'they_owe').map((d) => lentOf(d, prov)),
      ...(planner.accounts ?? []),
    ],
    cards: [
      ...pms.filter((x) => CARD_TYPES[x.type]).map((x) => cardOf(x, cardDebt(x), prov)),
      // iOS round 7: a card debt whose card is not on file (never linked, or linked to a card that is gone) is still owed.
      ...debts.filter((d) => d.debtType === 'credit_card' && d.direction !== 'they_owe' && !pms.some((x) => CARD_TYPES[x.type] && x.id === d.linkedPaymentMethodId))
        .map((d) => cardOf({ id: d.id, name: d.name, type: 'credit_card', currency: d.currency as AccountRecord['currency'], planner: d.planner } satisfies AccountRecord, d, prov)),
    ],
    debts: [...debts.filter((d) => d.direction !== 'they_owe' && d.debtType !== 'credit_card').map((d) => debtOf(d, prov)), ...(planner.debts ?? [])],
    goals: [...app.goals.map((g) => goalOf(g, prov)), ...(planner.goals ?? [])],
    spend: [...app.subscriptions.filter((s) => s.status !== 'cancelled' && s.status !== 'paused').map((s) => subscriptionOf(s, prov)), ...(planner.spend ?? [])],
  }
  // Rule 3: irregular income ("What's your income like?") with no income source is not "no income": the usual month,
  // when the tour stored one, becomes a varying income, and the slow month is asked.
  const status = fp.onboarding?.tour?.status ?? {}
  const varies = fp.onboarding?.incomeVaries ?? null
  const average = varies?.kind === 'varies' ? varies.average : undefined
  if (!p.incomes.length && (status.income === 'none' || fp.incomeStability === 'variable' || varies?.kind === 'varies') && average != null && average > 0) {
    p.incomes.push({ id: 'inc.varying', label: 'Income', value: money(average, app.profile.currency), cadence: { type: 'irregular' }, net: true, stability: 'variable', prov })
  }
  // Rules 1, 2 and 4: a done stop closes its "do you have any" and "anyone else" questions; `none` does the same only
  // where none means none and no record says otherwise; skipped or missing closes nothing.
  const has: Partial<Record<TourStop, boolean>> = { debts: debts.some((d) => d.direction !== 'they_owe') || p.cards.some((k: Loose) => k.type === 'credit'), savings: pockets.length > 0 || app.holdings.length > 0, subs: app.subscriptions.length > 0, goals: app.goals.length > 0 }
  const answered = new Set<string>(planner.answered ?? [])
  for (const [topic, ids] of Object.entries(CLOSES) as [TourStop, string[]][]) if (status[topic] === 'done' || (status[topic] === 'none' && !has[topic])) ids.forEach((x) => answered.add(x))
  // Rule 5: a saved amount the goal's own sheet holds answers "is any of your savings for this goal?".
  if (status.goals === 'done') for (const g of app.goals) if (typeof g.manualCurrentAmount === 'number') answered.add(`goal.earmark:${g.id}`)
  // Answers an older onboarding left on the profile (start D) count as known.
  if (fp.housing && !p.housing) p.housing = { status: HOUSING[fp.housing] }
  if (Number.isInteger(fp.dependents) && !p.household?.children) p.household = { ...(p.household ?? {}), children: Array.from({ length: fp.dependents! }, () => ({})) }
  if (typeof fp.hasCar === 'boolean' && !p.car) p.car = { owned: fp.hasCar }
  if (fp.supportsOthers === false) answered.add('support.family')
  // "I am not earning" and "someone supports me" are answers, not a gap: income is closed with nothing coming in.
  if (!p.incomes.length && (varies?.kind === 'not_earning' || varies?.kind === 'supported')) answered.add('income.any')
  if (answered.size) p.answered = [...answered]
  else delete p.answered
  // A kind with no record is absent, as the engine's profile has it; `planner.$empty` keeps an empty list.
  for (const k of LISTS) if (!p[k].length && !(planner.$empty ?? ['incomes', 'accounts']).includes(k)) delete p[k]
  delete p.$empty
  return applyAnswers(p, (builder.answers ?? []).filter((e) => !recordHoldsStanding(e.q, debts, pms)), at)
}

/**
 * The record is the source of truth for what its own sheet holds: once a debt (or a card's debt) carries "If a payment
 * is missed", an older builder answer that the record now settles no longer applies. The standing question is not
 * asked while the record has one, and the cheques question not once it says legal action or a relationship, so the
 * record's value is always the later word. A cheques answer on a debt the record calls standard still adds to it.
 */
function recordHoldsStanding(q: string, debts: DebtRecord[], pms: AccountRecord[]): boolean {
  const m = /^debt\.(standing|security):(.+)$/.exec(q)
  if (!m) return false
  const id = m[2]
  const debt = debts.find((d) => d.id === id) ?? (pms.some((x) => x.id === id) ? debts.find((d) => d.debtType === 'credit_card' && d.linkedPaymentMethodId === id) : undefined)
  if (!debt?.standing) return false
  return m[1] === 'standing' || debt.standing === 'legal' || debt.standing === 'relational'
}

/**
 * The builder's answers, in order. Each is engine facts, a question's typed fields (with `estimate`, Buddgy's estimate
 * accepted with one tap: written with its basis, never known), a removal or a "leave it out"; one the engine refuses
 * changes nothing and says why.
 */
export function applyAnswers(profile: Profile, answers: BuilderAnswer[], at: string): { profile: Profile; results: AnswerResult[] } {
  let p: Loose = profile
  const results: AnswerResult[] = []
  for (const e of answers) {
    if (e.skipped) continue
    if (e.leaveout) {
      const id = e.q.slice(5)
      p = { ...p, pending: (p.pending ?? []).filter((x: Loose) => x.id !== id), rejected: [...(p.rejected ?? []), { id, quote: null, at }], answered: [...new Set([...(p.answered ?? []), e.q])] }
      if (!p.pending.length) delete p.pending
      results.push({ q: e.q, result: 'applied', reason: null })
      continue
    }
    if (e.record === null) {
      // The person took the line out: its record goes, whatever older rows of this answer are still in the log.
      p = { ...p, spend: (p.spend ?? []).filter((r: Loose) => r.id !== `spend.${e.q}.0`) }
      results.push({ q: e.q, result: 'applied', reason: null })
      continue
    }
    if (e.record) {
      const d = e.record.domain
      const rec = { id: `${d}.${e.q}.0`, ...e.record.data, prov: { source: 'question', status: 'confirmed', certainty: null, at, quote: null, utterance: null, edited: false } }
      p = { ...p, [d]: [...(p[d] ?? []).filter((r: Loose) => r.id !== rec.id), rec], answered: [...new Set([...(p.answered ?? []), e.q])] }
      results.push({ q: e.q, result: 'applied', reason: null })
      continue
    }
    const facts = e.remove ? (() => { const t = questionTarget(p, e.q); return t ? [{ domain: t.domain, remove: true }] : [] })() : e.facts ?? []
    const r: Loose = e.values ? answerFromFields(p, e.q, e.values, { question: e.question, at, asOf: at, ...(e.estimate ? { estimate: e.estimate } : {}) }) : answerChecked(p, e.q, facts, { at })
    results.push({ q: e.q, result: r.result, reason: r.reason ?? null })
    p = r.profile
  }
  return { profile: p, results }
}
