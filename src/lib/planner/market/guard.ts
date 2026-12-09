// Feed guards and the snapshot cut (document 21, A9 to A11). Pure: fetched readings and the last snapshot in, the value
// to use and its status out. No clock: the caller passes `now`. Tolerances live in engine/policy.js (feed, maxAgeDays).
import type { Loose } from '../types'
import { POLICY } from '../policy'

const DAY = 864e5
const ageDays = (at: Loose, now: Loose) => (Date.parse(now) - Date.parse(at)) / DAY

/**
 * One fast value (an exchange rate or a gold price). `readings` are [{ src, value, at }] from different sources, `at`
 * an ISO date or date-time; `last` is the value in the last snapshot ({ value, asOf, src, repeats }). Returns
 * { value, asOf, src, status: 'fresh' | 'stale', reasons, repeats }. A reading is used only if it is younger than the
 * maximum age, two sources agree within the band, it has not jumped beyond the band from the last snapshot, and it is
 * not frozen (identical to the last digit over `frozenRepeats` fetches). Otherwise the last good value is kept and
 * labelled stale; `held` carries the value a person must approve or reject.
 */
export function guardReading(kind: Loose, readings: Loose, last: Loose, now: Loose, policy: Loose = POLICY) {
  const F: Loose = policy.feed
  const maxAge = policy.maxAgeDays[kind]
  const reasons: Loose = []
  const fresh = (readings ?? []).filter((r: Loose) => typeof r.value === 'number' && Number.isFinite(r.value) && r.value > 0 && ageDays(r.at, now) <= maxAge && ageDays(r.at, now) >= 0)
  if (fresh.length < (readings ?? []).length) reasons.push('a reading was older than the maximum age or not a number')
  const keep = (why: Loose, held: Loose = null) => ({ value: last?.value ?? null, asOf: last?.asOf ?? null, src: last?.src ?? null, status: 'stale', reasons: [...reasons, why], repeats: last?.repeats ?? 0, ...(held ? { held } : {}) })
  const sources = [...new Set(fresh.map((r: Loose) => r.src))]
  if (sources.length < 2) return keep('fewer than two sources')
  // The newest reading of each source.
  const latest = sources.map((src) => fresh.filter((r: Loose) => r.src === src).sort((a: Loose, b: Loose) => (a.at < b.at ? 1 : -1))[0])
  const values = latest.map((r) => r.value).sort((a, b) => a - b)
  const mid = (values[0] + values[values.length - 1]) / 2
  if ((values[values.length - 1] - values[0]) / mid > F.agreeBand[kind]) return keep('the sources disagree beyond the band')
  const value = Math.round(mid * 1e6) / 1e6
  if (last?.value && Math.abs(value - last.value) / last.value > F.jumpBand[kind]) return keep('a move beyond the band from the last snapshot: held for approval', { value, from: latest })
  const repeats = last?.value === value ? (last.repeats ?? 1) + 1 : 1
  if (repeats >= F.frozenRepeats) return { ...keep('identical to the last digit over repeated fetches: the feed looks frozen'), repeats }
  const asOf = latest.map((r) => r.at).sort().reverse()[0].slice(0, 10)
  return { value, asOf, src: latest.map((r) => r.src).join(' + '), status: 'fresh', reasons, repeats }
}

const deepFreeze = (o: Loose) => {
  if (o && typeof o === 'object' && !Object.isFrozen(o)) {
    Object.freeze(o)
    for (const v of Object.values<Loose>(o)) deepFreeze(v)
  }
  return o
}
const getPath = (o: Loose, path: Loose) => path.split('.').reduce((x: Loose, k: Loose) => (x == null ? undefined : x[k]), o)
const setPath = (o: Loose, path: Loose, v: Loose) => {
  const ks = path.split('.')
  const last = ks.pop()
  let x = o
  for (const k of ks) x = x[k] = { ...(x[k] ?? {}) }
  x[last] = v
}

/**
 * The snapshot-cut rule (A10, A11). A new snapshot is cut once a day, or on an approved change to a slow value; never
 * on every feed tick. It is a new immutable object with its own id; the previous one is never edited. `guarded` maps a
 * path ('fx.USD.perUnit', 'gold.perGram24k', 'gold.local21k.price') to a guardReading result: a fresh value replaces
 * the old one; a stale one keeps it and is marked. `approvals` are [{ path, old, new, src, link, by }] for slow values
 * (inflation, saving rates, tariffs): applied only when `old` equals what the snapshot holds. Returns
 * { snapshot, cut, applied, refused, stale }.
 */
export function cutSnapshot(prev: Loose, { date, guarded = {}, approvals = [] }: Loose) {
  const refused = approvals.filter((a: Loose) => !a.src || !a.link || getPath(prev, a.path) !== a.old)
  const applied = approvals.filter((a: Loose) => !refused.includes(a))
  if (date <= prev.asOf && applied.length === 0) return { snapshot: prev, cut: false, applied, refused, stale: [] }
  const next = structuredClone(prev)
  next.id = `${prev.id.split('-')[0]}-${date}${date === prev.asOf ? `.${(prev.revision ?? 0) + 1}` : ''}`
  next.revision = date === prev.asOf ? (prev.revision ?? 0) + 1 : 0
  next.asOf = date
  next.previous = prev.id
  const stale = []
  for (const [path, g] of Object.entries<Loose>(guarded)) {
    const parent = path.split('.').slice(0, -1).join('.')
    const node = getPath(next, parent)
    if (!node) continue
    if (g.status === 'fresh') { setPath(next, path, g.value); node.asOf = g.asOf; node.src = g.src; node.repeats = g.repeats; delete node.stale }
    else { node.stale = { since: node.asOf, reasons: g.reasons }; node.repeats = g.repeats; stale.push(path) }
  }
  for (const a of applied) setPath(next, a.path, a.new)
  next.approvals = applied.map((a: Loose) => ({ path: a.path, old: a.old, new: a.new, src: a.src, link: a.link, by: a.by ?? null }))
  return { snapshot: deepFreeze(next), cut: true, applied, refused, stale }
}
