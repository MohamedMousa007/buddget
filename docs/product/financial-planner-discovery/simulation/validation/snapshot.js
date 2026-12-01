// Two snapshots for the validation runs. SNAPSHOT_PACKAGE is the package's own, unchanged. SNAPSHOT_VALIDATION adds
// the AED and SAR rates from validation/market-isolated.md (Part A, row A1, source S3) and changes nothing else.
// perUnit is pounds per unit of the currency, the middle of the bank buy and sell rates.
import { SNAPSHOT } from '../data/snapshot.js'

export const SNAPSHOT_PACKAGE = SNAPSHOT

export const SNAPSHOT_VALIDATION = {
  ...SNAPSHOT,
  fx: {
    ...SNAPSHOT.fx,
    SAR: { perUnit: 14.23, asOf: '2026-11-12', src: 'validation/market-isolated.md A1 S3 banker.news: NBE and Banque Misr buy 14.18, sell 14.28, middle 14.23; dated 12 Nov 2026' },
    AED: { perUnit: 14.57, asOf: '2026-11-12', src: 'validation/market-isolated.md A1 S3 banker.news: NBE and Banque Misr buy 14.55, sell 14.59, middle 14.57; dated 12 Nov 2026; the file calls this value unreliable against the dollar rate' },
  },
}
