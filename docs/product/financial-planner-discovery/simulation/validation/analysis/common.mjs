import { readFileSync, existsSync, readdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
export const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
export const RUNS = join(ROOT, 'runs')
export const J = (p) => JSON.parse(readFileSync(p, 'utf8'))
export const people = ['v1', 'v2', 'v3', 'v4', 'v5', 'v6', 'v7', 'v8']
export const runNames = (p) => readdirSync(join(RUNS, p)).filter((r) => /^(r|x)\d+$/.test(r)).sort()
export const dir = (p, r) => join(RUNS, p, r)
export const isFull = (r) => r.startsWith('r')
export const major = (x) => (x === null || x === undefined ? null : x / 100)

export function logStats(p, r) {
  const log = J(join(dir(p, r), 'log.json'))
  const apply = log.find((e) => e.cmd === 'apply')
  const cards = apply?.cards ?? []
  const acc = cards.filter((c) => c.decision === 'accept' || (c.decision && typeof c.decision === 'object')).length
  const rej = cards.filter((c) => c.decision === 'reject').length
  const open = cards.filter((c) => c.decision === 'open').length
  const drop = cards.filter((c) => c.decision === 'drop').length
  const answers = log.filter((e) => e.cmd === 'answer')
  const qs = answers.flatMap((a) => (a.answers ?? []).map((x) => x.q))
  const qresults = answers.flatMap((a) => (a.answers ?? []).map((x) => `${x.q}=${x.result}`))
  return { proposed: cards.length, acc, rej, open, drop, rounds: answers.length, qs, qresults, rejections: cards.filter((c) => c.decision === 'reject').map((c) => `${c.id}: ${c.reason}`), answerRejects: answers.flatMap((a, i) => (a.answers ?? []).filter((x) => !/^applied/.test(x.result ?? '')).map((x) => `round ${i + 1} ${x.q}: ${x.response} -> ${x.result}`)) }
}

export function planStats(p, r) {
  const f = join(dir(p, r), 'plan.json')
  if (!existsSync(f)) return null
  const pl = J(f)
  const tiers = {}
  for (const x of pl.alloc.parts) { const t = (tiers[x.tier] ??= { want: 0, funded: 0 }); t.want += x.want; t.funded += x.funded }
  const lines = {}
  for (const l of pl.alloc.lines.filter((x) => x.want > 0 || x.funded > 0)) lines[`${l.tier}|${l.label}`] = l.funded
  return { cur: pl.cur, status: pl.status, level: pl.quality.level, basis: pl.n.incomeBasis, income: pl.alloc.income, tiers, free: pl.alloc.free, shortfall: pl.alloc.shortfall, lines, warnings: pl.warnings.map((w) => w.code), openQs: pl.questions.length, critical: pl.questions.filter((q) => q.critical).length, firstMissed: pl.alloc.firstMissed ?? null }
}

export function detStats(p, r) {
  const f = join(dir(p, r), 'determinism.txt')
  if (!existsSync(f)) return { a: 'n/a', b: 'n/a' }
  const t = readFileSync(f, 'utf8')
  const a = t.match(/200 builds: whole plan identical (\d+)\/200, hash identical (\d+)\/200/)
  const b = t.match(/50 builds[^:]*: whole plan identical (\d+)\/50, hash identical (\d+)\/50/)
  return { a: a ? `${a[1]}/200 (hash ${a[2]})` : 'n/a', b: b ? `${b[1]}/50 (hash ${b[2]})` : 'n/a', aN: a ? +a[1] : 0, bN: b ? +b[1] : 0 }
}
