import type { Loose } from './types'
import { toMinor } from './money'

// Shared information (document 21, A1): what a cost typically is for households in similar conditions. Used only to
// raise a neutral "this looks low or high for a household like yours, is it right?" question and to show context with
// its source and date. Never a plan amount, and shown only when the range is verified (`verified`).
// Seeded only from figures in validation/market-isolated.md. Most of its rows are single examples, not ranges, and are
// left out; the one range it has (three household budgets) is not verified, so the shipped table raises nothing.

export const REFERENCE = [
  {
    id: 'groceries.family4.greater_cairo', cat: 'food.groceries', regions: ['greater_cairo'], householdSize: 4,
    low: { amt: 4200, cur: 'EGP' }, high: { amt: 7000, cur: 'EGP' }, per: 'month', asOf: '2026-10-22', verified: false,
    src: 'validation/market-isolated.md B2, S24 (Masrawy, 22 Oct 2026): three family-of-four budgets, Helwan about 4,200, Shubra El Kheima 4,800, Al-Warraq about 7,000 with meat, poultry and fish. Three households in one article; not verified as a range',
  },
]

/** How many people the household has: adults plus children. */
export const householdSize = (p: Loose) => (p.household?.adults ?? 1) + (p.household?.children?.length ?? 0)

/**
 * The verified ranges that a monthly line falls outside, as { line, ref, side }. Pure; `lines` are normalised lines in
 * the planning currency; a range in another currency is skipped rather than converted.
 */
export function plausibility(profile: Loose, lines: Loose, planCur: Loose, table: Loose = REFERENCE) {
  const out = []
  for (const ref of table) {
    if (!ref.verified || ref.low.cur !== planCur || ref.per !== 'month') continue
    if (!ref.regions.includes(profile.region) || householdSize(profile) !== ref.householdSize) continue
    for (const l of lines.filter((x: Loose) => x.cat === ref.cat)) {
      const side = l.monthly < toMinor(ref.low.amt, ref.low.cur) ? 'low' : l.monthly > toMinor(ref.high.amt, ref.high.cur) ? 'high' : null
      if (side) out.push({ line: l, ref, side })
    }
  }
  return out
}
