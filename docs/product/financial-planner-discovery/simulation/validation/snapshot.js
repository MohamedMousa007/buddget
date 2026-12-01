// Two snapshots for the validation runs. SNAPSHOT_PACKAGE is the package's own. SNAPSHOT_VALIDATION is now the same:
// since research/05-country-values.json was ingested (market/ingest.mjs), the package snapshot holds 141 currencies,
// AED and SAR included, from two sources each. The earlier AED and SAR override (validation/market-isolated.md A1 S3,
// dated 12 November) is no longer needed.
import { SNAPSHOT } from '../data/snapshot.js'

export const SNAPSHOT_PACKAGE = SNAPSHOT
export const SNAPSHOT_VALIDATION = SNAPSHOT
