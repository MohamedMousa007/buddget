// All engine arithmetic is in integer minor units of the planning currency. Original values are never overwritten.
// Only + - * / are used on money: they are correctly rounded IEEE operations, so every JavaScript engine (and a port)
// gets the same result. `**` and Math.pow are not required to be, so powers are loops.

// Minor units per currency (ISO 4217 exponents): most currencies have 2 decimals; these have 0 or 3.
import { DECIMALS as ISO_DECIMALS, DISPLAY_DIGITS } from '../data/held-rates.js'
// The ISO 4217 table from the research file wins; this short list covers codes it does not hold.
const KNOWN = { JPY: 0, KRW: 0, VND: 0, CLP: 0, ISK: 0, UGX: 0, XAF: 0, XOF: 0, PYG: 0, RWF: 0, KWD: 3, BHD: 3, OMR: 3, JOD: 3, TND: 3, LYD: 3, IQD: 3 }
/** How many decimals a currency's minor unit has. */
export const decimalsOf = (cur) => ISO_DECIMALS[cur] ?? KNOWN[cur] ?? 2
/** Minor units in one major unit (100 for EGP, 1,000 for KWD, 1 for JPY). */
export const unitOf = (cur) => { let u = 1; for (let i = 0; i < decimalsOf(cur); i++) u *= 10; return u }

/** Major units to minor units of `cur`, rounding half away from zero on the decimal digits as written, not on a float. */
export function toMinor(major, cur) {
  const d = decimalsOf(cur)
  const s = typeof major === 'string' ? major.trim() : String(major)
  const m = /^(-?)(\d+)(?:\.(\d*))?$/.exec(s)
  if (!m) return Math.round(Number(major) * unitOf(cur))
  const frac = (m[3] ?? '').padEnd(d + 1, '0')
  const minor = Number(m[2]) * unitOf(cur) + (d ? Number(frac.slice(0, d)) : 0) + (Number(frac[d]) >= 5 ? 1 : 0)
  return m[1] === '-' && minor !== 0 ? -minor : minor
}

/** Digits shown for a currency: its decimals when a unit is worth half a dollar or more (fixed at ingest), else 0. */
export const displayDigitsOf = (cur) => DISPLAY_DIGITS[cur] ?? 0
/** An amount for display only, with the currency's display digits. The plan itself is never rounded. */
export const fmtAmount = (minor, cur) => { const d = displayDigitsOf(cur); return (minor / unitOf(cur)).toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d }) }
/** The amount with its currency code. */
export const fmt = (minor, cur) => `${cur} ${fmtAmount(minor, cur)}`

/** x to a whole power n >= 0, by repeated multiplication. */
export function powInt(x, n) {
  let r = 1
  for (let i = 0; i < n; i++) r *= x
  return r
}

/** Monthly rate m with (1 + m)^12 = 1 + yearly, by bisection with a fixed number of steps. */
export function monthlyOfYearly(yearly, steps = 60) {
  let lo = 0
  let hi = yearly
  for (let i = 0; i < steps; i++) {
    const mid = (lo + hi) / 2
    if (powInt(1 + mid, 12) < 1 + yearly) lo = mid
    else hi = mid
  }
  return (lo + hi) / 2
}

/** Level payment that clears `balance` in `months` at monthly rate `r` (B r / (1 - (1 + r)^-n)), rounded up. */
export function amortising(balance, r, months) {
  if (months <= 0) return balance
  if (r <= 0) return Math.ceil(balance / months)
  return Math.ceil((balance * r) / (1 - 1 / powInt(1 + r, months)))
}

/** Monthly rate implied by a level payment over `months` on `principal` (bisection, fixed steps). */
export function impliedMonthlyRate(principal, payment, months, steps = 80) {
  if (payment * months <= principal) return 0
  let lo = 0
  let hi = 1
  for (let i = 0; i < steps; i++) {
    const r = (lo + hi) / 2
    const pv = (payment * (1 - 1 / powInt(1 + r, months))) / r
    if (pv > principal) lo = r
    else hi = r
  }
  return (lo + hi) / 2
}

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
 * Shares `total` in proportion to `weights` without giving any part more than its cap; what a capped part cannot take
 * is shared again among the rest. The parts add up to min(total, sum of caps) exactly.
 */
export function shareCapped(total, caps, weights) {
  const out = caps.map(() => 0)
  let left = Math.min(total, caps.reduce((a, b) => a + b, 0))
  let open = caps.map((c, i) => i).filter((i) => caps[i] > 0)
  while (left > 0 && open.length) {
    const parts = splitExact(left, open.map((i) => (weights[i] > 0 ? weights[i] : 1)))
    const over = open.filter((i, k) => out[i] + parts[k] >= caps[i])
    if (over.length === 0) {
      open.forEach((i, k) => (out[i] += parts[k]))
      break
    }
    for (const i of over) {
      left -= caps[i] - out[i]
      out[i] = caps[i]
    }
    open = open.filter((i) => !over.includes(i))
  }
  return out
}

/** The price of a gram of gold at this purity, for the side the person deals on: the local 21 karat price when the
 * snapshot has one (A9), else the 24 karat price scaled by purity. `side` is 'in' (the person holds or receives it: a
 * dealer buys) or 'out' (the person must pay it: a dealer sells). */
export function goldPerGram(snap, purity, side) {
  const local = snap.gold.local21k
  if (local) {
    // One local per-gram base: 24, 21 and 18 karat (and any purity) are the 21 karat price scaled by purity.
    const sided = purity === 875 ? (side === 'out' ? local.sell : side === 'in' ? local.buy : null) : null
    const karat = purity >= 995 ? '24k' : purity === 875 ? '21k' : purity === 750 ? '18k' : `${purity}/1000`
    return { price: sided ?? (local.price * purity) / 875, karat, sideKnown: sided != null, derived: purity !== 875, asOf: local.asOf, src: local.src }
  }
  return { price: (purity / 1000) * snap.gold.perGram24k, karat: '24k', sideKnown: false, asOf: snap.gold.asOf, src: snap.gold.src }
}

/**
 * value is { amt, cur } in major units, or { mg, purity } for gold (purity in parts per thousand, 875 = 21 karat).
 * Returns { minor, orig, via? } in the planning currency, or { error } when the snapshot has no rate.
 * A missing rate is an error on purpose: two currencies are never added without a dated conversion.
 * `side` picks the bank's buy rate for money coming in ('in') and its sell rate for money going out ('out'), when the
 * snapshot holds them and one side of the conversion is the snapshot's base currency; otherwise the mid rate.
 */
export function convert(value, snap, planCur, side) {
  // A value already in the planning currency needs no rate at all.
  if (value.mg === undefined && value.cur === planCur) return { minor: toMinor(value.amt, planCur), orig: value }
  const fxOf = (cur) => (cur === snap.base ? { perUnit: 1, asOf: snap.asOf, src: 'base' } : snap.fx?.[cur])
  const out = fxOf(planCur)
  if (!out) return { error: `no rate for ${planCur}` }
  if (value.mg !== undefined) {
    if (!snap.gold || !snap.gold.perGram24k && !snap.gold.local21k) return { error: 'no local gold price held for where you live' }
    const g = goldPerGram(snap, value.purity, side)
    const base = (value.mg / 1000) * g.price
    return {
      minor: Math.round((base / out.perUnit) * unitOf(planCur)),
      orig: value,
      via: { kind: 'gold', price: g.price, karat: g.karat, side: side ?? null, sideKnown: g.sideKnown, asOf: g.asOf, src: g.src },
    }
  }
  const inn = fxOf(value.cur)
  if (!inn) return { error: `no rate for ${value.cur}` }
  const sided = planCur === snap.base && side ? (side === 'in' ? inn.buy : inn.sell) : null
  // QA1-11: money in the base currency counted in a foreign plan currency goes through the bank the other way round: money
  // coming in buys the plan currency at the bank's sell rate, money going out is paid for at its buy rate.
  const sidedOut = value.cur === snap.base && planCur !== snap.base && side ? (side === 'in' ? out.sell : out.buy) : null
  const rate = sided ?? inn.perUnit
  const per = sidedOut ?? out.perUnit
  return {
    minor: Math.round(((value.amt * rate) / per) * unitOf(planCur)),
    orig: value,
    via: { kind: 'fx', rate: rate / per, side: sided != null || sidedOut != null ? side : 'mid', asOf: inn.asOf, src: inn.src },
  }
}

const isRecord = (x) => x && typeof x === 'object' && !Array.isArray(x) && typeof x.id === 'string'
const byId = (a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)

/**
 * Canonical JSON: keys sorted, undefined dropped, -0 written as 0, arrays of records sorted by id, NaN and Infinity
 * rejected. Two inputs that mean the same thing give the same string, whatever order the store returned them in.
 */
export function canonical(v) {
  if (typeof v === 'number') {
    if (!Number.isFinite(v)) throw new Error('canonical: a number that is not finite cannot be hashed')
    return JSON.stringify(Object.is(v, -0) ? 0 : v)
  }
  if (Array.isArray(v)) {
    // Records are ordered by id, and records that share an id (a removal logged twice) by their whole content, so the
    // order the store returns them in never changes the hash.
    if (v.length > 0 && v.every(isRecord)) {
      const xs = v.map((x) => [x.id, canonical(x)]).sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : a[1] < b[1] ? -1 : a[1] > b[1] ? 1 : 0))
      return `[${xs.map((x) => x[1]).join(',')}]`
    }
    return `[${v.map((x) => (x === undefined ? 'null' : canonical(x))).join(',')}]`
  }
  if (v && typeof v === 'object') {
    return `{${Object.keys(v).filter((k) => v[k] !== undefined).sort().map((k) => `${JSON.stringify(k)}:${canonical(v[k])}`).join(',')}}`
  }
  return JSON.stringify(v) ?? 'null'
}

/** Order-preserving JSON with sorted keys, for comparing two plans exactly (arrays keep their order). */
export function stable(v) {
  if (Array.isArray(v)) return `[${v.map(stable).join(',')}]`
  if (v && typeof v === 'object') return `{${Object.keys(v).sort().map((k) => `${JSON.stringify(k)}:${stable(v[k])}`).join(',')}}`
  return JSON.stringify(v) ?? 'null'
}

/** A short FNV-1a hash of the canonical form, to stamp a plan with the inputs that produced it. */
export function hash(v) {
  let h = 0x811c9dc5
  for (const ch of canonical(v)) h = Math.imul(h ^ ch.charCodeAt(0), 0x01000193)
  return (h >>> 0).toString(16).padStart(8, '0')
}
