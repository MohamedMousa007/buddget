// Verifier's checks, read-only on runs/: (1) does shuffling the "answered" list change the plan or only the hash;
// (2) each r1 state under both snapshots: which plan figures move with market data alone.
// Run from simulation/: node validation/analysis/determinism-check.mjs v1 v4 v7
import { readFileSync } from 'node:fs'
import { buildPlan } from '../../engine/plan.js'
import { SNAPSHOT_PACKAGE, SNAPSHOT_VALIDATION } from '../snapshot.js'

const ids = process.argv.slice(2)
const load = (id) => JSON.parse(readFileSync(new URL(`../runs/${id}/r1/state.json`, import.meta.url)))
const strip = (p) => JSON.stringify({ ...p, meta: { ...p.meta, inputHash: null } })
const key = (p) => ({
  status: p.status, level: p.quality.level, income: p.alloc.income, shortfall: p.alloc.shortfall, free: p.alloc.free,
  dropped: p.n.warnings.filter((w) => w.drops).length,
  funded: Object.fromEntries(p.alloc.parts.filter((x) => x.funded || x.want).map((x) => [x.id, [x.want, x.funded]])),
  reserve: [p.reserve.now, p.reserve.starterTarget, p.reserve.fullTarget],
})

for (const id of ids) {
  const s = load(id)
  const base = buildPlan(s, SNAPSHOT_VALIDATION)
  // reverse and rotate the answered list (deterministic permutations)
  const perms = [[...(s.answered ?? [])].reverse(), [...(s.answered ?? [])].slice(1).concat((s.answered ?? []).slice(0, 1))]
  let planSame = 0, hashSame = 0
  for (const a of perms) {
    const p = buildPlan({ ...s, answered: a }, SNAPSHOT_VALIDATION)
    if (strip(p) === strip(base)) planSame++
    if (p.meta.inputHash === base.meta.inputHash) hashSame++
  }
  console.log(`${id}: answered permuted x${perms.length}: plan (minus hash) identical ${planSame}/${perms.length}, hash identical ${hashSame}/${perms.length}`)

  const pkg = buildPlan(s, SNAPSHOT_PACKAGE)
  const A = key(base), B = key(pkg)
  const moved = []
  for (const k of ['status', 'level', 'income', 'shortfall', 'free', 'dropped']) if (A[k] !== B[k]) moved.push(`${k} ${B[k]} -> ${A[k]}`)
  for (const [i, v] of A.reserve.entries()) if (v !== B.reserve[i]) moved.push(`reserve[${['now', 'starter', 'full'][i]}] ${B.reserve[i]} -> ${v}`)
  const ids2 = new Set([...Object.keys(A.funded), ...Object.keys(B.funded)])
  for (const x of ids2) if (JSON.stringify(A.funded[x]) !== JSON.stringify(B.funded[x])) moved.push(`${x} ${JSON.stringify(B.funded[x])} -> ${JSON.stringify(A.funded[x])}`)
  console.log(`${id}: package -> validation snapshot: ${moved.length} figures move${moved.length ? ': ' + moved.join('; ') : ''}`)
}
