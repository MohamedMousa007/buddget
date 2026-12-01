// All engine arithmetic is in integer minor units of the planning currency. Original values are never overwritten.

export const toMinor = (major) => Math.round(major * 100)

export const fmt = (minor, cur) => `${cur} ${Math.round(minor / 100).toLocaleString('en-US')}`

/** Splits `total` across `weights` so the parts add up to exactly `total` (largest remainder, ties by index). */
export function splitExact(total, weights) {
  const sum = weights.reduce((a, b) => a + b, 0)
  if (sum <= 0 || total <= 0) return weights.map(() => 0)
  const raw = weights.map((w) => (total * w) / sum)
  const out = raw.map(Math.floor)
  let left = total - out.reduce((a, b) => a + b, 0)
  const order = raw.map((r, i) => [r - Math.floor(r), i]).sort((a, b) => b[0] - a[0] || a[1] - b[1])
  for (let k = 0; left > 0; k++, left--) out[order[k % order.length][1]]++
  return out
}

/**
 * value is { amt, cur } in major units, or { mg, purity } for gold (purity in parts per thousand, 875 = 21 karat).
 * Returns { minor, orig, via? } in the planning currency, or { error } when the snapshot has no rate.
 * A missing rate is an error on purpose: two currencies are never added without a dated conversion.
 */
export function convert(value, snap, planCur) {
  const fxOf = (cur) => (cur === snap.base ? { perUnit: 1, asOf: snap.asOf, src: 'base' } : snap.fx[cur])
  const out = fxOf(planCur)
  if (!out) return { error: `no rate for ${planCur}` }
  if (value.mg !== undefined) {
    if (!snap.gold) return { error: 'no gold price' }
    const base = (value.mg / 1000) * (value.purity / 1000) * snap.gold.perGram24k
    return {
      minor: Math.round((base / out.perUnit) * 100),
      orig: value,
      via: { kind: 'gold', price: snap.gold.perGram24k, asOf: snap.gold.asOf, src: snap.gold.src },
    }
  }
  if (value.cur === planCur) return { minor: toMinor(value.amt), orig: value }
  const inn = fxOf(value.cur)
  if (!inn) return { error: `no rate for ${value.cur}` }
  return {
    minor: Math.round(((value.amt * inn.perUnit) / out.perUnit) * 100),
    orig: value,
    via: { kind: 'fx', rate: inn.perUnit / out.perUnit, asOf: inn.asOf, src: inn.src },
  }
}

/** Stable JSON (sorted keys) and a short FNV-1a hash of it, to stamp a plan with the inputs that produced it. */
export function stable(v) {
  if (Array.isArray(v)) return `[${v.map(stable).join(',')}]`
  if (v && typeof v === 'object') return `{${Object.keys(v).sort().map((k) => `${JSON.stringify(k)}:${stable(v[k])}`).join(',')}}`
  return JSON.stringify(v) ?? 'null'
}

export function hash(v) {
  let h = 0x811c9dc5
  for (const ch of stable(v)) h = Math.imul(h ^ ch.charCodeAt(0), 0x01000193)
  return (h >>> 0).toString(16).padStart(8, '0')
}
