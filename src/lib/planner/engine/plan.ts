import type { BuildOptions, Loose, Plan, Profile, Snapshot, SpareProposal } from '../types'
import { POLICY } from '../policy'
import { normalize } from './normalize'
import { allocate, SCENARIOS, SCENARIO_LABEL, INTENTS } from './allocate'
import { cashflow } from './cashflow'
import { payoffPlan, proposed } from './debts'
import { project } from './project'
import { readiness } from './readiness'
import { REFERENCE } from '../reference'
import { nextQuestions, mentioned } from './questions'
import { cardOutlook } from './cards'
import { hash, unitOf, convert, fmt } from '../money'
import { marketFor } from '../market/packs'
import { keyed, namesOf } from '../keys'
import { addMonths, monthsUntil } from '../schedule'

export const ENGINE_VERSION = 'sim-0.4'

const fundedOf = (alloc: Loose, id: Loose) => alloc.lines.find((l: Loose) => l.id === id)?.funded ?? 0
const monthsTo = (asOf: Loose, date: Loose) => (date === null ? null : date <= asOf ? 0 : monthsUntil(asOf, date))

const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const dayText = (iso: Loose) => (iso ? `${Number(iso.slice(8, 10))} ${MON[Number(iso.slice(5, 7)) - 1]} ${iso.slice(0, 4)}` : null)
/** A dated payment funded under K6: the arithmetic in one sentence, and its two dates named for what they are. */
function setAsideOf(n: Loose, alloc: Loose, d: Loose, fullBy: Loose) {
  if (!d.once || d.once.past || !d.legalRisk) return null
  const line = alloc.lines.find((l: Loose) => l.id === `${d.id}#min`)
  if (!line) return null
  const months = monthsUntil(n.asOf, d.once.date)
  const text = `${fmt(d.once.amount, n.planCur)} is due on ${dayText(d.once.date)}, in ${months} month${months === 1 ? '' : 's'}, so ${fmt(line.want, n.planCur)} a month is set aside.`
  const fullByText = dayText(fullBy)
  const dateText = fullBy ? `Set aside in full by ${fullByText}; paid on ${dayText(d.once.date)}.` : `Paid on ${dayText(d.once.date)}; not set aside in full before then on this plan.`
  return { amount: d.once.amount, due: d.once.date, months, perMonth: line.want, fullBy, fullByText, text, strings: keyed('debt.setAside', text), dateText, dateStrings: keyed('debt.setAside.dates', dateText) }
}

function withSetAside(out: Loose, alloc: Loose) {
  for (const d of out.perDebt) if (d.setAside) { const l = alloc.lines.find((x: Loose) => x.id === `${d.id}#min`); if (l) l.why = { text: d.setAside.text, strings: d.setAside.strings } }
  return out
}

/** D45: "Charged to cards, not paid yet": the month's card purchases, interest and fees, shown beside spending. */
function chargedOf(cards: Loose) {
  const sum = (k: Loose) => cards.reduce((t: Loose, c: Loose) => t + (c[k] ?? 0), 0)
  const spending = sum('spendMonthly'), interest = sum('interestMonthly'), fees = sum('feesMonthly')
  return { spending, interest, fees, notPaid: spending + interest + fees }
}

function debtOutlook(n: Loose, alloc: Loose, proj: Loose, policy: Loose) {
  const monthlyOf = (d: Loose) => (d.scheduled ? fundedOf(alloc, `${d.id}#min`) : fundedOf(alloc, `${d.id}#flex`))
  const items = n.debts.filter((d: Loose) => d.balance > 0).map((d: Loose) => ({ ...d, monthly: monthlyOf(d) }))
  const extra = alloc.lines.filter((l: Loose) => l.kind === 'debt_extra').reduce((s: Loose, l: Loose) => s + l.funded, 0)
  const run = (x: Loose, strategy: Loose) => payoffPlan(items, x, strategy, policy.payoffMaxMonths)
  const chosen = run(extra, alloc.strategy)
  const of = (id: Loose) => chosen.debts.find((x: Loose) => x.id === id)
  return {
    extra, chosen, minimumOnly: run(0, alloc.strategy), avalanche: run(extra, 'avalanche'), snowball: run(extra, 'snowball'),
    // D44: the smartest order, proposed (the avalanche run gives its interest and dates, the snowball run the other order).
    proposedOrder: [...items].sort(proposed).map((d) => d.id),
    perDebt: n.debts.map((d: Loose) => {
      // Inside the projection the date comes from the roll-forward; beyond it, from the payoff run at today's funding.
      // A debt paid out of money the person sends to family is paid: its own payment and schedule give its date.
      const own = d.paidFrom && d.ownMonthly > 0 ? payoffPlan([{ ...d, monthly: d.ownMonthly }], 0, alloc.strategy, policy.payoffMaxMonths).debts[0] : null
      const date = own ? (own.months !== null && !own.never ? addMonths(n.asOf, own.months) : null) : proj.debts.find((x: Loose) => x.id === d.id)?.date ?? null
      const o = own ?? of(d.id)
      // QA1-1b: where the roll-forward gives the date, it also gives the interest, so one row never mixes two runs (a
      // flat-rate or instalment plan keeps its contract interest; beyond the projection the payoff run gives both).
      const projected = !own && date && !d.flat && d.kind !== 'installment' && !d.balanceUnknown ? proj.debts.find((x: Loose) => x.id === d.id)?.interest ?? null : null
      return {
        id: d.id, label: d.label, creditor: d.creditor, kind: d.kind, standing: d.standing, balance: d.balance, orig: d.orig, conv: d.conv,
        apr: d.apr, effApr: d.effApr, rateType: d.rateType, aprUnknown: d.aprUnknown, balanceUnknown: d.balanceUnknown, negAm: d.negAm, costly: d.costly,
        monthly: own ? d.ownMonthly : monthlyOf(d), paidFrom: d.paidFrom ?? null, cardSpend: d.cardSpend ?? 0, date, months: d.cardSpend && !date ? null : own ? own.months : date ? monthsTo(n.asOf, date) : o?.months ?? null, beyondProjection: !date && Boolean(o?.months),
        // A debt the payment never clears has no interest total: it would be a figure for a debt that never ends.
        interest: o?.never && !date ? null : projected ?? o?.interest ?? 0, interestIncluded: !d.aprUnknown, contractual: Boolean(d.flat), never: d.balanceUnknown || (date && !own) ? false : o?.never ?? false,
        paymentUnknown: d.paymentUnknown, legalRisk: d.legalRisk, once: d.once, flatMismatch: d.flatMismatch, limit: d.limit, fromCard: d.fromCard,
        // A family debt the lender expects back by a date: late when the plan clears it after that date, or not at all.
        expectedBy: d.expected ? addMonths(n.asOf, d.expectMonths) : null,
        late: d.expected && (date === null || date > addMonths(n.asOf, d.expectMonths)),
        setAside: setAsideOf(n, alloc, d, date),
      }
    }),
  }
}

function goalOutlook(n: Loose, alloc: Loose, proj: Loose, options: Loose) {
  return n.goals.map((g: Loose) => {
    const funded = fundedOf(alloc, g.id)
    const date = proj.goals.find((x: Loose) => x.id === g.id)?.date ?? null
    return {
      id: g.id, label: g.label, targetToday: g.targetToday, target: g.target, indexed: g.indexed, indexedBy: g.indexedBy, saved: g.saved, inflow: g.inflow, remaining: g.remaining,
      deadline: g.deadline, past: g.past, needed: g.pace, targetRange: g.targetRange, funded, shortBy: Math.max(0, g.pace - funded),
      date, months: monthsTo(n.asOf, date), onTime: g.deadline && !g.past ? date !== null && date <= g.deadline : null,
      options: options[g.id] ?? null, payDays: g.payDays ?? null, beforePayday: Boolean(g.beforePayday), fewerPaydays: Boolean(g.fewerPaydays),
    }
  })
}

/** For a goal that is late or unfunded: the earliest date on this plan, and the date if it were put first. */
function goalOptions(n: Loose, alloc: Loose, proj: Loose, policy: Loose, snap: Loose, scenario: Loose, prefs: Loose) {
  const out: Loose = {}
  const top = Math.min(0, ...n.goals.map((g: Loose) => g.priority)) - 1
  for (const g of n.goals) {
    if (g.past || !g.remaining) continue
    const date = proj.goals.find((x: Loose) => x.id === g.id).date
    const late = date === null || (g.deadline && date > g.deadline) || fundedOf(alloc, g.id) === 0
    if (!late) continue
    const first = project({ ...n, goals: n.goals.map((x: Loose) => (x.id === g.id ? { ...x, priority: top } : x)) }, policy, snap, scenario, prefs)
    const firstDate = first.goals.find((x: Loose) => x.id === g.id).date
    const slips = n.goals.filter((x: Loose) => x.id !== g.id).map((x: Loose) => ({ id: x.id, label: x.label, from: proj.goals.find((y: Loose) => y.id === x.id).date, to: first.goals.find((y: Loose) => y.id === x.id).date }))
      .filter((x: Loose) => x.from !== x.to && (x.to === null || (x.from !== null && x.to > x.from)))
    out[g.id] = { earliest: date, first: firstDate, slips, until: proj.until }
  }
  return out
}

/** Known costs: will the money be there on the due date (from the roll-forward), and how much is first-year catch-up. */
function sinkingOutlook(n: Loose, alloc: Loose, proj: Loose) {
  return n.irregular.map((x: Loose) => {
    const funded = fundedOf(alloc, x.id)
    const p = proj.known.find((k: Loose) => k.id === x.id)
    return {
      id: x.id, label: x.label, amount: x.amount, due: x.due, past: x.past, saved: x.saved, inflow: x.inflow, fromCash: x.fromCash, pace: x.pace, steady: x.steady, paceAfter: x.paceAfter, funded,
      shortAtDue: x.past ? x.amount : p?.short ?? 0, catchUp: x.paceAfter !== null && !x.past ? Math.max(0, x.pace - x.paceAfter) * x.months : 0,
    }
  })
}

function reserveOutlook(n: Loose, alloc: Loose, proj: Loose) {
  return {
    ...n.reserve, starterFunded: fundedOf(alloc, 'reserve.starter'), fullFunded: fundedOf(alloc, 'reserve.full'),
    starterDate: proj.reserve.starterDate, fullDate: proj.reserve.fullDate,
    starterMonths: monthsTo(n.asOf, proj.reserve.starterDate), fullMonths: monthsTo(n.asOf, proj.reserve.fullDate),
  }
}

function summarise(n: Loose, alloc: Loose) {
  const trimmed = alloc.lines.filter((l: Loose) => l.kind === 'spend' && l.trim > 0)
  return { mode: alloc.mode, shortfall: alloc.shortfall, free: alloc.free, undistributed: alloc.undistributed, trims: trimmed.reduce((s: Loose, l: Loose) => s + l.trim, 0), trimmed: trimmed.map((l: Loose) => ({ id: l.id, label: l.label, by: l.trim })) }
}

const UNMET_TIERS = ['catchup', 'starter', 'costly', 'reserve', 'goals']
/** Which projected date an allocation part moves, for "what it buys and by when". */
function dateOf(proj: Loose, part: Loose) {
  if (part.id === 'reserve.starter') return proj.reserve.starterDate
  if (part.id === 'reserve.full') return proj.reserve.fullDate
  if (part.kind === 'goal') return proj.goals.find((g: Loose) => g.id === part.ref)?.date ?? null
  if (part.kind === 'debt_extra' || part.kind === 'debt_flex') return proj.debts.find((d: Loose) => d.id === part.ref)?.date ?? null
  return undefined
}

/**
 * Suggested trims (A3, K1): computed from what the steps after lifestyle still need, largest effect first. Each takes at
 * most `suggestedTrimShare` of one line, says what the money would buy, and, with `withDates`, by when. Nothing is
 * trimmed unless the user accepts it (prefs.trims).
 */
function suggestTrims(n: Loose, policy: Loose, snap: Loose, prefs: Loose, base: Loose, baseProj: Loose, withDates: Loose) {
  const unmet = base.parts.filter((p: Loose) => UNMET_TIERS.includes(p.tier)).reduce((s: Loose, p: Loose) => s + (p.want - p.funded), 0)
  if (unmet <= 0 || base.mode === 'shortfall') return []
  const out = []
  for (const l of base.lines.filter((x: Loose) => x.kind === 'spend' && x.tier === 'living' && !x.protect && x.funded > 0)) {
    const by = Math.min(Math.round(l.funded * policy.suggestedTrimShare), unmet)
    if (by <= 0) continue
    const had = prefs.trims?.[l.id]
    const trims = { ...(prefs.trims ?? {}), [l.id]: (had && typeof had === 'object' ? Math.round((had.amt ?? 0) * unitOf(n.planCur)) : had ?? 0) + by }
    const a = allocate(n, policy, snap, 'chosen', { ...prefs, trims })
    const buys = a.parts.filter((p: Loose) => UNMET_TIERS.includes(p.tier)).map((p: Loose) => ({ p, gain: p.funded - (base.parts.find((x: Loose) => x.id === p.id)?.funded ?? 0) })).filter((x: Loose) => x.gain > 0)
      .map(({ p, gain }: Loose) => ({ id: p.id, tier: p.tier, kind: p.kind, ref: p.ref ?? null, label: a.lines.find((x: Loose) => x.id === p.id || x.id === p.ref || x.id === `${p.ref}#min`)?.label ?? p.id, amount: gain }))
    out.push({ id: `trim:${l.id}`, lineId: l.id, label: l.label, by, buys, part: buys[0] ?? null })
  }
  out.sort((a, b) => b.by - a.by || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))
  if (withDates) {
    for (const t of <Loose[]>out) {
      if (!t.part) continue
      const had = prefs.trims?.[t.lineId]
      const proj = project(n, policy, snap, 'chosen', { ...prefs, trims: { ...(prefs.trims ?? {}), [t.lineId]: (had && typeof had === 'object' ? Math.round((had.amt ?? 0) * unitOf(n.planCur)) : had ?? 0) + t.by } })
      const before = dateOf(baseProj, t.part)
      if (before !== undefined) t.reaches = { what: t.part.label, before, after: dateOf(proj, t.part) }
      else {
        const k = (x: Loose) => x.known.find((y: Loose) => y.id === t.part.ref)
        t.reaches = { what: t.part.label, due: k(baseProj)?.due ?? null, shortBefore: k(baseProj)?.short ?? null, shortAfter: k(proj)?.short ?? null }
      }
    }
  }
  return out
}

/** The trims a version of the month applies: none, the user's own, or the user's own plus every suggestion. */
function prefsFor(scenario: Loose, prefs: Loose, suggestions: Loose) {
  if (scenario === 'current') return { ...prefs, trims: {} }
  if (scenario === 'chosen') return prefs
  const trims = { ...(prefs.trims ?? {}) }
  const minor = (x: Loose) => (x && typeof x === 'object' ? Math.round((x.amt ?? 0) * unitOf(x.cur)) : x ?? 0)
  for (const t of suggestions) trims[t.lineId] = minor(trims[t.lineId]) + t.by
  return { ...prefs, trims }
}

/** What breaks first if a named input moves. Each variant is a full re-run of the same allocation, not an approximation. */
function sensitivity(profile: Loose, snap: Loose, policy: Loose, asOf: Loose, scenario: Loose, prefs: Loose, base: Loose) {
  const S = policy.sensitivity
  const pct = (x: Loose) => Math.round(Math.abs(1 - x) * 100)
  // No income, nothing to lower (QA2-9): "income 10% lower: still covered" would say nothing true.
  const variants = (base.n.incomeBasis > 0 ? S.income : []).map((x: Loose) => ({ id: `income-${pct(x)}`, label: `Income ${pct(x)}% lower`, income: x }))
  const local = snap.gold?.local21k
  const dearer = (x: Loose) => (x == null ? x : x * S.goldUp)
  if (snap.gold && base.n.debts.some((d: Loose) => d.conv?.via?.kind === 'gold')) variants.push({ id: `gold+${pct(S.goldUp)}`, label: `Gold ${pct(S.goldUp)}% dearer`, snap: { ...snap, gold: { ...snap.gold, perGram24k: snap.gold.perGram24k * S.goldUp, ...(local ? { local21k: { ...local, price: dearer(local.price), buy: dearer(local.buy), sell: dearer(local.sell) } } : {}) } } })
  const foreign = [...new Set(base.n.incomes.filter((i: Loose) => i.conv.via?.kind === 'fx').map((i: Loose) => i.conv.orig.cur))].sort()
  const weaker = (x: Loose) => (x == null ? x : x * S.fxDown)
  for (const c of <Loose[]>foreign) {
    // The snapshot's base currency has no row of its own: it weakens when every other rate rises.
    const fx = c === snap.base ? Object.fromEntries(Object.entries<Loose>(snap.fx ?? {}).map(([k, r]) => [k, { ...r, perUnit: r.perUnit / S.fxDown, buy: r.buy == null ? r.buy : r.buy / S.fxDown, sell: r.sell == null ? r.sell : r.sell / S.fxDown }]))
      : { ...snap.fx, [c]: { ...snap.fx[c], perUnit: snap.fx[c].perUnit * S.fxDown, buy: weaker(snap.fx[c].buy), sell: weaker(snap.fx[c].sell) } }
    variants.push({ id: `fx-${pct(S.fxDown)}:${c}`, label: `${c} ${pct(S.fxDown)}% weaker against ${profile.planCur}`, snap: { ...snap, fx } })
  }
  const tierTotals = (a: Loose) => a.parts.reduce((m: Loose, p: Loose) => ({ ...m, [p.tier]: (m[p.tier] ?? 0) + p.funded }), {})
  const before = tierTotals(base.alloc)
  return variants.map((v: Loose) => {
    const n = normalize(profile, v.snap ?? snap, policy, asOf)
    if (v.income) n.incomeBasis = Math.round(n.incomeBasis * v.income)
    const a = allocate(n, policy, v.snap ?? snap, scenario, prefs)
    const after = tierTotals(a)
    const owed = (x: Loose) => x.debts.reduce((s: Loose, d: Loose) => s + (d.balance ?? 0), 0)
    return { id: v.id, label: v.label, ...summarise(n, a), reduced: Object.keys(before).filter((t) => (after[t] ?? 0) < before[t]), debtChange: owed(n) - owed(base.n) }
  })
}

/**
 * One status, in this order (document 21, K2): shortfall when what must be paid exceeds income whatever the open
 * answers turn out to be; then needs_info while a critical question is open; then a timing gap; else ok.
 * `upside` is the most an open answer could add to income (a held-out income, a fallback slow month).
 */
export function statusOf(questions: Loose, alloc: Loose, cf: Loose, upside: Loose = 0) {
  if (alloc.mode === 'shortfall' && alloc.shortfall > upside) return 'shortfall'
  if (questions.some((q: Loose) => q.critical)) return 'needs_info'
  if (alloc.mode === 'shortfall') return 'shortfall'
  if (cf.timingGap > 0) return 'timing_gap'
  return 'ok'
}

/** The most the open answers could add to this month's money: a held-out income, a fallback slow month, a line an
 * answer could remove as already counted (an allowance overlap). */
function incomeUpside(profile: Loose, n: Loose, policy: Loose, snap: Loose, questions: Loose = []) {
  // QA1-16: income has not been asked yet, so an answer could cover any amount: nothing is short whatever it turns out to be.
  if (questions.some((q: Loose) => q.id === 'income.any')) return Infinity
  const removable = n.flags.overlap.reduce((s: Loose, id: Loose) => s + (n.lines.find((l: Loose) => l.id === id)?.monthly ?? 0), 0)
  const fallback = n.incomes.filter((i: Loose) => i.basisFallback).reduce((s: Loose, i: Loose) => s + i.typical - i.basis, 0)
  const bound = (v: Loose) => { const c: Loose = v?.amt ? convert(v, snap, n.planCur, 'in') : null; return c && !c.error ? Math.round(c.minor * policy.heldIncomeMonthlyFactor) : 0 }
  const held = n.heldOut.filter((h: Loose) => (profile.incomes ?? []).some((i: Loose) => i.id === h.id)).reduce((s: Loose, h: Loose) => s + bound(h.value), 0)
  // An income on a "same as this one?" card could still be a second income if the user says it is a different one.
  const pending = (profile.pending ?? []).filter((c: Loose) => c.domain === 'incomes').reduce((s: Loose, c: Loose) => s + Math.max(0, ...c.options.map((o: Loose) => bound(o.data?.value))), 0)
  return fallback + held + pending + removable
}

const MONTH_NAMES = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']

/**
 * D39: the lean month beside the usual one. `verdict` says whether needs and essential known costs are paid in it and,
 * only when the usual month has room, what to hold back from usual months; `cash` is the dated ledger re-run on the
 * lean month, reported only when it finds a gap.
 */
function leanOutlook(n: Loose, alloc: Loose, policy: Loose, profile: Loose) {
  const L = n.lean
  if (!L) return { verdict: null, cash: null }
  const names: Loose = namesOf(profile)
  const want = (tiers: Loose) => alloc.parts.filter((p: Loose) => tiers.includes(p.tier)).reduce((s: Loose, p: Loose) => s + p.want, 0)
  const needsKnown = want(['needs', 'known'])
  const room = Math.max(0, n.incomeBasis - want(['needs', 'known', 'owed']))
  const shortOnNeeds = Math.max(0, needsKnown - L.income)
  const usualShort = alloc.mode === 'shortfall'
  let holdBack = null
  let holdBackPossible = false
  let text
  if (usualShort) text = `In a slow month (${L.label}) ${fmt(L.income, n.planCur)} comes in${shortOnNeeds > 0 ? `, ${fmt(shortOnNeeds, n.planCur)} short of what you need` : ''}.`
  else if (shortOnNeeds === 0) text = `In a slow month (${L.label}) what you need is still paid.`
  else {
    const monthsToBuild = room > 0 ? Math.ceil(shortOnNeeds / room) : Infinity
    const now = Number(n.asOf.slice(5, 7))
    // Dated slow months: the first coming month that cannot pay the needs, and how many usual months come before it.
    const ahead = L.totals ? Array.from({ length: 12 }, (_, k) => ((now + k) % 12) + 1).find((m) => L.totals[m - 1] < needsKnown) : null
    const before = ahead ? (ahead - now + 12) % 12 : null
    holdBackPossible = monthsToBuild <= (before ?? policy.leanHoldBackMonths)
    if (holdBackPossible) holdBack = shortOnNeeds
    text = `Covered in a usual month. In a slow month you would be short by ${fmt(shortOnNeeds, n.planCur)} on what you need.` +
      (holdBackPossible ? ` Holding back ${fmt(shortOnNeeds, n.planCur)} from usual months would cover it.`
        : ahead && room > 0 ? ` Your slow months start in ${MONTH_NAMES[ahead - 1]}, before that can be held back.`
          : ' A usual month has no room to hold that back.')
  }
  const verdict = { income: L.income, usual: L.usual, basis: L.basis, label: L.label, labelStrings: keyed('lean.label', L.label, names), fallback: L.fallback, shortOnNeeds, holdBack, holdBackPossible, text, strings: keyed('verdict.lean', text, names) }
  const leanN = { ...n, incomes: n.incomes.map((i: Loose) => (i.id in L.atIncome ? (i.byMonth ? { ...i, byMonth: i.byMonth.map(() => L.atIncome[i.id]) } : { ...i, basis: L.atIncome[i.id] }) : i)) }
  const run = cashflow(leanN, alloc, policy)
  const cashText = `In a slow month (${L.label}) cash would run short by ${fmt(run.timingGap, n.planCur)} from ${run.firstGapDate}.`
  const cash = run.timingGap > 0 ? { firstGapDate: run.firstGapDate, amount: run.timingGap, basis: L.basis, label: L.label, text: cashText, strings: keyed('cashflow.lean', cashText, names) } : null
  return { verdict, cash }
}

/**
 * profile + snapshot + policy + date -> plan. No clock, no randomness, no network: the same inputs always give the same
 * plan. The monthly waterfall is exact for the monthly model; dates come from the month-by-month roll-forward; no solver.
 * The plan carries a hash of the accepted inputs in canonical form, so any figure can be reproduced later.
 */
export function buildPlan(profileIn: Profile, snapIn: Snapshot, opts: BuildOptions = {}): Plan {
  // D48: the spare-money proposal is judged on the plan without any accepted row (status ok), then accepted rows apply.
  const base = build(profileIn, snapIn, opts, false)
  const offer: SpareProposal | null = base.status === 'ok' ? base.alloc.spare ?? null : null
  const accepted = profileIn?.prefs?.spare
  const plan = offer?.rows.some((r) => accepted?.[r.id] === true) ? build(profileIn, snapIn, opts, true) : base
  const spare: SpareProposal | null = offer ? plan.alloc.spare ?? null : null
  return { ...plan, spare }
}

function build(profileIn: Profile, snapIn: Snapshot, opts: BuildOptions, applySpare: boolean): Plan {
  let profile: Loose = profileIn
  let snap: Loose = snapIn
  const policy = { ...POLICY, ...(opts.policy ?? {}) }
  // Only what the person's country of residence allows: another country's local prices are never used (data/countries.js).
  const mkt = marketFor(profile, snap)
  snap = mkt.snap
  const asOf = opts.asOf ?? snap.asOf
  const scenario = opts.scenario ?? profile.prefs?.scenario ?? 'chosen'
  if (!SCENARIOS.includes(scenario)) throw new Error(`buildPlan: unknown version of the month "${scenario}"`)
  const heldPrefs = profile.prefs ?? {}
  // Accepted spare rows apply only on the second run, once the plan without them is known to be ok (D48).
  const userPrefs = applySpare || !heldPrefs?.spare || typeof heldPrefs !== 'object' ? heldPrefs : { ...heldPrefs, spare: null }
  const withDates = opts.options !== false
  // A record list that is not a list (a malformed write) is set aside and reported, never read.
  const broken = ['incomes', 'spend', 'debts', 'gameya', 'irregular', 'goals', 'longterm', 'accounts', 'cards', 'pending', 'answered'].filter((d) => profile[d] !== undefined && !Array.isArray(profile[d]))
  if (broken.length || (profile.prefs !== undefined && (typeof profile.prefs !== 'object' || Array.isArray(profile.prefs)))) {
    profile = { ...profile, ...Object.fromEntries(broken.map((d) => [d, []])), ...(profile.prefs && typeof profile.prefs === 'object' && !Array.isArray(profile.prefs) ? {} : { prefs: {} }) }
  }
  const n: Loose = normalize(profile, snap, policy, asOf)
  const keyWarnings = () => { const names: Loose = namesOf(profile); for (const w of n.warnings) w.strings = keyed(`warning.${w.code}`, `${w.what}: ${w.detail}`, names) }
  if (mkt.facts.noLocalPrices) n.warnings.push({ code: 'no_local_prices', id: null, what: 'local prices', detail: 'no local prices held for where you live; the plan uses only your own numbers and the exchange rates held', drops: false })
  // Held in part: name the local items not held, never borrow them from another country.
  const notHeld = mkt.facts.noLocalPrices ? [] : [mkt.facts.noLocalRates && 'saving rates', mkt.facts.noLocalGold && 'gold prices'].filter(Boolean)
  if (notHeld.length) n.warnings.push({ code: 'not_held', id: null, what: 'local prices', detail: `${notHeld.join(' and ')} are not held for where you live; the plan uses only your own numbers for them`, drops: false })
  // Gold is valued at one market price (no buy and sell pair): every gold line says so.
  const GOLD_NOTE = "Valued at one market price; a dealer's buying price is lower."
  const goldRecords = ['accounts', 'stores', 'locked', 'debts', 'goals', 'longterm'].flatMap((k) => n[k] ?? []).filter((x) => JSON.stringify(x.conv ?? x.orig ?? null).includes('"kind":"gold"') && !(x.conv?.via?.sideKnown))
  if (goldRecords.length) {
    n.goldNote = { text: GOLD_NOTE, strings: keyed('gold.onePrice', GOLD_NOTE) }
    for (const x of goldRecords) x.goldNote = n.goldNote
  }
  // n4: what a rejected or dropped card carried stays visible until the person answers or dismisses it.
  for (const r of mentioned(profile)) n.warnings.push({ code: 'mentioned_not_planned', id: r.id, what: `"${r.quote}"`, detail: 'was not added to the plan; its amount is left out until you answer', drops: false })
  // D40: costs that went on a card the person removed are planned as cash again; said once on the plan.
  for (const r of (profile.rejected ?? []).filter((x: Loose) => x?.clearedLinks?.length)) n.warnings.push({ code: 'paid_by_cleared', id: r.id, what: `"${r.label ?? r.id}"`, detail: `was removed, so ${r.clearedLinks.length} cost${r.clearedLinks.length === 1 ? '' : 's'} that went on it ${r.clearedLinks.length === 1 ? 'is' : 'are'} planned as paid in cash`, drops: false })
  for (const d of broken) n.warnings.push({ code: 'not_a_list', id: null, what: `the ${d} on file`, detail: 'it is not a list, so it was set aside', drops: true })
  keyWarnings()
  // Suggestions are worked out against the trims the user already chose.
  const chosenAlloc = allocate(n, policy, snap, 'chosen', userPrefs)
  const chosenProj = withDates ? project(n, policy, snap, 'chosen', userPrefs) : null
  const suggestions = suggestTrims(n, policy, snap, userPrefs, chosenAlloc, chosenProj, withDates)
  const prefs = prefsFor(scenario, userPrefs, suggestions)
  const alloc = scenario === 'chosen' ? chosenAlloc : allocate(n, policy, snap, scenario, prefs)
  const cf: Loose = cashflow(n, alloc, policy)
  // A cash gap the person's own reachable savings could close: say from where, and what it would delay.
  if (cf.timingGap > 0) {
    const goalOf = (accId: Loose) => n.goals.find((g: Loose) => g.heldIn === accId && g.saved > 0)
    const pool = n.accounts.filter((x: Loose) => x.role === 'savings' && !x.locked && x.minor >= cf.timingGap)
      .sort((x: Loose, y: Loose) => Number(Boolean(goalOf(x.id))) - Number(Boolean(goalOf(y.id))) || (x.id < y.id ? -1 : 1))
    const from = pool[0]
    // Money in the account not put aside for a goal or a known cost: a gap it covers is not a cash problem.
    const earmarkedIn = (accId: Loose) => [...n.goals, ...n.irregular].filter((x) => x.heldIn === accId).reduce((t, x) => t + (x.saved ?? 0), 0)
    const free = n.accounts.filter((x: Loose) => x.role === 'savings' && !x.locked && x.minor - earmarkedIn(x.id) >= cf.timingGap)
    if (free.length) {
      const text = `Your savings cover a short week of ${fmt(cf.timingGap, n.planCur)} on ${cf.firstGapDate}.`
      cf.note = { accountId: free[0].id, amount: cf.timingGap, date: cf.firstGapDate, text, strings: keyed('cashflow.note.savingsCover', text, namesOf(profile)) }
    }
    if (from) {
      const g = goalOf(from.id)
      const perWeek = g ? ((alloc.lines.find((l: Loose) => l.id === g.id)?.funded ?? 0) * 12) / 52 : 0
      const weeks = g && perWeek > 0 ? Math.ceil(cf.timingGap / perWeek) : null
      const text = `Taking ${fmt(cf.timingGap, n.planCur)} from ${from.label} would cover it${g ? (weeks !== null ? `, and move ${g.label} by ${weeks} weeks` : `, and ${g.label} would need it put back`) : ''}.`
      cf.closeGap = { accountId: from.id, label: from.label, amount: cf.timingGap, goalId: g?.id ?? null, goalLabel: g?.label ?? null, weeks, text, strings: keyed('cashflow.closeGap', text, namesOf(profile)) }
    }
  }
  const lean = leanOutlook(n, alloc, policy, profile)
  cf.lean = lean.cash
  const questions: Loose = nextQuestions(profile, n, alloc, policy, opts.reference ?? REFERENCE)
  const proj = scenario === 'chosen' && chosenProj ? chosenProj : project(n, policy, snap, scenario, prefs)
  const options = withDates ? goalOptions(n, alloc, proj, policy, snap, scenario, prefs) : {}
  // D39: covered only when needs and essential known costs are paid in the lean month too.
  const leanShort = (lean.verdict?.shortOnNeeds ?? 0) > 0
  const base = statusOf(questions, alloc, cf, incomeUpside(profile, n, policy, snap, questions))
  // A short week the person's own un-earmarked savings cover is ok, with the note; timing_gap is for a gap nothing covers.
  const covered = base === 'timing_gap' && Boolean(cf.note) ? 'ok' : base
  const status = covered === 'ok' && leanShort ? 'timing_gap' : covered
  const critical = questions.filter((q: Loose) => q.critical)
  // n6: does the month fit as the person lives? Lifestyle as lived that the "as you live now" month cannot fund.
  const asLived = scenario === 'current' ? alloc : allocate(n, policy, snap, 'current', prefsFor('current', userPrefs, suggestions))
  const livingShort = asLived.mode === 'shortfall' ? 0 : asLived.lines.filter((l: Loose) => l.tier === 'living').reduce((t: Loose, l: Loose) => t + Math.max(0, l.want - l.funded), 0)
  const livingSay = livingShort > 0 && status !== 'shortfall' ? `What you must pay is covered. Your everyday spending as you live now is ${fmt(livingShort, n.planCur)} more than what is left.` : null
  const shortSomewhere = (status === 'shortfall' ? alloc.shortfall : 0) > 0 || (lean.verdict?.shortOnNeeds ?? 0) > 0 || livingShort > 0
  // B12: the answered-question list is a set; its order never changes the stamp.
  const stamped = { ...profile, ...n.clean, ...(profile.answered ? { answered: [...profile.answered].sort() } : {}) }
  return {
    meta: {
      engine: ENGINE_VERSION, policy: policy.version, snapshot: snap.id, asOf, scenario,
      // The Budget page's intent card (document 24, 5.3), or null for Blank. It is in profile.prefs, so it is hashed.
      intent: INTENTS.includes(userPrefs.intent) ? userPrefs.intent : null,
      // "Plan a big goal": the goal the person put first (prefs.intentGoal), else the first by priority.
      intentGoal: alloc.chosenGoal ?? null,
      // Only accepted records are hashed (with the warnings about the rest), so a value that could not be read never
      // reaches the hash and the same inputs in another order hash the same.
      inputHash: hash({ profile: stamped, warnings: n.warnings, snap, policy, asOf, scenario }),
    },
    status,
    // The plain answer, never "covered" while something is held out or a critical question is open.
    verdict: {
      covered: status === 'needs_info' ? null : status === 'shortfall' || leanShort ? false : true,
      lean: lean.verdict,
      livingShort, livingText: livingSay ? { text: livingSay, strings: keyed('verdict.livingShort', livingSay, namesOf(profile)) } : null,
      fits: shortSomewhere ? false : status === 'needs_info' ? null : true,
      shortBy: status === 'shortfall' ? alloc.shortfall : null,
      undistributed: alloc.undistributed, rankNeeded: alloc.rankNeeded,
      cashShortOn: cf.firstGapDate, runsOutOn: cf.runsOutOn,
      heldOut: n.heldOut, missing: critical.map((q: Loose) => q.id),
      // QA2-9: nothing to plan yet (no income and no cost, debt, goal or commitment): show no verdict, no safety net, no "use this plan".
      empty: n.incomeBasis <= 0 && !n.lines.length && !n.debts.length && !n.irregular.length && !n.goals.length && !n.commitments.length && !n.longterm.length,
    },
    cur: n.planCur, n, alloc, cashflow: cf, projection: proj,
    debts: withSetAside(debtOutlook(n, alloc, proj, policy), alloc), goals: goalOutlook(n, alloc, proj, options), reserve: reserveOutlook(n, alloc, proj), sinking: sinkingOutlook(n, alloc, proj),
    questions, quality: readiness(profile, n, alloc, cf, snap, questions, policy), freeing: proj.freed,
    suggestions,
    // "3 needed, the rest make it sharper": counts of open questions, critical and not.
    questionSummary: { needed: critical.length, sharpen: questions.length - critical.length },
    scenarios: SCENARIOS.map((s) => ({ scenario: s, label: SCENARIO_LABEL[s], ...summarise(n, s === scenario ? alloc : s === 'chosen' ? chosenAlloc : allocate(n, policy, snap, s, prefsFor(s, userPrefs, suggestions))) })),
    sensitivity: opts.sensitivity === false ? [] : sensitivity(profile, snap, policy, asOf, scenario, prefs, { n, alloc }),
    warnings: n.warnings,
    // Answers that matched no open question when they were sent (n5): kept with their figures, shown first.
    notApplied: profile.notApplied ?? [],
    // D40: each credit card, how it works in this plan.
    cards: cardOutlook(n),
    // D45: what went on cards this month and is not paid yet: purchases, interest and fees (each spending when charged).
    charged: chargedOf(cardOutlook(n)),
  }
}

/**
 * A10: a plan keeps its snapshot and is never recalculated silently. On next open, given the plan's own snapshot and
 * the newest one, this says whether prices moved the user's own figures materially ("Prices updated on [date]") and
 * whether actual inflation has left the plan's range (A7: a re-plan prompt). Returns null when nothing changed.
 */
export function pricesUpdated(profile: Loose, oldSnap: Loose, newSnap: Loose, opts: Loose = {}) : Loose {
  if (newSnap.id === oldSnap.id) return null
  const policy = { ...POLICY, ...(opts.policy ?? {}) }
  const q = { sensitivity: false, options: false, scenario: opts.scenario }
  const a = buildPlan(profile, oldSnap, { ...q, asOf: opts.asOf ?? oldSnap.asOf })
  const b = buildPlan(profile, newSnap, { ...q, asOf: opts.asOf ?? oldSnap.asOf })
  const effects: Loose = []
  const cmp = (what: Loose, x: Loose, y: Loose) => x !== y && effects.push({ what, before: x, after: y, change: y - x })
  cmp('Income planned on', a.n.incomeBasis, b.n.incomeBasis)
  cmp('Shortfall', a.alloc.shortfall, b.alloc.shortfall)
  cmp('Not assigned', a.alloc.free, b.alloc.free)
  for (const d of a.n.debts) cmp(`${d.label}: owed`, d.balance ?? 0, b.n.debts.find((x: Loose) => x.id === d.id)?.balance ?? 0)
  for (const g of a.n.goals) cmp(`${g.label}: target`, g.target ?? 0, b.n.goals.find((x: Loose) => x.id === g.id)?.target ?? 0)
  for (const x of a.n.irregular) cmp(`${x.label}: amount`, x.amount, b.n.irregular.find((y: Loose) => y.id === x.id)?.amount ?? 0)
  // Relative to the person's own month: income, or what must be paid when there is no income. No absolute floor.
  const must = (x: Loose) => x.alloc.parts.filter((p: Loose) => ['needs', 'known', 'owed'].includes(p.tier)).reduce((s: Loose, p: Loose) => s + p.want, 0)
  const bar = policy.materialChange * Math.max(a.n.incomeBasis, b.n.incomeBasis, must(a), must(b), 1)
  const range = oldSnap.inflation
  const latest = newSnap.inflation?.latest
  return {
    date: newSnap.asOf, snapshot: newSnap.id, was: oldSnap.id,
    material: a.status !== b.status || effects.some((e: Loose) => Math.abs(e.change) >= bar), effects,
    replanPrompt: Boolean(range && latest != null && (latest < range.low || latest > range.high)),
    inflation: range ? { latest: latest ?? null, low: range.low, high: range.high } : null,
  }
}
