import type { Currency } from '@/lib/store/types'

const EURO = ['AT', 'BE', 'HR', 'CY', 'EE', 'FI', 'FR', 'DE', 'GR', 'IE', 'IT', 'LV', 'LT', 'LU', 'MT', 'NL', 'PT', 'SK', 'SI', 'ES']

/** The countries whose own currency the app supports, by ISO alpha-2 code. */
const BY_COUNTRY: Record<string, Currency> = {
  EG: 'EGP', AE: 'AED', SA: 'SAR', KW: 'KWD', QA: 'QAR', BH: 'BHD', OM: 'OMR', MA: 'MAD', TN: 'TND', JO: 'JOD', US: 'USD', GB: 'GBP',
  ...Object.fromEntries(EURO.map((c) => [c, 'EUR' as Currency])),
}

/** The main currency a country implies; null when the app does not support its currency yet. */
export function currencyForCountry(code: string): Currency | null {
  return BY_COUNTRY[code.toUpperCase()] ?? null
}

/** The one country a currency belongs to, to prefill the country picker; null for a shared currency such as the euro. */
export function countryForCurrency(currency: Currency): string | null {
  const codes = Object.keys(BY_COUNTRY).filter((c) => BY_COUNTRY[c] === currency)
  return codes.length === 1 ? codes[0] : null
}
