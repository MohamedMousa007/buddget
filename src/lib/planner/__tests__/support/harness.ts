// The parts of validation/harness.mjs the suites read: the open questions as a tester saw them, and the plan summary.
import { buildPlan } from '../../engine/plan'
import type { Loose } from '../../types'

const quick = (profile: Loose, snap: Loose, opts: Loose = {}) => buildPlan(profile, snap, { sensitivity: false, options: false, ...opts })
function skippedOf(log: Loose) {
  const skipped: Loose = {}
  for (const e of log) {
    if (e.cmd !== 'answer') continue
    for (const a of e.answers) {
      if (a.result === 'skipped') skipped[a.q] = a.response
      else if (a.result === 'applied') delete skipped[a.q]
    }
  }
  return skipped
}

const fieldOf = (f: Loose) => ({ key: f.key, kind: f.kind, label: f.label, optional: f.optional, ...(f.options ? { options: f.options } : {}), ...(f.multi ? { multi: true } : {}), ...(f.rows ? { rows: f.rows.map(fieldOf) } : {}) })
const shownQuestion = (q: Loose, skipped: Loose) => ({ id: q.id, domain: q.domain, ask: q.ask, why: q.why, critical: q.critical, ...(q.options ? { options: q.options } : {}), ...(q.fields ? { fields: q.fields.map(fieldOf) } : {}), ...(q.owed ? { owed: q.owed.map((o: Loose) => ({ id: o.id, label: o.label, legalRisk: o.legalRisk })) } : {}), ...(skipped[q.id] ? { skipped: skipped[q.id] } : {}) })

function openQuestions(state: Loose, log: Loose, snap: Loose) {
  const plan = quick(state, snap)
  const skipped = skippedOf(log)
  return { plan, questions: plan.questions.map((q) => shownQuestion(q, skipped)), skipped }
}

export function questionsView(state: Loose, snap: Loose, log: Loose = []) {
  const { plan, questions } = openQuestions(state, log, snap)
  const pick = (domain: Loose, fields: Loose) => (state[domain] ?? []).map((r: Loose) => Object.fromEntries(fields.filter((f: Loose) => r[f] !== undefined).map((f: Loose) => [f, r[f]])))
  const known = {
    incomes: pick('incomes', ['label']), accounts: pick('accounts', ['label', 'role']), debts: pick('debts', ['creditor', 'kind', 'label']),
    spend: pick('spend', ['cat', 'label']), irregular: pick('irregular', ['cat', 'label']), goals: pick('goals', ['label']), gameya: pick('gameya', ['label']), longterm: pick('longterm', ['label']),
  }
  return { notApplied: state.notApplied ?? [], status: plan.status, level: plan.quality.level, open: questions.length, unanswered: questions.filter((q) => !q.skipped).length, questions, known }
}
const money = (minor: Loose, cur: Loose) => `${cur} ${Math.round(minor / 100).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',')}`

export function summarise(plan: Loose, label: Loose) {
  const cur = plan.cur
  const m = (x: Loose) => money(x, cur)
  const out: Loose = []
  const say = (s = '') => out.push(s)
  const { alloc, cashflow: cf, quality } = plan
  say(`PLAN ${label}  snapshot ${plan.meta.snapshot}  scenario ${plan.meta.scenario}  as of ${plan.meta.asOf}`)
  say(`status: ${plan.status}   level: ${quality.level}${quality.caps.length ? `   caps: ${quality.caps.map((c: Loose) => `${c.level} (${c.why})`).join('; ')}` : ''}`)
  say(`income basis: ${m(plan.n.incomeBasis)} a month (typical ${m(plan.n.incomeTypical)})`)
  say('steps (asked / funded):')
  const tiers = new Map()
  for (const x of alloc.parts) { const t = tiers.get(x.tier) ?? { want: 0, funded: 0 }; t.want += x.want; t.funded += x.funded; tiers.set(x.tier, t) }
  for (const [t, v] of tiers) say(`  ${t.padEnd(9)} ${m(v.want)} / ${m(v.funded)}`)
  say(`  free     ${m(alloc.free)}`)
  say('funded lines (funded / asked):')
  for (const l of alloc.lines.filter((x: Loose) => x.want > 0 || x.funded > 0)) say(`  [${l.tier}] ${l.label}: ${m(l.funded)} / ${m(l.want)}`)
  // The plan's own status and verdict, never one recomputed here.
  const v = plan.verdict
  say(`verdict: ${plan.status}; covered: ${v.covered === null ? 'not said (an answer is still needed)' : v.covered ? 'yes' : 'no'}${v.shortBy !== null ? `; short by ${m(v.shortBy)}` : ''}${v.lean?.shortOnNeeds ? `; slow month: ${v.lean.text}` : ''}${v.livingText ? `; ${v.livingText.text}` : ''}; fits as lived: ${v.fits === null ? 'not said' : v.fits ? 'yes' : 'no'}; first missed: ${alloc.firstMissed ?? 'none'}`)
  say(`cash gap: ${m(cf.timingGap)}${cf.firstGapDate ? ` on ${cf.firstGapDate}` : ''}${cf.note ? ` (${cf.note.text})` : ''}`)
  say(`runs out: ${v.runsOutOn ?? `not within ${plan.cashflow.runOutHorizon ? `the year to ${plan.cashflow.runOutHorizon}` : 'a year'}`} (as you live now: lifestyle in full, nothing moved to savings)`)
  const r = plan.reserve
  say(`reserve: now ${m(r.now)}; starter target ${m(r.starterTarget)}${r.starterDate ? ` (reached ${r.starterDate})` : ' (not reached in projection)'}; full target ${m(r.fullTarget)}${r.fullDate ? ` (reached ${r.fullDate})` : ' (not reached in projection)'}`)
  say('debts:')
  if (!plan.debts.perDebt.length) say('  none')
  for (const d of plan.debts.perDebt) say(`  ${d.label}: owed ${d.balance === null ? 'unknown' : m(d.balance)}; pays ${m(d.monthly)}/month${d.paidFrom ? ` (paid from the money sent to ${d.paidFrom})` : ''}; clears ${d.date ?? (d.never ? 'never' : d.beyondProjection ? `after the projection (about ${d.months} months)` : 'not known')}; interest ${d.interest === null ? 'none printed: at this payment it never clears' : m(d.interest)}${d.late ? '; LATE for the date expected' : ''}`)
  say('goals:')
  if (!plan.goals.length) say('  none')
  for (const g of plan.goals) say(`  ${g.label}: needs ${m(g.needed)}/month, funded ${m(g.funded)}; reached ${g.date ?? 'not in projection'}; deadline ${g.deadline ?? 'none'}${g.onTime === null ? '' : g.onTime ? '; on time' : '; LATE'}`)
  say('known costs:')
  if (!plan.sinking.length) say('  none')
  for (const s of plan.sinking) say(`  ${s.label} ${m(s.amount)} due ${s.due}: set aside ${m(s.funded)}/month; short on the day ${m(s.shortAtDue)}`)
  say(`warnings: ${plan.warnings.length ? '' : 'none'}`)
  for (const w of plan.warnings) say(`  ${w.code}${w.drops ? ' (left out)' : ''}: ${w.what}: ${w.detail}`)
  say(`stale data: ${quality.freshness.filter((f: Loose) => f.state === 'stale' || f.state === 'missing').map((f: Loose) => `${f.what} ${f.state} (${f.asOf ?? 'no date'})`).join('; ') || 'none'}`)
  say(`open questions (${plan.questions.length}): ${plan.questions.map((q: Loose) => (q.critical ? `${q.id}*` : q.id)).join(', ') || 'none'}   (* critical)`)
  say(`input hash: ${plan.meta.inputHash}`)
  return out.join('\n')
}

