// Everything the page shows, computed from the state. Pure and memoised: the same state always gives the same object,
// and nothing here touches the DOM, so Node can run every screen.
// One path for every person (document 24): their app-shaped records, with what the builder has added (budgetProfile)
// and what was corrected in a record's own sheet, go through adapter/fromApp.js; the engine sees only its profile.
import { buildPlan, pricesUpdated } from './engine/plan.js'
import { CATS, GROUPS } from './engine/catalog.js'
import { SNAPSHOT } from './data/snapshot.js'
import { LATER_PRICES } from './demo-market.js'
import { PEOPLE, ALL_PEOPLE } from './demo-people.js'
import { readNumber } from './intake/typed.js'
import { fromApp, applyAnswers } from './adapter/fromApp.js'
import { appRecordOf, writeRecord } from './data/app-records.js'
import { stable } from './engine/money.js'

export const AT = '2026-12-01'
/** The happy state (cheer, confetti, Buddgy happy): everything fits, everyday spending as lived included (verdict.fits). */
// A dated cash gap (timing_gap) can still "fit" by the month (verdict.fits true): the happy state also needs status ok.
export const fitsOf = (plan) => (plan.verdict?.fits === undefined || plan.verdict.fits === true) && plan.status === 'ok'
export const livingShortOf = (plan) => (plan.status === 'ok' && plan.verdict?.livingShort > 0 ? plan.verdict.livingShort : 0)
export const personOf = (pid) => ALL_PEOPLE.find((p) => p.id === pid) ?? PEOPLE[0]
const typed = { source: 'typed', status: 'stated', at: AT }
const tapped = { source: 'question', status: 'confirmed', at: AT }

/** A typed amount: digits (Western or Arabic-Indic), commas allowed. Returns a number, or null when it is not one. */
export function parseAmount(raw) {
  const n = readNumber(String(raw ?? ''))
  return n !== null && n >= 0 && n <= 100000000 ? n : null
}

/** Where a record's main amount lives in the app (one write path per record: its own sheet edits it). */
export const AMOUNT_FIELD = { paymentMethods: 'balance', incomeSources: 'amount', subscriptions: 'amount', savingsAccounts: 'currentBalance', debts: 'balance', goals: 'targetAmount' }
export const RECORD_KINDS = [...Object.keys(AMOUNT_FIELD), 'holdings']
/** The app record with this id, and its kind. */
export function recordOf(app, id) {
  for (const kind of RECORD_KINDS) { const r = (app[kind] ?? []).find((x) => x.id === id); if (r) return { kind, r } }
  return null
}

/** Which record's sheet answers a question: by its family, the way the app files it. Null: a planner field. */
export function recordKindOf(q) {
  const id = String(q?.id ?? '')
  const fam = id.split(':')[0]
  if (['income.any', 'income.net', 'income.low'].includes(fam)) return 'income'
  if (['account.overdraft', 'account.matures'].includes(fam)) return 'account'
  if (['card.balance', 'card.inFull', 'card.costs', 'card.due'].includes(fam) || id.startsWith('card:removed.')) return 'card'
  if (fam.startsWith('debt.') || fam === 'debts.any' || fam === 'debts.more' || (fam === 'due' && q.domain === 'debts')) return 'debt'
  if (fam === 'owed.to.you') return 'lent'
  if (fam.startsWith('goal.') || fam === 'goals.any' || fam === 'goals.order') return 'goal'
  if (fam === 'subs.any') return 'subscription'
  if (['savings.any', 'savings.rate', 'stock.any'].includes(fam)) return 'savings'
  return null
}

/** The facts a logged answer stands for: the answer as budgetProfile stores it. */
function answerOf(entry, persona) {
  if (entry.by === 'persona') return { q: entry.q, facts: persona.answers[entry.i]?.facts ?? [] }
  if (entry.by === 'remove') return { q: entry.q, remove: true }
  if (entry.by === 'leaveout') return { q: entry.q, leaveout: true }
  if (entry.by === 'fields') return { q: entry.q, values: entry.values, question: entry.question }
  if (entry.by === 'estimate') return { q: entry.q, values: entry.values, question: entry.question, estimate: entry.estimate }
  return { q: entry.q, facts: entry.facts ?? [] }
}

/**
 * The app-shaped state now: the person's records, with corrections made in their sheets, an added account, the plan
 * currency and country, and budgetProfile holding every builder answer with no record (the answers in order, lines
 * added by hand or told in words, the intent and the choices the plan keeps). Approval marks the tour's Budget stop.
 */
export function appOf(state) {
  const persona = personOf(state.pid)
  const app = structuredClone(persona.app)
  if (state.cur) app.profile.currency = state.cur
  if (state.country) app.profile.country = state.country
  for (const g of state.newGoals ?? []) app.goals.push({ ...g, currency: app.profile.currency })
  for (const a of state.added ?? []) app.paymentMethods.push({ id: a.id, name: a.name, type: a.type, currency: a.cur ?? app.profile.currency, balance: a.balance ?? 0, isDefault: false })
  const fp = app.profile.financialProfile
  const bp = fp.budgetProfile ?? {}
  const planner = structuredClone(bp.planner ?? {})
  const cur = app.profile.currency
  const lines = [
    ...state.man.lines.filter((l) => l.amt > 0).map((l) => ({ id: `sp.man.${l.id}`, cat: l.cat, label: l.label, value: { amt: l.amt, cur: l.cur ?? cur }, cadence: { type: 'monthly' }, prov: tapped })),
    ...state.tell.lines.map((l) => ({ id: `sp.told.${l.id}`, cat: l.cat, value: { amt: l.amt, cur }, cadence: { type: 'monthly' }, prov: { ...typed, quote: l.quote } })),
  ]
  if (lines.length) planner.spend = [...(planner.spend ?? []), ...lines]
  const prefs = {
    ...(planner.prefs ?? {}),
    ...(state.intent ? { intent: state.intent } : {}), ...(state.intent === 'goal' && state.intentGoal ? { intentGoal: state.intentGoal } : {}),
    ...(state.debtOrder ? { debtOrder: state.debtOrder } : {}),
    ...(Object.keys(state.trims).length ? { trims: { ...(planner.prefs?.trims ?? {}), ...state.trims } } : {}),
    ...(state.edits.strategy ? { debtStrategy: state.edits.strategy } : {}), ...(state.edits.horizon ? { reserveHorizonMonths: state.edits.horizon } : {}),
  }
  if (Object.keys(prefs).length) planner.prefs = prefs
  // Rule 6: an answer given in a record's sheet was written to that record (`by: 'record'`); only answers about facts
  // with no record go to budgetProfile.answers.
  for (const e of state.log.filter((x) => x.by === 'record')) applyWrite(app, planner, e.write)
  fp.budgetProfile = { ...bp, planner, answers: [...(bp.answers ?? []), ...state.log.filter((e) => e.by !== 'record').map((e) => answerOf(e, persona))] }
  for (const [id, amount] of Object.entries(state.rec ?? {})) { const x = recordOf(app, id); if (x) x.r[AMOUNT_FIELD[x.kind]] = amount }
  // The app's own fields edited in a record's sheet are saved on the record (the plan does not read them).
  for (const [id, f] of Object.entries(state.appf ?? {})) { const x = recordOf(app, id); if (x) x.r.appFields = { ...(x.r.appFields ?? {}), ...f } }
  if (state.approved) fp.onboarding = { ...(fp.onboarding ?? { v: 1 }), tour: { stop: null, paused: false, ...(fp.onboarding?.tour ?? {}), status: { ...(fp.onboarding?.tour?.status ?? {}), budget: 'done' } } }
  return app
}

const memo = new Map()
const remember = (key, make) => {
  if (memo.has(key)) return memo.get(key)
  if (memo.size > 3000) memo.clear()
  const v = make()
  memo.set(key, v)
  return v
}

/** The inputs that change the plan; screen, sheet and panel choices do not. */
const planKey = (s) => JSON.stringify([s.pid, s.cur, s.country, s.rec, s.added, s.intent, s.intentGoal, s.newGoals, s.log, s.tell.lines, s.man.lines, s.man.edits, s.man.paid, s.edits, s.debtOrder, s.trims, s.scenario, s.snap, s.approved, s.appf ?? {}])

export function compute(state) {
  return remember(`plan:${planKey(state)}`, () => {
    const persona = personOf(state.pid)
    const app = appOf(state)
    const read = fromApp(app, { at: AT })
    // The start: before any builder answer (what the records and budgetProfile.planner hold).
    const start = fromApp({ ...app, profile: { ...app.profile, financialProfile: { ...app.profile.financialProfile, budgetProfile: { planner: app.profile.financialProfile.budgetProfile.planner } } } }, { at: AT }).profile
    const profile = structuredClone(read.profile)
    // Build it yourself changes amounts on lines already held, and what a line is paid with (D40).
    // An amount typed over Buddgy's estimate is the person's own figure: it is no longer labelled as the estimate.
    for (const list of [profile.spend ?? [], profile.irregular ?? []]) for (const r of list) if (state.man.edits[r.id] !== undefined && r.value?.amt !== undefined) { r.value = { ...r.value, amt: state.man.edits[r.id] }; if (r.prov?.basis) r.prov = typed }
    for (const r of profile.spend ?? []) if (state.man.paid && r.id in state.man.paid) { if (state.man.paid[r.id]) r.paidBy = state.man.paid[r.id]; else delete r.paidBy }
    // The reviewer's "first income 2,000 lower or higher" (a test switch, not an answer).
    if (state.edits.income && profile.incomes?.[0]) profile.incomes[0].value.amt = Math.max(0, profile.incomes[0].value.amt + state.edits.income)
    const snap = state.snap === 'later' ? LATER_PRICES : SNAPSHOT
    // The what-if runs are only on the plan screen (sensitivityOf), so every other render skips them.
    const plan = buildPlan(profile, snap, { scenario: state.scenario, reference: persona.reference, sensitivity: false })
    return { persona, app, base: read.profile, profile, start, plan, snap, results: read.results }
  })
}

/** The full plan with its what-ifs, worked out only where a screen needs them (the plan, Ask Buddgy). */
export function fullPlan(state) {
  return remember(`full:${planKey(state)}`, () => {
    const c = compute(state)
    return buildPlan(c.profile, c.snap, { scenario: state.scenario, reference: c.persona.reference, options: false })
  })
}
export const sensitivityOf = (state) => fullPlan(state).sensitivity

/** "Prices updated": the person's own plan on the day's prices against the later, invented ones. */
export function pricesFor(state) {
  return remember(`prices:${planKey({ ...state, snap: 'now' })}`, () => pricesUpdated(compute({ ...state, snap: 'now' }).profile, SNAPSHOT, LATER_PRICES, { scenario: state.scenario }))
}

/** Manual mode stands on the same profile as the guided path: one source of truth. */
export const manualPlan = (state) => compute(state)

/** The empty state: the same person before any income is known. */
export function emptyPlan(state) {
  return remember(`empty:${state.pid}`, () => {
    const p = structuredClone(compute({ ...state, log: [], rec: {}, added: [] }).start)
    p.incomes = []
    return buildPlan(p, SNAPSHOT, { sensitivity: false, options: false })
  })
}

/** The builder's topics (document 25): the progress bar's segments, in order. "plan" is the end: the plan itself. */
export const TOPICS = ['home', 'everyday', 'debts', 'goals', 'plan']
const TOPIC_OF = { income: 'home', housing: 'home', utilities: 'home', food: 'everyday', transport: 'everyday', household: 'everyday', children: 'everyday', lifestyle: 'everyday', subscriptions: 'everyday', health: 'everyday', debts: 'debts', savings: 'goals', irregular: 'goals', goals: 'goals' }
export const topicOf = (q) => TOPIC_OF[q?.domain] ?? 'everyday'
const byTopic = (list) => list.map((q, i) => [q, i]).sort(([a, i], [b, j]) => TOPICS.indexOf(topicOf(a)) - TOPICS.indexOf(topicOf(b)) || i - j).map(([q]) => q)

/** Open questions in the order they are offered: grouped by topic (the engine's order kept inside each), skipped ones
 * at the end, "not sure" left out. */
export function queueOf(c, state) {
  const qs = c.plan.questions
  const fresh = byTopic(qs.filter((q) => !state.skip[q.id]))
  const n = (q) => Number(String(state.skip[q.id]).split(':')[1] ?? 0)
  const later = qs.filter((q) => String(state.skip[q.id]).startsWith('later')).sort((a, b) => n(a) - n(b))
  return [...fresh, ...later]
}
/** The questions not yet answered, skipped or estimated in this pass: the builder walks only these. */
export const freshOf = (c, state) => queueOf(c, state).filter((q) => !state.skip[q.id])

/** The person's own recorded answer to this question, if they have one and have not given it yet. */
export function personaAnswer(persona, state, qid) {
  const i = persona.answers.findIndex((a, j) => a.q === qid && !state.log.some((e) => e.by === 'persona' && e.i === j))
  return i === -1 ? null : { i, facts: persona.answers[i].facts }
}

/** The order of what is owed as the person has ranked it; until then Buddgy's suggested order (D44), anything new after. */
export function rankOrder(c, state) {
  const ids = c.plan.alloc.owed.map((o) => o.id)
  const mine = (state.debtOrder ?? []).filter((id) => ids.includes(id))
  const suggested = (c.plan.alloc.suggestedOrder ?? ids).filter((id) => ids.includes(id) && !mine.includes(id))
  return [...mine, ...suggested, ...ids.filter((id) => !mine.includes(id) && !suggested.includes(id))]
}

/** The library groups with their categories, for manual building and custom lines. */
export const LIBRARY = Object.entries(GROUPS).map(([g, label]) => ({ g, label, cats: Object.entries(CATS).filter(([k]) => k.startsWith(`${g}.`)).map(([k, v]) => ({ cat: k, label: v.label, need: v.need })) }))

/** What is left after what must be paid this month (FreeCapsule): income less needs, dated bills and what is owed. */
export function mustOf(plan) { return plan.alloc.parts.filter((p) => ['needs', 'known', 'owed'].includes(p.tier)).reduce((t, p) => t + p.want, 0) }
export const leftOf = (plan) => plan.alloc.income - mustOf(plan)

/**
 * Why "% known" went down after an answer (D42): the line that is new and not known, by name. Null when it did not go
 * down. `before` and `after` are plan.quality.known.
 */
export function knownDrop(before, after) {
  if (!before || !after || before.percent === null || after.percent === null || after.percent >= before.percent) return null
  const had = new Set(before.lines.filter((l) => !l.known).map((l) => l.id))
  const fresh = after.lines.find((l) => !l.known && !had.has(l.id))
  return fresh ? { part: fresh.missing ?? null, label: fresh.missing ? null : fresh.label } : null
}

const RECORD_DOMAINS = ['incomes', 'accounts', 'cards', 'debts', 'goals', 'spend']
const same = (a, b) => stable(a) === stable(b)
/**
 * Rule 6: what an answer given in a record's sheet writes. The answer is applied to the adapter's profile; each record
 * it changed or added that the app has a record for is written onto that app record (every field the sheet showed,
 * through writeRecord); a record it removed is removed. What has no record (an answered question, a planner record)
 * goes to budgetProfile.planner. Null when the engine refuses the answer.
 */
export function recordWrite(state, entry) {
  const c = compute(state)
  const before = c.base
  const r = applyAnswers(before, [answerOf(entry, c.persona)], AT)
  if (r.results[0].result !== 'applied') return null
  const after = r.profile
  const kindOf = (id) => recordOf(c.app, id)
  const w = { writes: [], adds: [], dels: [], answered: (after.answered ?? []).filter((x) => !(before.answered ?? []).includes(x)), planner: {}, plannerUpserts: {}, plannerDels: [] }
  for (const domain of [...RECORD_DOMAINS, 'irregular', 'gameya', 'longterm']) {
    const was = new Map((before[domain] ?? []).map((x) => [x.id, x]))
    for (const e of after[domain] ?? []) {
      const old = was.get(e.id)
      was.delete(e.id)
      if (old && same(old, e)) continue
      const own = kindOf(e.id)
      const x = RECORD_DOMAINS.includes(domain) ? appRecordOf(domain, e, after.planCur) : null
      if (own) w.writes.push({ kind: own.kind, rec: writeRecord(own.kind, own.r, e, after.planCur, domain) })
      else if (x && !old) w.adds.push({ kind: x.kind, rec: writeRecord(x.kind, null, e, after.planCur, domain) })
      else (w.plannerUpserts[domain] ??= []).push(e)
    }
    for (const id of was.keys()) (kindOf(id) ? w.dels : w.plannerDels).push(id)
  }
  // The app's own fields the sheet showed (recmap.APP_OPTS and typed ones) go on the records it wrote.
  if (entry.appFields) for (const x of [...w.writes, ...w.adds]) x.rec = { ...x.rec, appFields: { ...(x.rec.appFields ?? {}), ...entry.appFields } }
  for (const k of Object.keys({ ...before, ...after })) if (![...RECORD_DOMAINS, 'irregular', 'gameya', 'longterm', 'answered', 'id', 'country', 'planCur'].includes(k) && !same(before[k], after[k])) w.planner[k] = after[k] ?? null
  return w
}
/** Lays one record write onto the app-shaped state (records) and budgetProfile.planner (the rest). */
function applyWrite(app, planner, w) {
  for (const { kind, rec } of w.writes) app[kind] = app[kind].map((x) => (x.id === rec.id ? rec : x))
  for (const { kind, rec } of w.adds) app[kind] = [...(app[kind] ?? []), rec]
  for (const id of w.dels) for (const kind of RECORD_KINDS) app[kind] = (app[kind] ?? []).filter((x) => x.id !== id)
  if (w.answered.length) planner.answered = [...new Set([...(planner.answered ?? []), ...w.answered])]
  for (const [k, v] of Object.entries(w.planner)) { if (v === null) delete planner[k]; else planner[k] = v }
  for (const [domain, list] of Object.entries(w.plannerUpserts)) planner[domain] = [...(planner[domain] ?? []).filter((x) => !list.some((y) => y.id === x.id)), ...list]
  for (const id of w.plannerDels) for (const d of ['debts', 'accounts', 'goals', 'spend', 'irregular', 'gameya', 'longterm', 'cards', 'incomes']) if (planner[d]) planner[d] = planner[d].filter((x) => x.id !== id)
}
