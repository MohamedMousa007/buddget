// The market snapshot the engine is handed. Every value names its row in research/03-egypt-market.md and its date.
// A plan stores the snapshot id, so a figure can be reproduced later even after prices move.
// Values the research could not verify are left out on purpose (for example a typical credit-card rate): the engine
// then asks the user instead of assuming.

export const SNAPSHOT = {
  id: 'EG-2026-12-01',
  asOf: '2026-12-01',
  base: 'EGP',
  fx: {
    // Mid-market aggregator rate, not a bank buy or sell rate.
    USD: { perUnit: 54.41, asOf: '2026-12-01', src: 'R3 S09 open.er-api.com' },
  },
  // Mean of two aggregators for 24 karat; dealer charges and the buy-sell spread are not included.
  gold: { perGram24k: 6365, asOf: '2026-12-01', src: 'R3 S07 goldpricedata.com, S08 goldpricez.com' },
  // What a safe saving product pays. A debt costing more than this is worth paying down before extra saving.
  safeReturn: { apr: 18.75, asOf: '2026-11-19', src: 'R3 S19 NBE 3-year fixed certificate via Banky' },
  inflationYoY: { rate: 0.127, asOf: '2026-11-09', src: 'R3 S01 CAPMAS urban headline, October 2026, via Arab News' },
  typicalCardApr: null,
  estimatesAsOf: '2026-03-27',
  // How old each kind of data may be before the plan calls it stale. Product choice, tied to how fast each one moves.
  maxAgeDays: { fx: 3, gold: 3, estimates: 365 },
}
