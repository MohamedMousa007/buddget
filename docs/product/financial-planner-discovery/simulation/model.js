// Everything the page shows, computed from the state. Pure and memoised: the same state always gives the same object,
// and nothing here touches the DOM, so Node can run every screen.
import { buildPlan, pricesUpdated } from './engine/plan.js'
import { resolve, apply, answerChecked, answerFromFields, questionTarget } from './intake/resolve.js'
import { CATS, GROUPS } from './engine/catalog.js'
import { SNAPSHOT } from './data/snapshot.js'
import { LATER_PRICES } from './demo-market.js'
import { PEOPLE, ALL_PEOPLE } from './demo-people.js'
import { readNumber } from './intake/typed.js'

export const AT = '2026-12-01'
/** The happy state (cheer, confetti, Buddgy happy): everything fits, everyday spending as lived included (verdict.fits). */
// A dated cash gap (timing_gap) can still "fit" by the month (verdict.fits true): the happy state also needs status ok.
export const fitsOf = (plan) => (plan.verdict?.fits === undefined || plan.verdict.fits === true) && plan.status === 'ok'
export const livingShortOf = (plan) => (plan.status === 'ok' && plan.verdict?.livingShort > 0 ? plan.verdict.livingShort : 0)
export const personOf = (pid) => ALL_PEOPLE.find((p) => p.id === pid) ?? PEOPLE[0]
const tapped = { source: 'question', status: 'confirmed', at: AT }

/** Adds days to an ISO date. */
export function addDays(iso, d) {
  const t = new Date(`${iso}T00:00:00Z`)
  t.setUTCDate(t.getUTCDate() + d)
  return t.toISOString().slice(0, 10)
}
export const weekdayOf = (iso) => new Date(`${iso}T00:00:00Z`).getUTCDay()
/** The first date on or after AT that falls on weekday w (0 = Sunday). */
export const nextWeekday = (w) => addDays(AT, (w - weekdayOf(AT) + 7) % 7)

/** A typed amount: digits (Western or Arabic-Indic), commas allowed. Returns a number, or null when it is not one. */
export function parseAmount(raw) {
  // One reader for typed numbers (intake/typed.js): ٥٠٠٠, ٥٬٠٠٠٫٥٠ and 5,000 are the same amount.
  const n = readNumber(String(raw ?? ''))
  return n !== null && n >= 0 && n <= 100000000 ? n : null
}

/** The cadence an income gets when the user taps a frequency chip. */
export function cadenceFor(type, old = {}) {
  if (type === 'weekly') return { type, anchor: old.anchor && old.type === 'weekly' ? old.anchor : nextWeekday(4) }
  if (type === 'biweekly') return { type, anchor: old.anchor && old.type === 'biweekly' ? old.anchor : addDays(AT, 3) }
  if (type === 'semimonthly') return { type, days: old.days ?? [1, 15] }
  if (type === 'monthly') return { type, day: old.day ?? 1 }
  return { type: 'irregular' }
}

/** The onboarding records as edited on screens 3 and 4, laid over the person's own. */
function onboarding(state, persona) {
  const p = structuredClone(persona.base)
  if (state.cur) p.planCur = state.cur
  if (state.country) p.country = state.country
  const cur = p.planCur
  p.incomes = (p.incomes ?? []).map((i) => {
    const e = state.inc[i.id]
    if (!e) return i
    const next = { ...i, value: { amt: e.amt ?? i.value.amt, cur: e.cur ?? i.value.cur } }
    if (e.cadence) next.cadence = e.cadence
    if (e.low !== undefined) next.low = { amt: e.low, cur: next.value.cur }
    if (e.byMonth) next.byMonth = e.byMonth
    return shapeIncome(next)
  })
  for (const x of state.extraInc) if (x.amt) p.incomes.push(shapeIncome({ id: x.id, label: x.label || 'Another income', value: { amt: x.amt, cur: x.cur ?? cur }, cadence: x.cadence, low: x.low ? { amt: x.low, cur: x.cur ?? cur } : undefined, net: true, stability: 'fixed', accountId: null, prov: tapped }))
  p.accounts = [...(p.accounts ?? []), ...state.extraAcc.map((a) => ({ id: a.id, label: a.label || 'Account', type: a.type, role: a.type === 'savings' ? 'savings' : 'spending', balance: { amt: a.bal ?? 0, cur: a.cur ?? cur }, prov: tapped }))]
  const ids = new Set(p.accounts.map((a) => a.id))
  p.cards = [...(p.cards ?? []), ...state.extraCards.map((k) => ({ id: k.id, label: k.label || 'Card', type: k.type, accountId: ids.has(k.on) ? k.on : null, prov: tapped }))]
  return p
}

// The cadence decides the rest: a varying income is 'variable'; a month-by-month income stays seasonal only while monthly.
function shapeIncome(i) {
  const out = { ...i }
  if (out.low === undefined) delete out.low
  if (out.cadence.type === 'irregular') out.stability = 'variable'
  else if (out.byMonth && out.cadence.type === 'monthly') out.stability = 'seasonal'
  else { delete out.byMonth; if (out.stability !== 'fixed') out.stability = 'fixed' }
  if (out.cadence.type !== 'irregular') delete out.low
  return out
}

/** The words as they stand now: the person's own edits replace the recorded transcript. */
export const wordsOf = (state, persona) => state.words.text ?? persona.narrative?.text ?? ''
/** The cards' sources: the recorded ones, changed where the person's edit was taken, plus cards for new numbers. */
export function candidatesOf(state, persona) {
  return [...(persona.candidates ?? []).map((c) => (state.words.edits[c.id] ? { ...c, ...state.words.edits[c.id] } : c)), ...state.words.extra]
}

/** The facts a logged answer stands for, read against the profile at the moment it is applied. */
function factsOf(entry, profile, persona) {
  if (entry.by === 'persona') return persona.answers[entry.i]?.facts ?? []
  if (entry.by === 'remove') { const t = questionTarget(profile, entry.q); return t ? [{ domain: t.domain, remove: true }] : [] }
  if (entry.by === 'choice') return [{ choice: entry.n }]
  return entry.facts ?? []
}

/** Applies the answers in order. Each one's outcome is kept: an answer the engine refuses changes nothing, and says why. */
function applyLog(profile, log, persona) {
  let p = profile
  const results = []
  for (const e of log) {
    if (e.by === 'leaveout') {
      const id = e.q.slice(5)
      p = { ...p, pending: (p.pending ?? []).filter((x) => x.id !== id), rejected: [...(p.rejected ?? []), { id, quote: null, at: AT }], answered: [...new Set([...(p.answered ?? []), e.q])] }
      if (!p.pending.length) delete p.pending
      results.push({ q: e.q, result: 'applied' })
      continue
    }
    const r = e.by === 'fields' ? answerFromFields(p, e.q, e.values, { question: e.question, at: AT, asOf: AT }) : answerChecked(p, e.q, factsOf(e, p, persona), { at: AT })
    results.push({ q: e.q, result: r.result, reason: r.reason ?? null })
    p = r.profile
  }
  return { profile: p, results }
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
const planKey = (s) => JSON.stringify([s.cur, s.country, s.words, s.pid, s.told, s.decisions, s.log, s.inc, s.extraInc, s.extraAcc, s.extraCards, s.man.lines, s.man.edits, s.man.paid, s.edits, s.debtOrder, s.trims, s.scenario, s.snap])

export function compute(state) {
  return remember(`plan:${planKey(state)}`, () => {
    const persona = personOf(state.pid)
    const start = onboarding(state, persona)
    const proposals = persona.candidates ? resolve(start, candidatesOf(state, persona), { utterance: wordsOf(state, persona), planCur: start.planCur }) : []
    let profile = state.told && persona.candidates ? apply(start, proposals, state.decisions, { source: persona.narrative.mode, at: AT, utterance: `${persona.id}.u1` }) : start
    const logged = applyLog(profile, state.log, persona)
    profile = structuredClone(logged.profile)
    // Building it yourself writes into the same profile: changed amounts on lines already held, and lines from the library.
    for (const list of [profile.spend ?? [], profile.irregular ?? []]) for (const r of list) if (state.man.edits[r.id] !== undefined && r.value?.amt !== undefined) r.value = { ...r.value, amt: state.man.edits[r.id] }
    // What a line is paid with, chosen in Build it yourself (D40): a credit card id, or cash and account.
    for (const r of profile.spend ?? []) if (state.man.paid && r.id in state.man.paid) { if (state.man.paid[r.id]) r.paidBy = state.man.paid[r.id]; else delete r.paidBy }
    const added = state.man.lines.filter((l) => l.amt > 0).map((l) => ({ id: `sp.man.${l.id}`, cat: l.cat, label: l.label, value: { amt: l.amt, cur: l.cur ?? profile.planCur }, cadence: { type: 'monthly' }, prov: tapped, ...(state.man.paid?.[`sp.man.${l.id}`] ? { paidBy: state.man.paid[`sp.man.${l.id}`] } : {}) }))
    if (added.length) profile.spend = [...(profile.spend ?? []), ...added]
    const e = state.edits
    if (e.income && profile.incomes[0]) profile.incomes[0].value.amt = Math.max(0, profile.incomes[0].value.amt + e.income)
    profile.prefs = {
      ...(profile.prefs ?? {}),
      ...(e.strategy ? { debtStrategy: e.strategy } : {}), ...(e.horizon ? { reserveHorizonMonths: e.horizon } : {}),
      ...(state.debtOrder ? { debtOrder: state.debtOrder } : {}),
      ...(Object.keys(state.trims).length ? { trims: { ...(profile.prefs?.trims ?? {}), ...state.trims } } : {}),
    }
    const snap = state.snap === 'later' ? LATER_PRICES : SNAPSHOT
    // The what-if runs are only on the plan screen (sensitivityOf), so every other render skips them.
    const plan = buildPlan(profile, snap, { scenario: state.scenario, reference: persona.reference, sensitivity: false })
    return { persona, proposals, profile, start, plan, snap, results: logged.results }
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
    const p = structuredClone(personOf(state.pid).base)
    p.incomes = []
    return buildPlan(p, SNAPSHOT, { sensitivity: false, options: false })
  })
}

/** Open questions in the order they are offered: not-yet-skipped first, "later" ones at the end, "not sure" left out. */
export function queueOf(c, state) {
  const qs = c.plan.questions
  const fresh = qs.filter((q) => !state.skip[q.id])
  const n = (q) => Number(String(state.skip[q.id]).split(':')[1] ?? 0)
  const later = qs.filter((q) => String(state.skip[q.id]).startsWith('later')).sort((a, b) => n(a) - n(b))
  return [...fresh, ...later]
}

/** The person's own recorded answer to this question, if they have one and have not given it yet. */
export function personaAnswer(persona, state, qid) {
  const i = persona.answers.findIndex((a, j) => a.q === qid && !state.log.some((e) => e.by === 'persona' && e.i === j))
  return i === -1 ? null : { i, facts: persona.answers[i].facts }
}

/** The order of what is owed as the person has ranked it, with anything new or unranked after it. */
export function rankOrder(c, state) {
  const ids = c.plan.alloc.owed.map((o) => o.id)
  const mine = (state.debtOrder ?? []).filter((id) => ids.includes(id))
  return [...mine, ...ids.filter((id) => !mine.includes(id))]
}

/** The library groups with their categories, for manual building and custom lines. */
export const LIBRARY = Object.entries(GROUPS).map(([g, label]) => ({ g, label, cats: Object.entries(CATS).filter(([k]) => k.startsWith(`${g}.`)).map(([k, v]) => ({ cat: k, label: v.label, need: v.need })) }))

/** What is left after what must be paid this month (FreeCapsule): income less needs, dated bills and what is owed. */
export function mustOf(plan) { return plan.alloc.parts.filter((p) => ['needs', 'known', 'owed'].includes(p.tier)).reduce((t, p) => t + p.want, 0) }
export const leftOf = (plan) => plan.alloc.income - mustOf(plan)
