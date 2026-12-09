// The market a plan may use for one person: the country pack of where they live, and the global exchange rates.
// Pure. A snapshot is cut for one country; a person living elsewhere gets only its exchange rates (global values),
// never its local prices. Only `approved` pack values are used.
import type { Loose } from '../types'
import { COUNTRIES, NEUTRAL } from './countries'
import { POLICY } from '../policy'
import { guardReading } from './guard'

const approved = (x: Loose) => (x && x.status === 'approved' && x.value !== null && x.value !== undefined ? x.value : null)

/** The pack facts the questions and the engine read, for a country code. Never throws. */
export function packFor(country: Loose, packs: Loose = COUNTRIES) {
  const pack = packs[country] ?? null
  const values = pack ? Object.fromEntries(Object.entries<Loose>(pack).filter(([k]) => k !== 'name').map(([k, x]) => [k, approved(x)])) : {}
  const local = Boolean(values.inflation || values.termRate || values.liquidRate || values.gold21k)
  // Which local items are held and which are not, so the page can say "inflation held; saving rates and gold not held".
  const ITEMS = { inflation: ['inflation'], liquidRate: ['liquidRate'], termRate: ['termRate'], gold: ['gold21k'], weekend: ['weekend'] }
  const items = pack ? Object.entries<Loose>(ITEMS).map(([item, [k]]) => ({ item, held: values[k] != null, source: pack[k]?.source ?? null, date: pack[k]?.date ?? null })) : []
  return {
    country: country ?? null,
    pack: pack ? (Object.values<Loose>(pack).some((x: Loose) => x?.status === 'approved' && x.value !== null) ? 'approved' : 'proposed') : 'none',
    noLocalPrices: !local,
    noLocalRates: values.termRate == null && values.liquidRate == null,
    noLocalGold: values.gold21k == null,
    items,
    legalRisk: Boolean(values.legalRisk?.cheques || values.legalRisk?.trustReceipt),
    yearlyCategories: values.yearlyCategories ?? POLICY.yearlyCategories,
    weekend: values.weekend ?? null,
    examples: values.examples ?? NEUTRAL.examples,
    features: values.features ?? NEUTRAL.features,
    currency: values.currency ?? null,
    values,
  }
}

/**
 * The snapshot a plan may use for this person. Same country as the snapshot: the snapshot itself. Elsewhere: only the
 * snapshot's exchange rates, plus whatever the person's own country pack holds as approved; no inflation, savings rate,
 * gold or tariff from another country.
 */
export function marketFor(profile: Loose, snap: Loose, packs: Loose = COUNTRIES) {
  const facts = packFor(profile.country, packs)
  if (snap && snap.country === profile.country) return { snap: { ...snap, market: facts }, facts }
  const v = facts.values
  const range = v.inflation ? { ...v.inflation, latest: v.inflation.base, asOf: packs[profile.country]?.inflation?.date ?? null, src: packs[profile.country]?.inflation?.source ?? null } : null
  return {
    facts,
    snap: {
      id: snap?.id ?? 'none', asOf: snap?.asOf, base: snap?.base, country: profile.country ?? null,
      fx: snap?.fx ?? {},
      gold: v.gold21k ? { perGram24k: null, asOf: packs[profile.country].gold21k.date, src: packs[profile.country].gold21k.source, local21k: { price: v.gold21k, buy: null, sell: null, asOf: packs[profile.country].gold21k.date, src: packs[profile.country].gold21k.source } } : null,
      liquidRate: v.liquidRate != null ? { apr: v.liquidRate, asOf: packs[profile.country].liquidRate.date, src: packs[profile.country].liquidRate.source } : null,
      safeReturn: v.termRate != null ? { apr: v.termRate, asOf: packs[profile.country].termRate.date, src: packs[profile.country].termRate.source } : null,
      inflation: range, tariffs: null, market: facts,
    },
  }
}

/**
 * Ingests research values as data (research/05-country-values.json). Shape:
 *   { rates: { "<CUR>": [{ src, value, at }, ...] }, countries: { "<CC>": { "<field>": { value, source, date } } } }
 * Exchange rates go through the feed guards (two sources, band, age) against `last` (the current snapshot's fx);
 * a rate that does not pass is not taken. Country values become `proposed`: nothing is used until approved (A11).
 * Returns { fx, packs, refused } and changes nothing passed in.
 */
export function ingestCountryValues(json: Loose, { last = {}, packs = COUNTRIES, now, policy = POLICY }: Loose = {}) {
  const fx: Loose = {}
  const refused = []
  for (const [cur, readings] of Object.entries<Loose>(json?.rates ?? {})) {
    const prev = last[cur] ? { value: last[cur].perUnit, asOf: last[cur].asOf, src: last[cur].src, repeats: last[cur].repeats ?? 1 } : null
    const g = guardReading('fx', readings, prev, now, policy)
    if (g.status === 'fresh') fx[cur] = { perUnit: g.value, asOf: g.asOf, src: g.src, repeats: g.repeats }
    else refused.push({ cur, reasons: g.reasons })
  }
  const next: Loose = structuredClone(packs)
  for (const [cc, fields] of Object.entries<Loose>(json?.countries ?? {})) {
    next[cc] = next[cc] ?? { name: cc }
    for (const [k, x] of Object.entries<Loose>(fields ?? {})) {
      if (!x || typeof x !== 'object' || !x.source || !x.date) { refused.push({ country: cc, field: k, reasons: ['a value needs its source and date'] }); continue }
      next[cc][k] = { value: x.value ?? null, source: x.source, date: x.date, status: 'proposed' }
    }
  }
  return { fx, packs: next, refused }
}
