// Country packs: what the plan may assume about where a person lives. Residence country and planning currency are two
// separate inputs (profile.country, profile.planCur). Every value carries its source, date and status; only an
// `approved` value is used. A country with no pack, or a null value, means "no local prices held": the plan uses only
// the person's own numbers and the held exchange rates (document 21, council amendment A).
// Egypt is the only full pack. Saudi Arabia is `proposed` and empty until research/05-country-values.json is ingested
// (market/packs.js ingestCountryValues).

import { PROPOSED } from './held-rates.js'

const v = (value, source, date, status = 'approved') => ({ value, source, date, status })
const SNAP = 'data/snapshot.js (validation/market-isolated.md)'

export const COUNTRIES = {
  EG: {
    name: 'Egypt',
    currency: v('EGP', 'ISO 4217', '2026-12-01'),
    inflation: v({ low: 0.12, base: 0.127, high: 0.139 }, `${SNAP} A6: urban Oct 12.7%, nationwide Oct 12.0%, urban Sep 13.9%; October confirmed by the IMF monthly series https://api.imf.org/external/sdmx/2.1/data/IMF.STA,CPI/EGY.CPI._T.*.M?startPeriod=2024-10 (research/05 O8)`, '2026-11-10'),
    liquidRate: v(null, 'validation/market-isolated.md A4: not found as a trusted figure', '2026-12-01'),
    termRate: v(18.75, `${SNAP} A4 S9: NBE and Banque Misr 3-year certificate`, '2026-11-08'),
    gold21k: v(5810, `${SNAP} A2 S4: local 21 karat per gram; one source, indicative (research/05 O8: Banky buy 5,740 sell 5,790, one named source)`, '2026-12-01'),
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
  // Proposed from research/05-country-values.json (market/ingest.mjs): only values two sources agree on; nothing is used
  // until approved, so Saudi residents plan with "no local prices held" for now.
  SA: {
    name: 'Saudi Arabia',
    currency: v('SAR', 'ISO 4217', '2026-12-01'),
    ...Object.fromEntries(Object.entries(PROPOSED.SA ?? {}).map(([k, x]) => [k, v(x.value, x.source, x.date, 'proposed')])),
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
