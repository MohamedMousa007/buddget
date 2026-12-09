// Golden plans from the frozen JavaScript engine, for the TypeScript port (document 26, section 2.2).
// The simulation folder lives on branch claude/buddget-financial-planning-arch-d0a0d2 (frozen at e10884f2); copy this
// file into that folder and run:
//   node export-golden.mjs <path to src/lib/planner/__fixtures__/golden.json> [sha of the simulation commit]
// Each case stores the engine input (the profile after intake or the app adapter, so the port needs neither), the
// options, and the figures the port must reproduce, ending with hash(stable(plan)) over the whole plan.
import { writeFileSync } from 'node:fs'
import { execSync } from 'node:child_process'
import { buildPlan } from './engine/plan.js'
import { stable, hash } from './engine/money.js'
import { SNAPSHOT } from './data/snapshot.js'
import { PERSONAS, stages } from './data/personas.js'
import { APP_PEOPLE } from './demo-people.js'
import { compute } from './model.js'
import { initialState } from './state.js'

const out = process.argv[2]
if (!out) throw new Error('usage: node export-golden.mjs <golden.json>')
const INTENTS = [null, 'save', 'goal', 'debt']
const plain = (x) => JSON.parse(JSON.stringify(x))

const summary = (plan) => ({
  inputHash: plan.meta.inputHash,
  status: plan.status,
  verdict: plan.verdict ? [plan.verdict.covered, plan.verdict.fits, plan.verdict.shortBy] : null,
  lines: plan.alloc.lines.map((l) => [l.id, l.tier, l.want, l.funded]),
  free: plan.alloc.free,
  undistributed: plan.alloc.undistributed,
  firstGapDate: plan.cashflow.firstGapDate ?? null,
  debtMonths: (plan.debts?.chosen?.debts ?? []).map((d) => [d.id, d.months, d.never]),
  goals: (plan.goals ?? []).map((g) => [g.id, g.date ?? null, g.needed ?? null]),
  level: plan.quality.level,
  knownPercent: plan.quality.knownPercent,
  hash: hash(stable(plan)),
})

const cases = []
const add = (id, profile, opts) => {
  const input = plain(profile)
  const plan = buildPlan(input, SNAPSHOT, opts)
  // The port reads the JSON copy: the plan built from it must be the plan built from the live object.
  const live = buildPlan(profile, SNAPSHOT, opts)
  if (hash(stable(live)) !== hash(stable(plan))) throw new Error(`${id}: the JSON copy of the profile gives another plan`)
  cases.push({ id, profile: input, opts: plain(opts), expect: summary(plan) })
}
const withIntent = (p, intent) => (intent ? { ...p, prefs: { ...(p.prefs ?? {}), intent } } : p)

for (const persona of PERSONAS) {
  const st = stages(persona)
  for (const stage of ['s0', 's1', 's2']) for (const intent of INTENTS) add(`persona:${persona.id}:${stage}:${intent ?? 'blank'}`, withIntent(st[stage], intent), {})
}
for (const person of APP_PEOPLE) {
  for (const [state, log] of [['start', []], ['answered', (person.answers ?? []).map((a, i) => ({ q: a.q, by: 'persona', i }))]]) {
    for (const intent of INTENTS) {
      const c = compute({ ...initialState(person.id), intent, log })
      add(`app:${person.id}:${state}:${intent ?? 'blank'}`, c.profile, { scenario: 'chosen', reference: c.persona.reference, sensitivity: false })
    }
  }
}

let sha = process.argv[3] ?? 'unknown'
if (!process.argv[3]) try { sha = execSync('git rev-parse --short HEAD', { cwd: new URL('.', import.meta.url) }).toString().trim() } catch { /* not a checkout */ }
writeFileSync(out, JSON.stringify({ meta: { source: 'claude/buddget-financial-planning-arch-d0a0d2', sha, snapshot: SNAPSHOT.id ?? SNAPSHOT.asOf, cases: cases.length }, personas: PERSONAS.map((p) => ({ id: p.id, name: p.name })), cases }) + '\n')
console.log(`${cases.length} golden cases written to ${out}`)
