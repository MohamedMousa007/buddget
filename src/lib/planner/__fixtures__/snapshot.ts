// The market snapshot the engine is handed. Every value names its source and its date. A snapshot is immutable once
// cut (market/guard.js): a plan stores the snapshot id, so a figure can be reproduced later even after prices move.
// Values the research could not verify are left out on purpose (a typical credit-card rate, a liquid saving rate): the
// engine then asks the user, or uses the next-best value and says which.
// Global values only (document 21, A1): exchange rates, gold, the inflation range, official tariffs. Never a person's
// own amounts, and never a plan amount taken from a tariff (A8).

import type { Loose } from '../types'
import HELD from '../market/heldRates.json'
const { HELD_FX } = HELD

export const SNAPSHOT: Loose = {
  id: 'EG-2026-12-01',
  asOf: '2026-12-01',
  base: 'EGP',
  // The country whose local prices this snapshot holds; its exchange rates are global values usable by anyone.
  country: 'EG',
  fx: {
    // 141 currencies held from research/05-country-values.json through market/ingest.mjs (two sources within 1.5%).
    ...HELD_FX,
    // perUnit is the mid-market rate; buy and sell are what a bank pays for and charges for the currency (A9). Money
    // coming in is converted at the buy rate, money going out at the sell rate.
    // The dollar keeps its held mid, buy and sell; the research mid (54.41 and 54.64 from two feeds) agrees with it.
    USD: { perUnit: 54.41, buy: 54.37, sell: 54.47, asOf: '2026-12-01', src: 'mid: R3 S09 open.er-api.com; buy and sell: validation/market-isolated.md A1 S1 (Youm7, NBE, Banque Misr and CIB boards, 1 Dec 2026)', sources: HELD_FX.USD.sources, repeats: 1 },
  },
  // 24 karat and the local 21 karat price per gram, from one dated roundup (A9: the price people pay is the local
  // 21 karat one). Dealer buy and sell sides for 21 karat were not found, so both sides are null and the single local
  // price is used and labelled.
  gold: {
    perGram24k: 6613, asOf: '2026-12-01', src: 'validation/market-isolated.md A2 S4 (Youm7, 1 Dec 2026); second reading S6 (Masrawy) 21k 5,765', repeats: 1,
    // One named local source per reading (Youm7 here; Banky buy 5,740 sell 5,790 in research/05): a single source does not
    // pass the feed guard, so the value is labelled indicative (open item O8).
    local21k: { price: 5810, buy: null, sell: null, asOf: '2026-12-01', src: 'validation/market-isolated.md A2 S4 (Youm7, 1 Dec 2026); one source, indicative', indicative: true },
  },
  // What a liquid saving account pays: the right yardstick for "is this debt costly" after the user's own rate (A6).
  // Not verified (validation/market-isolated.md A4: conflicting snippets only), so null.
  liquidRate: null,
  // What a safe term saving product pays (illiquid, early break penalised). Shown as the term rate when used.
  safeReturn: { apr: 18.75, asOf: '2026-11-08', src: 'validation/market-isolated.md A4 S9 (NBE Platinum and Banque Misr Al-Qimma 3-year, effective 8 Nov 2026)' },
  // Inflation is a range, never one precise input (A7): low and high are the nearest published readings around the
  // base. `latest` is the newest reading; a re-plan prompt appears when it leaves the range of a plan's snapshot.
  inflation: {
    low: 0.12, base: 0.127, high: 0.139, latest: 0.127, asOf: '2026-11-10',
    src: 'validation/market-isolated.md A6: urban October 12.7% (S12, CAPMAS via EnterpriseAM, 10 Nov 2026), matched by the IMF monthly series https://api.imf.org/external/sdmx/2.1/data/IMF.STA,CPI/EGY.CPI._T.*.M?startPeriod=2024-10 (12.70%, research/05 O8) as base; nationwide October 12.0% (one snippet) as low; urban September 13.9% (S12) as high',
  },
  // Official tariffs are held as global facts for "a price change is coming" notices only, never as plan inputs (A8).
  tariffs: {
    metroSingleTicket: { bands: [10, 12, 15, 20], asOf: '2026-03-27', src: 'validation/market-isolated.md A8 S16 (Masrawy, 27 Mar 2026)' },
  },
}
