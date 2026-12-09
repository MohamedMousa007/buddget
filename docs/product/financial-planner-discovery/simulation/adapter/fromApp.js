// The app's own records (what the onboarding tour writes) turned into the engine's profile (document 24, sections 2
// and 3). The engine never reads an app shape: everything it gets passes through here. Rules, in order:
//   1. a record beats a status;  2. `none` closes debts, savings, subscriptions and goals, only without a record;
//   3. income `none` is irregular income, not no income;  4. `skipped` or no status means ask;
//   5. nothing the tour wrote is re-asked: a gap in a record is asked as that record's field;
//   6. one write path per record (the page opens the record's own sheet; see screens/records.js).
// A record may carry `planner`: fields its sheet has no place for yet (a rate, a standing, a schedule detail), kept on
// the record itself. `planner.$drop` lists derived fields the record does not have.
import { answerChecked, answerFromFields, questionTarget } from '../intake/resolve.js'

export const APP_SOURCE = (at) => ({ source: 'app', status: 'confirmed', at })
const money = (amt, cur) => ({ amt, cur })
const overlay = (derived, planner) => {
  if (!planner) return derived
  const { $drop = [], ...rest } = planner
  const out = { ...derived, ...rest }
  for (const k of $drop) delete out[k]
  return out
}

/** Payment methods that hold money (accounts) and those that spend it (cards). */
export const ACCOUNT_TYPES = { bank_account: 'bank', wallet: 'wallet', cash: 'cash', prepaid_card: 'wallet' }
export const CARD_TYPES = { debit_card: 'debit', credit_card: 'credit' }
const KARAT_PURITY = { 24: 999, 22: 916, 21: 875, 18: 750 }

// ---- one function per record kind: the app's fields to the engine's ----
export function incomeOf(src, prov) {
  const cadence = src.irregular ? { type: 'irregular' }
    : src.recurringFrequency === 'weekly' ? { type: 'weekly', anchor: src.nextPayday }
      : src.recurringFrequency === 'biweekly' ? { type: 'biweekly', anchor: src.nextPayday }
        : src.paydayDays?.length === 2 ? { type: 'semimonthly', days: [...src.paydayDays] }
          : { type: 'monthly', ...(src.dayOfMonth ? { day: src.dayOfMonth } : {}), ...(src.nextPayday ? { next: src.nextPayday } : {}) }
  // An income source holds what reaches the account, so it is net. The next payday the app snapped to a working day
  // (`nextPayday`) is used as given (document 24, section 2).
  return overlay({ id: src.id, label: src.name, value: money(src.amount, src.currency), cadence, net: true, stability: src.irregular ? 'variable' : 'fixed', ...(src.paymentMethodId ? { accountId: src.paymentMethodId } : {}), prov }, src.planner)
}
export function accountOf(pm, pockets, prov) {
  const inside = pockets.filter((s) => s.heldInPaymentMethodId === pm.id && s.currency === pm.currency).reduce((t, s) => t + s.currentBalance, 0)
  // Free to spend is the balance less the pockets kept inside the account (each pocket becomes its own savings).
  return overlay({ id: pm.id, label: pm.name, type: ACCOUNT_TYPES[pm.type], role: 'spending', balance: money(pm.balance - inside, pm.currency), prov }, pm.planner)
}
export function savingsOf(s, prov) {
  return overlay({ id: s.id, label: s.name, type: s.maturityDate ? 'certificate' : 'savings', role: 'savings', balance: money(s.currentBalance, s.currency), ...(s.maturityDate ? { maturesOn: s.maturityDate } : {}), prov }, s.planner)
}
export function holdingOf(h, prov) {
  // Gold stays in grams at its karat; stocks, crypto and property arrive at the app's price with its date.
  const balance = h.assetType === 'gold' ? { mg: Math.round(h.quantity * 1000), purity: KARAT_PURITY[h.karat] ?? 875 } : money(h.value, h.currency)
  return overlay({ id: h.id, label: h.name, type: h.assetType, role: 'store', balance, prov: h.priceDate ? { ...prov, at: h.priceDate } : prov }, h.planner)
}
/** Money lent: an "owed to you" record. Its repayment is money coming back: never spending, never monthly income. */
export function lentOf(d, prov) {
  return overlay({ id: d.id, label: d.name, type: 'receivable', role: 'store', balance: money(d.balance, d.currency), ...(d.expectedBy ? { expectedBy: d.expectedBy } : {}), prov }, d.planner)
}
export function cardOf(pm, debt, prov) {
  return overlay({
    id: pm.id, label: pm.name, type: CARD_TYPES[pm.type], accountId: pm.parentId ?? null, prov,
    ...(debt?.creditLimit != null ? { limit: money(debt.creditLimit, debt.currency) } : {}),
    ...(debt?.balance != null ? { balance: money(debt.balance, debt.currency) } : {}),
    ...(debt?.paymentDueDay ? { dueDay: debt.paymentDueDay } : {}),
  }, pm.planner)
}
const INSTALMENT_PER_MONTH = { weekly: 52 / 12, biweekly: 26 / 12, quarterly: 1 / 3, yearly: 1 / 12, annually: 1 / 12 }
export const DEBT_KIND = { installment: 'installment', credit_card: 'credit_card', general: 'bank_loan' }
export function debtOf(d, prov) {
  const kind = d.debtType === 'personal' ? (d.relationship === 'friend' ? 'friend' : 'family') : DEBT_KIND[d.debtType] ?? 'bank_loan'
  const pay = d.installmentAmount != null
  // QA1-8: an instalment paid weekly, every two weeks, quarterly or yearly is planned at its monthly equivalent (the app
  // holds no date for the other days, so the amount is scaled, not scheduled).
  const perMonth = INSTALMENT_PER_MONTH[d.installmentFrequency] ?? 1
  return overlay({
    id: d.id, label: d.name, creditor: d.creditor ?? d.installmentProviderName ?? d.personName ?? d.name, kind,
    ...(d.balance != null ? { value: money(d.balance, d.currency) } : {}),
    ...(pay ? { payment: money(perMonth === 1 ? d.installmentAmount : Math.round(d.installmentAmount * perMonth * 100) / 100, d.currency), cadence: { type: 'monthly', ...(d.paymentDueDay ? { day: d.paymentDueDay } : {}) } } : {}),
    ...(d.installmentCount != null ? { remaining: perMonth === 1 ? d.installmentCount : Math.ceil(d.installmentCount / perMonth) } : {}),
    ...(d.interestFree ? { apr: 0 } : {}),
    prov,
  }, d.planner)
}
export function goalOf(g, prov) {
  return overlay({
    id: g.id, label: g.name,
    ...(g.targetAmount != null ? { target: money(g.targetAmount, g.currency) } : {}),
    ...(g.targetDate ? { deadline: g.targetDate } : {}),
    ...(g.monthlyContribution != null ? { monthly: money(g.monthlyContribution, g.currency) } : {}),
    ...(g.manualCurrentAmount > 0 ? { saved: money(g.manualCurrentAmount, g.currency) } : {}),
    ...(g.priority != null ? { priority: g.priority } : {}),
    prov,
  }, g.planner)
}
const CYCLE = { monthly: (s) => ({ type: 'monthly', ...(s.billingDay ? { day: s.billingDay } : {}) }), yearly: (s) => ({ type: 'annual', month: s.billingMonth ?? (s.nextBillingDate ? Number(s.nextBillingDate.slice(5, 7)) : 1), ...((s.billingDay ?? (s.nextBillingDate ? Number(s.nextBillingDate.slice(8, 10)) : null)) ? { day: s.billingDay ?? Number(s.nextBillingDate.slice(8, 10)) } : {}) }), quarterly: (s) => ({ type: 'quarterly', anchor: s.nextBillingDate }), weekly: (s) => ({ type: 'weekly', anchor: s.nextBillingDate }) }
export function subscriptionOf(s, prov) {
  return overlay({ id: s.id, cat: 'subscriptions.item', label: s.name, value: money(s.amount, s.currency), cadence: (CYCLE[s.billingCycle] ?? CYCLE.monthly)(s), prov }, s.planner)
}

/** What each tour stop closes when it is done, or `none` with no record (rules 1, 2 and 4). */
const CLOSES = { debts: ['debts.any', 'debts.more:no', 'owed.to.you'], savings: ['savings.any'], subscriptions: ['subs.any'], goals: ['goals.any'] }
const NONE_CLOSES = new Set(Object.keys(CLOSES))
const HOUSING = { rent: 'rent', own: 'own', family: 'family', company: 'work' }

/** The app's records to the engine's profile, then the builder's own answers (budgetProfile) on top. */
export function fromApp(app, { at = '2026-12-01' } = {}) {
  const prov = APP_SOURCE(at)
  const fp = app.profile?.financialProfile ?? {}
  const bp = fp.budgetProfile ?? {}
  const pms = app.paymentMethods ?? []
  const pockets = app.savingsAccounts ?? []
  const debts = app.debts ?? []
  const cardDebt = (pm) => debts.find((d) => d.debtType === 'credit_card' && d.linkedPaymentMethodId === pm.id)
  const planner = structuredClone(bp.planner ?? {})
  const p = {
    ...planner,
    id: app.id, country: app.profile?.country, planCur: app.profile?.currency,
    incomes: (app.incomeSources ?? []).map((s) => incomeOf(s, prov)),
    accounts: [
      ...pms.filter((x) => ACCOUNT_TYPES[x.type]).map((x) => accountOf(x, pockets, prov)),
      ...pockets.map((s) => savingsOf(s, prov)),
      ...(app.holdings ?? []).map((h) => holdingOf(h, prov)),
      ...debts.filter((d) => d.direction === 'they_owe').map((d) => lentOf(d, prov)),
      ...(planner.accounts ?? []),
    ],
    cards: pms.filter((x) => CARD_TYPES[x.type]).map((x) => cardOf(x, cardDebt(x), prov)),
    debts: [...debts.filter((d) => d.direction !== 'they_owe' && d.debtType !== 'credit_card').map((d) => debtOf(d, prov)), ...(planner.debts ?? [])],
    goals: [...(app.goals ?? []).map((g) => goalOf(g, prov)), ...(planner.goals ?? [])],
    spend: [...(app.subscriptions ?? []).filter((s) => s.status !== 'cancelled' && s.status !== 'paused').map((s) => subscriptionOf(s, prov)), ...(planner.spend ?? [])],
  }
  // Rule 3: irregular income ("What's your income like?") with no income source is not "no income": the usual month,
  // when the tour stored one, becomes a varying income, and the slow month is asked.
  // The tour writes `onboarding.incomeVaries { kind, average? }` (PR #144); `incomeAverage` is the older field and still counts.
  const tour = fp.onboarding?.tour ?? null
  const status = tour?.status ?? {}
  const varies = fp.onboarding?.incomeVaries ?? null
  const average = varies?.kind === 'varies' ? varies.average : fp.incomeAverage
  if (!p.incomes.length && (status.income === 'none' || fp.incomeStability === 'variable' || varies?.kind === 'varies') && average > 0) {
    p.incomes.push({ id: 'inc.varying', label: 'Income', value: money(average, app.profile.currency), cadence: { type: 'irregular' }, net: true, stability: 'variable', prov })
  }
  // Rules 1, 2 and 4: a done stop closes its "do you have any" and "anyone else" questions; `none` does the same only
  // where none means none and no record says otherwise; skipped or missing closes nothing.
  const has = { debts: debts.some((d) => d.direction !== 'they_owe') || p.cards.some((k) => k.type === 'credit'), savings: pockets.length > 0 || (app.holdings ?? []).length > 0, subscriptions: (app.subscriptions ?? []).length > 0, goals: (app.goals ?? []).length > 0 }
  const answered = new Set(planner.answered ?? [])
  for (const [topic, ids] of Object.entries(CLOSES)) if (status[topic] === 'done' || (status[topic] === 'none' && NONE_CLOSES.has(topic) && !has[topic])) ids.forEach((x) => answered.add(x))
  // Rule 5: a saved amount the goal's own sheet holds answers "is any of your savings for this goal?".
  if (status.goals === 'done') for (const g of app.goals ?? []) if (typeof g.manualCurrentAmount === 'number') answered.add(`goal.earmark:${g.id}`)
  // Answers an older onboarding left on the profile (start D) count as known.
  if (fp.housing && !p.housing) p.housing = { status: HOUSING[fp.housing] }
  if (Number.isInteger(fp.dependents) && !p.household?.children) p.household = { ...(p.household ?? {}), children: Array.from({ length: fp.dependents }, () => ({})) }
  if (typeof fp.hasCar === 'boolean' && !p.car) p.car = { owned: fp.hasCar }
  if (fp.supportsOthers === false) answered.add('support.family')
  // "I am not earning" and "someone supports me" are answers, not a gap: income is closed with nothing coming in.
  if (!p.incomes.length && (varies?.kind === 'not_earning' || varies?.kind === 'supported')) answered.add('income.any')
  if (answered.size) p.answered = [...answered]
  else delete p.answered
  // A kind with no record is absent, as the engine's profile has it; budgetProfile.planner.$empty keeps an empty list.
  for (const k of ['incomes', 'accounts', 'cards', 'debts', 'goals', 'spend']) if (!p[k].length && !(planner.$empty ?? ['incomes', 'accounts']).includes(k)) delete p[k]
  delete p.$empty
  return applyAnswers(p, bp.answers ?? [], at)
}

/**
 * The builder's answers (budgetProfile.answers), in order. Each is engine facts, a question's typed fields (with
 * `estimate`, Buddgy's estimate accepted with one tap: written with its basis, never known), a removal or a "leave it
 * out"; one the engine refuses changes nothing and says why.
 */
export function applyAnswers(profile, answers, at) {
  let p = profile
  const results = []
  for (const e of answers) {
    if (e.leaveout) {
      const id = e.q.slice(5)
      p = { ...p, pending: (p.pending ?? []).filter((x) => x.id !== id), rejected: [...(p.rejected ?? []), { id, quote: null, at }], answered: [...new Set([...(p.answered ?? []), e.q])] }
      if (!p.pending.length) delete p.pending
      results.push({ q: e.q, result: 'applied' })
      continue
    }
    const facts = e.remove ? (() => { const t = questionTarget(p, e.q); return t ? [{ domain: t.domain, remove: true }] : [] })() : e.facts ?? []
    const r = e.values ? answerFromFields(p, e.q, e.values, { question: e.question, at, asOf: at, ...(e.estimate ? { estimate: e.estimate } : {}) }) : answerChecked(p, e.q, facts, { at })
    results.push({ q: e.q, result: r.result, reason: r.reason ?? null })
    p = r.profile
  }
  return { profile: p, results }
}
