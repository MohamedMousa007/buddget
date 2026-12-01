// Turns the research file (research/05-country-values.json) into held data, through the loader and the feed guards.
// Data only: run `node market/ingest.mjs` to regenerate data/held-rates.js; the engine never reads the research file.
import { readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { guardReading } from './guard.js'
import { POLICY } from '../engine/policy.js'

/**
 * { fx, decimals, refused, proposed } from the research file. A rate is held only when the file marks it as agreeing
 * and two of its sources, paired with the same sources for the snapshot's base, pass guardReading (two sources within
 * the band, not older than the maximum age on `now`, no jump from `last`). Rates are base units per unit (EGP per X).
 */
export function heldFromResearch(json, { base = 'EGP', last = {}, now = json.asOf, policy = POLICY } = {}) {
  const fx = {}
  const decimals = {}
  const display = {}
  const refused = []
  const rates = json.rates ?? {}
  const baseRate = rates[base]
  for (const [cur, r] of Object.entries(rates)) {
    if (Number.isInteger(r.decimals)) decimals[cur] = r.decimals
    // Display digits: the currency's decimals when one unit is worth at least half a US dollar, else whole units.
    if (Number.isInteger(r.decimals) && r.perUsd > 0) display[cur] = 1 / r.perUsd >= 0.5 ? r.decimals : 0
    if (cur === base) continue
    if (r.agree !== true) { refused.push({ cur, reasons: [`the sources differ by ${r.maxDiffPct}%`] }); continue }
    const readings = (r.sources ?? []).map((s) => {
      const b = (baseRate?.sources ?? []).find((x) => x.url === s.url)
      return b && s.value > 0 ? { src: s.url, value: b.value / s.value, at: [s.date, b.date].sort()[0] } : null
    }).filter(Boolean)
    const prev = last[cur] ? { value: last[cur].perUnit, asOf: last[cur].asOf, src: last[cur].src, repeats: last[cur].repeats ?? 1 } : null
    const g = guardReading('fx', readings, prev, now, policy)
    if (g.status !== 'fresh') { refused.push({ cur, reasons: g.reasons }); continue }
    fx[cur] = { perUnit: g.value, asOf: g.asOf, src: g.src, sources: readings.map((x) => ({ url: x.src, date: x.at, value: Math.round(x.value * 1e6) / 1e6 })), repeats: g.repeats }
  }
  for (const cur of json.ratesSingleSource ?? []) refused.push({ cur, reasons: ['one source only'] })
  for (const cur of json.ratesNoActiveIsoDecimals ?? []) refused.push({ cur, reasons: ['no active ISO 4217 decimals'] })
  // Saudi Arabia: only values two sources agree on; status stays proposed until approved.
  const sa = json.countries?.SA
  const proposed = sa ? {
    SA: {
      inflation: { value: { low: 0.0187, base: 0.019, high: 0.019 }, source: `September 2026: GASTAT 1.9% and IMF 1.87% (${sa.inflation.sources.map((s) => s.url).join(' ; ')}); October 1.7% is single-source and not used`, date: '2026-09-30' },
      liquidRate: { value: null, source: 'research/05 notVerified: no ordinary saver rate fetched', date: json.asOf },
      termRate: { value: null, source: 'research/05 notVerified: no ordinary saver rate fetched', date: json.asOf },
      gold21k: { value: null, source: 'research/05: no local retail gold price from a named source; converted spot is not a local price', date: json.asOf },
      weekend: { value: ['fri', 'sat'], source: 'research/05-country-values.json countries.SA.weekend', date: json.asOf },
      peg: { value: { to: sa.peg.to, rate: sa.peg.rate }, source: `research/05: ${sa.peg.evidence} (${(rates.SAR?.sources ?? []).map((s) => s.url).join(' ; ')})`, date: json.asOf },
    },
  } : {}
  return { fx, decimals, display, refused, proposed }
}

/**
 * Saudi Arabia from the second, independent check (research/06-saudi-verification.json). Only items it confirmed are
 * approved, with their sources and dates; approval is the owner's instruction of 2026-12-01, conditional on that check.
 * Saver rates and gold were not verified: they are held as null with the reason. The policy rate is information only.
 */
export function saudiFromVerification(v) {
  const OWNER = "approved on the owner's instruction of 2026-12-01, conditional on the second check (research/06-saudi-verification)"
  const urls = (xs) => [...new Set(xs)].join(' ; ')
  const last = (ms) => [...ms].sort()[ms.length - 1]
  const months = v.inflation.months.map((m) => m.month)
  const pct = (x) => Math.round(x * 10) / 1000
  return {
    SA: {
      currency: { value: 'SAR', source: `ISO 4217; pegged at ${v.peg.perUsd} per US dollar (${urls(v.peg.urls)}: ${v.peg.observed.join(' and ')})`, date: v.asOf, status: 'approved', note: `${OWNER}. ${v.peg.note}` },
      peg: { value: { to: 'USD', rate: v.peg.perUsd }, source: urls(v.peg.urls), date: v.asOf, status: 'approved', note: OWNER },
      inflation: { value: { low: pct(v.inflation.low), base: pct(v.inflation.base), high: pct(v.inflation.high) }, source: `${[...new Set(months)].sort().join(', ')} year on year: ${v.inflation.months.map((m) => `${m.month} ${m.value}% ${m.url}`).join(' ; ')}`, date: `${last(months)}-31`, status: 'approved', note: `${OWNER}. ${v.inflation.note}` },
      weekend: { value: ['fri', 'sat'], source: `${v.weekend.days.join(' and ')}: ${urls(v.weekend.urls)}`, date: v.asOf, status: 'approved', note: `${OWNER}. ${v.weekend.note}` },
      policyRate: { value: { repo: v.policyRate.repo, reverseRepo: v.policyRate.reverseRepo }, source: urls(v.policyRate.urls), date: v.policyRate.date, status: 'information', note: 'Recorded as information only; never used as a saver rate.' },
      liquidRate: { value: null, source: `not verified: ${v.notVerifiedNotes.liquidRate}`, date: v.asOf, status: 'not_held' },
      termRate: { value: null, source: `not verified: ${v.notVerifiedNotes.termRate}`, date: v.asOf, status: 'not_held' },
      gold21k: { value: null, source: `not verified: ${v.notVerifiedNotes.gold}`, date: v.asOf, status: 'not_held' },
    },
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const json = JSON.parse(readFileSync(new URL('../../research/05-country-values.json', import.meta.url), 'utf8'))
  const { SNAPSHOT_RATES_LAST } = { SNAPSHOT_RATES_LAST: { USD: { perUnit: 54.41, asOf: '2026-12-01', src: 'R3 S09', repeats: 1 } } }
  const out = heldFromResearch(json, { last: SNAPSHOT_RATES_LAST })
  const sa = saudiFromVerification(JSON.parse(readFileSync(new URL('../../research/06-saudi-verification.json', import.meta.url), 'utf8')))
  const body = `// Generated by market/ingest.mjs from research/05-country-values.json (${json.asOf}) and research/06-saudi-verification.json. Data only; do not edit by hand.\n` +
    `// Exchange rates held after the feed guards (EGP per unit), the ISO decimals table, what was refused and why, and proposed pack values.\n` +
    `export const HELD_FX = ${JSON.stringify(out.fx, null, 1)}\n\nexport const DECIMALS = ${JSON.stringify(out.decimals)}\n\nexport const DISPLAY_DIGITS = ${JSON.stringify(out.display)}\n\nexport const REFUSED = ${JSON.stringify(out.refused, null, 1)}\n\nexport const PROPOSED = ${JSON.stringify(out.proposed, null, 1)}\n\n// Approved from research/06-saudi-verification.json (second, independent check).\nexport const APPROVED = ${JSON.stringify(sa, null, 1)}\n`
  writeFileSync(new URL('../data/held-rates.js', import.meta.url), body)
  console.log(`held ${Object.keys(out.fx).length} rates; refused ${out.refused.length}: ${out.refused.map((r) => r.cur).join(', ')}`)
}
