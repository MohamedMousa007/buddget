// Country packs: what the plan may assume about where a person lives. Residence country and planning currency are two
// separate inputs (profile.country, profile.planCur). Every value carries its source, date and status; only an
// `approved` value is used. A country with no pack, or a null value, means "no local prices held": the plan uses only
// the person's own numbers and the held exchange rates (document 21, council amendment A).
// Egypt is the full pack. Saudi Arabia holds the items a second check confirmed (research/06); the rest stay null.

import type { Loose } from '../types'
import HELD from './heldRates.json'
const { PROPOSED, APPROVED }: Loose = HELD

const v = (value: Loose, source: Loose, date: Loose, status: Loose = 'approved', note?: Loose) => ({ value, source, date, status, ...(note ? { note } : {}) })
const SNAP = 'data/snapshot.js (validation/market-isolated.md)'

export const COUNTRIES = {
  EG: {
    name: 'Egypt',
    currency: v('EGP', 'ISO 4217', '2026-12-01'),
    inflation: v({ low: 0.12, base: 0.127, high: 0.139 }, `${SNAP} A6: urban Oct 12.7%, nationwide Oct 12.0%, urban Sep 13.9%; October confirmed by the IMF monthly series https://api.imf.org/external/sdmx/2.1/data/IMF.STA,CPI/EGY.CPI._T.*.M?startPeriod=2024-10 (research/05 O8)`, '2026-11-10'),
    liquidRate: v(null, 'validation/market-isolated.md A4: not found as a trusted figure', '2026-12-01'),
    termRate: v(18.75, `${SNAP} A4 S9: NBE and Banque Misr 3-year certificate`, '2026-11-08'),
    // Gold: the app's own price job writes 24, 21 and 18 karat in EGP per gram (international spot times a local-market
    // dollar rate agreed across three Egyptian sites within 1.5%, times purity): one price, no buy and sell pair. The
    // prototype keeps a dated snapshot of the 21 karat row; 24 and 18 karat come from the same per-gram base by purity.
    gold21k: v(5810, "the app's price table `asset_prices`, symbols XAU_24K, XAU_21K, XAU_18K; prototype snapshot of XAU_21K (" + `${SNAP} A2 S4)`, '2026-12-01', 'approved', 'one price, no buy and sell pair: valued at one market price; a dealer\'s buying price is lower'),
    gold24k: v(6640, "derived from the XAU_21K snapshot by purity (5,810 x 24/21); the app's price table `asset_prices` holds it as XAU_24K", '2026-12-01'),
    gold18k: v(4980, "derived from the XAU_21K snapshot by purity (5,810 x 18/21); the app's price table `asset_prices` holds it as XAU_18K", '2026-12-01'),
    weekend: v(['fri', 'sat'], 'Egyptian public-sector working week; not read in this research', '2026-12-01', 'proposed'),
    yearlyCategories: v(['education.school', 'education.courses', 'transport.car_insurance', 'transport.car_licence', 'health.insurance', 'leisure.travel', 'housing.property_fees', 'giving.zakat'], 'document 21, K5 (validation people v1, v6)', '2026-12-01'),
    // Signed cheques and trust receipts can mean criminal exposure (document 17, C5; to verify with counsel).
    legalRisk: v({ cheques: true, trustReceipt: true }, 'document 17, C5; document 20, council 1 E', '2026-12-01'),
    // Wording that names local things: examples in questions and suggested rows.
    examples: v({
      transport: ['Bus', 'Metro', 'Microbus', 'Tuk-tuk', 'Taxi'], transportAsk: 'bus, metro, microbus, tuk-tuk, taxi',
      irregular: ['School fees', 'Car licence', 'Eid'], irregularAsk: 'School fees, car licence, Eid, insurance',
      savingsAsk: 'a savings account, certificates, cash at home, gold', rateAsk: 'a savings account, a certificate', billsAsk: 'mobile credit, a gas cylinder, internet, water',
      savingsKinds: ['Savings account', 'Certificate', 'Cash at home', 'Gold (grams of 21 karat)'], goldPurity: 875, place: 'in Egypt',
    }, 'documents 04 and 12 (intake wording, owner-approved package)', '2026-12-01'),
    // Savings circles (gam'eya) are common enough to ask about.
    features: v({ savingsCircle: true }, 'document 04, domain savings', '2026-12-01'),
  },
  // Approved from the second, independent check (research/06-saudi-verification.json, market/ingest.mjs) on the owner's
  // instruction of 2026-12-01: currency and peg, inflation range, weekend. Saver rates and gold were not verified and are
  // held as null (`not_held`), so those items plan as "no local prices held". The policy rate is information only.
  SA: {
    name: 'Saudi Arabia',
    ...Object.fromEntries(Object.entries<Loose>(PROPOSED.SA ?? {}).map(([k, x]) => [k, v(x.value, x.source, x.date, 'proposed')])),
    ...Object.fromEntries(Object.entries<Loose>(APPROVED.SA ?? {}).map(([k, x]) => [k, v(x.value, x.source, x.date, x.status, x.note)])),
    yearlyCategories: v(null, 'not decided', null, 'proposed'),
    legalRisk: v(null, 'not researched', null, 'proposed'),
    examples: v(null, 'not written', null, 'proposed'),
    features: v(null, 'not researched', null, 'proposed'),
  },
}

/** What the plan uses where nothing local is held: words that name no country's things. */
export const NEUTRAL = {
  examples: {
    transport: ['Bus', 'Train', 'Taxi', 'Fuel'], transportAsk: 'bus, train, taxi',
    irregular: ['School fees', 'Car tax and insurance', 'Holidays'], irregularAsk: 'School fees, car tax, insurance, holidays',
    savingsAsk: 'a savings account, a deposit, cash at home, gold', rateAsk: 'a savings account, a fixed deposit', billsAsk: 'mobile, internet, water, heating',
    savingsKinds: ['Savings account', 'Fixed deposit', 'Cash at home', 'Gold (grams)'], goldPurity: 999, place: 'where you live',
  },
  features: { savingsCircle: false },
}
