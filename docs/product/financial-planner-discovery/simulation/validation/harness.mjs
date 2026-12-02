// Test harness around the frozen prototype. Run: node validation/harness.mjs <command> <id> <run> [args]
// Commands: init, apply, questions, answer, plan, determinism. State lives in validation/runs/<id>/<run>/.
import { readFileSync, writeFileSync, mkdirSync, existsSync, copyFileSync } from 'node:fs'
import { dirname, resolve as resolvePath } from 'node:path'
import { fileURLToPath } from 'node:url'
import { buildPlan } from '../engine/plan.js'
import { normalize } from '../engine/normalize.js'
import { POLICY } from '../engine/policy.js'
import { stable } from '../engine/money.js'
import { resolve, apply, answerChecked, RED_CHECKS } from '../intake/resolve.js'
import { answerBatch } from '../intake/answers.js'
import { SNAPSHOT_PACKAGE, SNAPSHOT_VALIDATION } from './snapshot.js'

const ROOT = dirname(fileURLToPath(import.meta.url))
const AT = '2026-12-01'
const SNAPS = { package: SNAPSHOT_PACKAGE, validation: SNAPSHOT_VALIDATION }
const RECORD_DOMAINS = ['incomes', 'spend', 'debts', 'gameya', 'irregular', 'goals', 'longterm', 'accounts', 'cards']
const RESPONSES = ['answered', 'none', 'unknown', 'declined']

const die = (msg) => { console.error(`error: ${msg}`); process.exit(1) }
const readJSON = (p) => { try { return JSON.parse(readFileSync(p, 'utf8')) } catch (e) { die(`cannot read ${p}: ${e.message}`) } }
const writeJSON = (p, v) => writeFileSync(p, `${JSON.stringify(v, null, 2)}\n`)
const isObj = (x) => x !== null && typeof x === 'object' && !Array.isArray(x)

function parseArgs(argv) {
  const pos = []
  const flags = {}
  for (const a of argv) {
    const m = /^--([^=]+)(?:=(.*))?$/.exec(a)
    if (m) flags[m[1]] = m[2] ?? true
    else pos.push(a)
  }
  return { pos, flags }
}

const paths = (id, run) => {
  const dir = `${ROOT}/runs/${id}/${run}`
  // A plan from the current engine is written beside the frozen runs, never over the plan.json they hold.
  return { dir, state: `${dir}/state.json`, log: `${dir}/log.json`, candidates: `${dir}/candidates.json`, plan: `${ROOT}/replans/${id}/${run}/plan.json`, person: `${ROOT}/people/${id}` }
}

function loadRun(id, run) {
  const p = paths(id, run)
  if (!existsSync(p.state)) die(`no run at ${p.dir}; run init first`)
  return { p, state: readJSON(p.state), log: readJSON(p.log) }
}

/** The fenced message, the mode and the language from say.md. The gloss is deliberately never read. */
function sayOf(id) {
  const text = readFileSync(`${paths(id, '').person}/say.md`, 'utf8')
  const m = /```[^\n]*\n([\s\S]*?)\n```/.exec(text)
  if (!m) die(`no fenced message in people/${id}/say.md`)
  return { text: m[1], mode: /^Mode:\s*(\S+)/m.exec(text)?.[1] ?? 'typed', lang: /^Language:\s*(\S+)/m.exec(text)?.[1] ?? null }
}

const snapOf = (flags) => {
  const name = flags.snapshot ?? 'validation'
  if (!SNAPS[name]) die(`--snapshot must be package or validation, not "${name}"`)
  return { name, snap: SNAPS[name] }
}

const quick = (profile, snap, opts = {}) => buildPlan(profile, snap, { sensitivity: false, options: false, ...opts })
const warnKey = (w) => `${w.code}|${w.id}|${w.detail}`
const dropWarnings = (profile, snap) => normalize(profile, snap, POLICY, snap.asOf).warnings.filter((w) => w.drops)

// ---- open questions as the harness shows them ----
function skippedOf(log) {
  const skipped = {}
  for (const e of log) {
    if (e.cmd !== 'answer') continue
    for (const a of e.answers) {
      if (a.result === 'skipped') skipped[a.q] = a.response
      else if (a.result === 'applied') delete skipped[a.q]
    }
  }
  return skipped
}

const fieldOf = (f) => ({ key: f.key, kind: f.kind, label: f.label, optional: f.optional, ...(f.options ? { options: f.options } : {}), ...(f.multi ? { multi: true } : {}), ...(f.rows ? { rows: f.rows.map(fieldOf) } : {}) })
const shownQuestion = (q, skipped) => ({ id: q.id, domain: q.domain, ask: q.ask, why: q.why, critical: q.critical, ...(q.options ? { options: q.options } : {}), ...(q.fields ? { fields: q.fields.map(fieldOf) } : {}), ...(q.owed ? { owed: q.owed.map((o) => ({ id: o.id, label: o.label, legalRisk: o.legalRisk })) } : {}), ...(skipped[q.id] ? { skipped: skipped[q.id] } : {}) })

function openQuestions(state, log, snap) {
  const plan = quick(state, snap)
  const skipped = skippedOf(log)
  return { plan, questions: plan.questions.map((q) => shownQuestion(q, skipped)), skipped }
}

const append = (p, log, entry) => { log.push({ n: log.length + 1, ...entry }); writeJSON(p.log, log) }

// ---- init ----
function cmdInit(id, run, flags) {
  const p = paths(id, run)
  const base = `${p.person}/base.json`
  if (!existsSync(base)) die(`no ${base}`)
  if (existsSync(p.state) && !flags.force) die(`${p.dir} already exists; pass --force to start it again`)
  mkdirSync(p.dir, { recursive: true })
  copyFileSync(base, p.state)
  writeJSON(p.log, [{ n: 1, cmd: 'init', from: `people/${id}/base.json` }])
  console.log(`initialised ${p.dir}`)
}

// ---- apply ----
function checkCandidate(c, seen) {
  if (!isObj(c)) return 'not an object'
  if (typeof c.id !== 'string' || !c.id) return 'no id'
  if (seen.has(c.id)) return `id "${c.id}" is used twice`
  if (![...RECORD_DOMAINS, 'set', 'answered'].includes(c.domain)) return `unknown domain "${c.domain}"`
  if (c.domain === 'answered') return typeof c.data === 'string' && c.data ? null : 'an "answered" candidate needs data: the question id as a string'
  if (c.domain === 'set') return typeof c.path === 'string' && c.path && c.data !== undefined ? null : 'a "set" candidate needs a path and data'
  if (c.options !== undefined && !(Array.isArray(c.options) && c.options.length > 0)) return 'options must be a non-empty list'
  if (!isObj(c.data) && !c.options) return 'no data object'
  return null
}

function cmdApply(id, run, flags) {
  const { p, state, log } = loadRun(id, run)
  if (log.some((e) => e.cmd === 'apply')) die('candidates were already applied to this run; init it again with --force')
  const { snap } = snapOf(flags)
  if (!existsSync(p.candidates)) die(`write the extraction output to ${p.candidates} first`)
  const candidates = readJSON(p.candidates)
  if (!Array.isArray(candidates)) die('candidates.json must be a JSON array')
  const say = sayOf(id)
  const seen = new Set()
  const cards = []
  const proposals = []
  const decisions = {}
  const valid = []
  for (const c of candidates) {
    const bad = checkCandidate(c, seen)
    if (bad) { cards.push({ id: c?.id ?? null, action: 'dropped', decision: 'drop', reason: bad }); continue }
    seen.add(c.id)
    // Cards are resolved as one message, so two cards from one sentence are compared with each other (A2).
    let prop
    try { prop = resolve(state, [...valid, c], { utterance: say.text, planCur: state.planCur }).at(-1); valid.push(c) } catch (e) { cards.push({ id: c.id, domain: c.domain, action: 'error', decision: 'drop', reason: `resolve threw: ${e.message}` }); continue }
    if (prop.action === 'rejected') { cards.push({ id: c.id, domain: c.domain, action: 'rejected', decision: 'drop', reason: prop.reason }); continue }
    const red = prop.checks.filter((x) => RED_CHECKS.has(x))
    let decision
    let reason = null
    if (red.length) { decision = 'reject'; reason = `red check: ${red.join(', ')}` }
    else if (prop.action === 'clarify') {
      if (prop.options.length === 1) { decision = { answer: prop.options[0].key }; reason = `one option: ${prop.options[0].key}` }
      else { decision = 'open'; reason = `${prop.options.length} options, left open` }
    } else decision = 'accept'
    if (decision === 'reject') decisions[c.id] = 'reject'
    else if (decision === 'open') {} // no decision: apply() writes nothing for an unanswered clarify card
    else decisions[c.id] = decision
    proposals.push(prop)
    cards.push({ id: c.id, domain: c.domain, path: c.path, action: prop.action, targetId: prop.targetId ?? null, changes: prop.changes ?? null, checks: prop.checks, quote: c.quote ?? null, decision: typeof decision === 'string' ? decision : 'answer', reason })
  }
  const next = apply(state, proposals, decisions, { source: say.mode, at: AT, utterance: `${id}.u1` })
  writeJSON(p.state, next)
  const dropped = dropWarnings(next, snap).map((w) => ({ code: w.code, id: w.id, what: w.what, detail: w.detail }))
  append(p, log, { cmd: 'apply', mode: say.mode, utteranceChars: say.text.length, cards, dropWarnings: dropped })
  const n = (f) => cards.filter(f).length
  console.log(`candidates ${candidates.length}: accepted ${n((c) => c.decision === 'accept' || c.decision === 'answer')}, rejected ${n((c) => c.decision === 'reject')}, left open ${n((c) => c.decision === 'open')}, dropped ${n((c) => c.decision === 'drop')}`)
  for (const c of cards.filter((x) => ['reject', 'open', 'drop'].includes(x.decision))) console.log(`  ${c.decision} ${c.id}: ${c.reason}`)
  for (const w of dropped) console.log(`  engine left out ${w.what}: ${w.detail}`)
}

// ---- questions ----
const levelOf = (plan) => `${plan.status} / ${plan.quality.level}`
/** What `questions` prints: answers kept from earlier batches first (with their figures), then the open questions. */
export function questionsView(state, snap, log = []) {
  const { plan, questions } = openQuestions(state, log, snap)
  const pick = (domain, fields) => (state[domain] ?? []).map((r) => Object.fromEntries(fields.filter((f) => r[f] !== undefined).map((f) => [f, r[f]])))
  const known = {
    incomes: pick('incomes', ['label']), accounts: pick('accounts', ['label', 'role']), debts: pick('debts', ['creditor', 'kind', 'label']),
    spend: pick('spend', ['cat', 'label']), irregular: pick('irregular', ['cat', 'label']), goals: pick('goals', ['label']), gameya: pick('gameya', ['label']), longterm: pick('longterm', ['label']),
  }
  return { notApplied: state.notApplied ?? [], status: plan.status, level: plan.quality.level, open: questions.length, unanswered: questions.filter((q) => !q.skipped).length, questions, known }
}

function cmdQuestions(id, run, flags) {
  const { state, log } = loadRun(id, run)
  const { snap } = snapOf(flags)
  console.log(JSON.stringify(questionsView(state, snap, log), null, 2))
}

// ---- answer ----

const normLabel = (s) => String(s ?? '').trim().toLowerCase().replace(/\s+/g, ' ')
/** heldIn and accountId may name an account, payoutTo a goal or a known cost, by id or by the label the person sees. Returns an error or null. */
function linkIds(fact, state) {
  const data = fact.data
  if (!isObj(data)) return null
  const links = [['heldIn', ['accounts']], ['accountId', ['accounts']], ['payoutTo', ['goals', 'irregular']]]
  for (const [field, domains] of links) {
    if (data[field] === undefined || data[field] === null) continue
    const pool = domains.flatMap((d) => state[d] ?? [])
    const hit = pool.find((r) => r.id === data[field]) ?? pool.find((r) => [r.label, ...(r.aliases ?? [])].some((x) => normLabel(x) === normLabel(data[field])))
    if (!hit) return `${field} "${data[field]}" matches no ${domains.join(' or ')} record by id or label`
    data[field] = hit.id
  }
  return null
}

function cmdAnswer(id, run, file, flags) {
  if (!file) die('usage: answer <id> <run> <file>')
  const { p, state: start, log } = loadRun(id, run)
  const { snap } = snapOf(flags)
  const answers = readJSON(file)
  if (!Array.isArray(answers)) die('the answers file must be a JSON array of { q, facts }')
  const round = log.filter((e) => e.cmd === 'answer').length + 1
  const copy = `${p.dir}/answers-${round}.json`
  if (resolvePath(file) !== resolvePath(copy)) writeFileSync(copy, readFileSync(file))
  // Applied in order and again after each answer (answerBatch): an answer whose question an earlier answer opens is
  // accepted; one that still matches nothing is kept in state.notApplied with its figures and shown first next time.
  const pre = []
  const valid = []
  for (const a of answers) {
    const res = { q: a?.q ?? null }
    const why = !isObj(a) || typeof a.q !== 'string' || !a.q ? 'each answer needs a question id "q"'
      : a.choice !== undefined && a.facts === undefined ? 'put the choice inside facts: "facts": [{ "choice": ... }]'
        : !Array.isArray(a.facts) ? '"facts" must be a list (empty for none)'
          : a.response !== undefined && !RESPONSES.includes(a.response) ? `response must be one of ${RESPONSES.join(', ')}`
            : a.q === 'prefs' && !a.facts.every((f) => f?.domain === 'set' && String(f.path).startsWith('prefs.')) ? '"prefs" takes only { "domain": "set", "path": "prefs.<name>", "data": ... } facts' : null
    if (why) { pre.push({ ...res, result: 'rejected', reason: why }); continue }
    valid.push(a)
  }
  const applyOne = (state, a) => {
    const response = a.response ?? (a.facts.length ? 'answered' : 'none')
    if ((response === 'unknown' || response === 'declined') && a.facts.length) return { result: 'rejected', reason: `"${response}" cannot carry facts` }
    if (response === 'none' && a.facts.length) return { result: 'rejected', reason: '"none" cannot carry facts' }
    if (response === 'unknown' || response === 'declined') return { result: 'skipped', profile: state }
    const facts = structuredClone(a.facts)
    const badLink = facts.map((f) => linkIds(f, state)).find(Boolean)
    if (badLink) return { result: 'rejected', reason: badLink }
    const before = new Set(dropWarnings(state, snap).map(warnKey))
    const out = answerChecked(state, a.q, facts, { at: AT })
    if (out.result !== 'applied') return out
    const fresh = dropWarnings(out.profile, snap).filter((w) => !before.has(warnKey(w)) && w.code !== 'no_schedule' && w.code !== 'schedule_unconfirmed')
    if (fresh.length) return { result: 'rejected', reason: `the engine could not use it: ${fresh.map((w) => `${w.what}: ${w.detail}`).join('; ')}` }
    return out
  }
  const batch = answerBatch(start, valid, { at: AT, applyOne, openOf: (st) => quick(st, snap).questions.map((q) => q.id) })
  let state = batch.profile
  const results = [...pre, ...batch.results.map((r, k) => ({ ...r, ...(valid[k - (batch.results.length - valid.length)]?.response ? { response: valid[k - (batch.results.length - valid.length)].response } : {}) }))]
  writeJSON(p.state, state)
  append(p, log, { cmd: 'answer', file: `answers-${round}.json`, answers: results })
  for (const r of results) {
    const extra = r.result === 'rejected' || r.result === 'no_effect' ? ` (${r.reason})` : r.facts ? ` (${r.facts.map((f) => `${f.domain} ${f.action}`).join(', ') || 'no records'})` : ''
    console.log(`${r.result.padEnd(8)} ${r.q}${r.response && r.response !== 'answered' ? ` [${r.response}]` : ''}${extra}`)
  }
  const { plan, questions } = openQuestions(state, log, snap)
  console.log(`\nstatus ${levelOf(plan)}; remaining open questions: ${questions.filter((q) => !q.skipped).length}, set aside (unknown or declined): ${questions.filter((q) => q.skipped).length}`)
  console.log(JSON.stringify(questions.filter((q) => !q.skipped), null, 2))
}

// ---- plan ----
const money = (minor, cur) => `${cur} ${Math.round(minor / 100).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',')}`

export function summarise(plan, label) {
  const cur = plan.cur
  const m = (x) => money(x, cur)
  const out = []
  const say = (s = '') => out.push(s)
  const { alloc, cashflow: cf, quality } = plan
  say(`PLAN ${label}  snapshot ${plan.meta.snapshot}  scenario ${plan.meta.scenario}  as of ${plan.meta.asOf}`)
  say(`status: ${plan.status}   level: ${quality.level}${quality.caps.length ? `   caps: ${quality.caps.map((c) => `${c.level} (${c.why})`).join('; ')}` : ''}`)
  say(`income basis: ${m(plan.n.incomeBasis)} a month (typical ${m(plan.n.incomeTypical)})`)
  say('steps (asked / funded):')
  const tiers = new Map()
  for (const x of alloc.parts) { const t = tiers.get(x.tier) ?? { want: 0, funded: 0 }; t.want += x.want; t.funded += x.funded; tiers.set(x.tier, t) }
  for (const [t, v] of tiers) say(`  ${t.padEnd(9)} ${m(v.want)} / ${m(v.funded)}`)
  say(`  free     ${m(alloc.free)}`)
  say('funded lines (funded / asked):')
  for (const l of alloc.lines.filter((x) => x.want > 0 || x.funded > 0)) say(`  [${l.tier}] ${l.label}: ${m(l.funded)} / ${m(l.want)}`)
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
  say(`stale data: ${quality.freshness.filter((f) => f.state === 'stale' || f.state === 'missing').map((f) => `${f.what} ${f.state} (${f.asOf ?? 'no date'})`).join('; ') || 'none'}`)
  say(`open questions (${plan.questions.length}): ${plan.questions.map((q) => (q.critical ? `${q.id}*` : q.id)).join(', ') || 'none'}   (* critical)`)
  say(`input hash: ${plan.meta.inputHash}`)
  return out.join('\n')
}

function cmdPlan(id, run, flags) {
  const { p, state } = loadRun(id, run)
  const { name, snap } = snapOf(flags)
  const opts = flags.scenario ? { scenario: flags.scenario } : {}
  const plan = buildPlan(state, snap, opts)
  mkdirSync(dirname(p.plan), { recursive: true })
  writeJSON(p.plan, plan)
  console.log(summarise(plan, `${id}/${run} [${name}]`))
}

// ---- determinism ----
function seeded(seed) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
const shuffled = (xs, rnd) => {
  const a = [...xs]
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]] }
  return a
}
const isRecordList = (v) => Array.isArray(v) && v.length > 1 && v.every((x) => isObj(x) && typeof x.id === 'string')
function shuffleProfile(profile, rnd, withAnswered = false) {
  const out = structuredClone(profile)
  for (const k of Object.keys(out)) if (isRecordList(out[k]) || (withAnswered && k === 'answered' && Array.isArray(out[k]))) out[k] = shuffled(out[k], rnd)
  return out
}
function firstDiff(a, b, path = '') {
  if (a === b) return null
  if (typeof a !== typeof b || a === null || b === null || typeof a !== 'object') return path || '(root)'
  const keys = [...new Set([...Object.keys(a), ...Object.keys(b)])]
  for (const k of keys) { const d = firstDiff(a[k], b[k], `${path}.${k}`); if (d) return d }
  return null
}

function cmdDeterminism(id, run, flags) {
  const { state } = loadRun(id, run)
  const { name, snap } = snapOf(flags)
  const first = buildPlan(state, snap)
  const ref = stable(first)
  let same = 0
  let sameHash = 0
  let diff = null
  for (let i = 0; i < 200; i++) {
    const p = buildPlan(state, snap)
    if (stable(p) === ref) same++
    else diff ??= firstDiff(JSON.parse(JSON.stringify(first)), JSON.parse(JSON.stringify(p)))
    if (p.meta.inputHash === first.meta.inputHash) sameHash++
  }
  console.log(`determinism ${id}/${run} [${name}]`)
  console.log(`  same input, 200 builds: whole plan identical ${same}/200, hash identical ${sameHash}/200${diff ? `; first difference at ${diff}` : ''}`)
  const rnd = seeded(20261201)
  let sSame = 0
  let sHash = 0
  let sDiff = null
  let moved = 0
  for (let i = 0; i < 50; i++) {
    const shuf = shuffleProfile(state, rnd)
    if (stable(shuf) !== stable(state)) moved++
    const p = buildPlan(shuf, snap)
    if (stable(p) === ref) sSame++
    else sDiff ??= firstDiff(JSON.parse(JSON.stringify(first)), JSON.parse(JSON.stringify(p)))
    if (p.meta.inputHash === first.meta.inputHash) sHash++
  }
  console.log(`  every record array shuffled (seeded), 50 builds (${moved} actually reordered something): whole plan identical ${sSame}/50, hash identical ${sHash}/50${sDiff ? `; first difference at ${sDiff}` : ''}`)
  if ((state.answered ?? []).length > 1) {
    let aHash = 0
    for (let i = 0; i < 10; i++) if (buildPlan(shuffleProfile(state, rnd, true), snap).meta.inputHash === first.meta.inputHash) aHash++
    console.log(`  note: the "answered" id list shuffled as well, 10 builds: hash identical ${aHash}/10 (it is a list of ids, not records)`)
  }
  if (same !== 200 || sameHash !== 200 || sSame !== 50 || sHash !== 50) process.exitCode = 1
}

// ---- main ---- (only when run as a command, so summarise can be tested)
if (process.argv[1] === fileURLToPath(import.meta.url)) {
const { pos, flags } = parseArgs(process.argv.slice(2))
const [cmd, id, run, file] = pos
const need = () => { if (!id || !run) die('usage: node validation/harness.mjs <init|apply|questions|answer|plan|determinism> <id> <run> [file] [--snapshot=package|validation] [--scenario=current|recommended|ambitious]') }
switch (cmd) {
  case 'init': need(); cmdInit(id, run, flags); break
  case 'apply': need(); cmdApply(id, run, flags); break
  case 'questions': need(); cmdQuestions(id, run, flags); break
  case 'answer': need(); cmdAnswer(id, run, file, flags); break
  case 'plan': need(); cmdPlan(id, run, flags); break
  case 'determinism': need(); cmdDeterminism(id, run, flags); break
  default: die('commands: init, apply, questions, answer, plan, determinism')
}
}
