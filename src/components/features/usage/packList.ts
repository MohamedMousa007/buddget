import type { SparksPackOption } from '@/components/features/membership/SparksPacks'
import type { SparkProduct } from '@/lib/loyalty/rewardsTypes'

export interface PackLists {
  /** The packs always shown. */
  main: SparksPackOption[]
  /** Country-only packs, behind "More packs". */
  extra: SparksPackOption[]
  /** The middle of the main packs: it carries the gold tag and is selected first. */
  popularId: string | undefined
}

/**
 * The packs a person sees: exactly the packs the store sells here, at its own prices (a country-only pack the store does not offer is
 * simply absent). Before the store answers there are none: no price is ever shown that the store did not give.
 */
export function packLists(products: readonly SparkProduct[], storePrices: ReadonlyMap<string, string> | null, countryTag: string): PackLists {
  const main: SparksPackOption[] = []
  const extra: SparksPackOption[] = []
  for (const p of [...products].sort((a, b) => a.sparks - b.sparks)) {
    const price = storePrices?.get(p.id)
    if (!price) continue
    if (p.countries?.length) extra.push({ id: p.id, sparks: p.sparks, price, tag: countryTag })
    else main.push({ id: p.id, sparks: p.sparks, price })
  }
  return { main, extra, popularId: main[Math.floor((main.length - 1) / 2)]?.id }
}
