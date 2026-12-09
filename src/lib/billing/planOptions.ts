import type { PurchasesPackage } from '@revenuecat/purchases-capacitor'
import { formatAmount } from '@/lib/utils/formatters'

export interface PlanOption {
  pkg: PurchasesPackage
  kind: 'annual' | 'monthly'
  /** The amount charged each period: the store's figure and currency, written number then code. */
  price: string
  /** Annual only: the monthly equivalent, as smaller secondary text. */
  perMonth: string | null
}

const KIND: Record<string, 'annual' | 'monthly'> = { ANNUAL: 'annual', MONTHLY: 'monthly' }

/** Annual first. The main price is the amount actually charged for the period (the yearly amount for annual). */
export function buildPlanOptions(packages: readonly PurchasesPackage[]): PlanOption[] {
  const options: PlanOption[] = []
  for (const pkg of packages) {
    const kind = KIND[String(pkg.packageType)]
    if (!kind) continue
    const { price, currencyCode, pricePerMonth } = pkg.product
    const perMonth = kind === 'annual' ? formatAmount(pricePerMonth ?? price / 12, currencyCode) : null
    options.push({ pkg, kind, price: formatAmount(price, currencyCode), perMonth })
  }
  return options.sort((a, b) => (a.kind === b.kind ? 0 : a.kind === 'annual' ? -1 : 1))
}
