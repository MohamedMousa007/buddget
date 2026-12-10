import { describe, expect, it } from 'vitest'
import { packBonusSparks, packTotalSparks } from '@/components/features/membership/SparksPacks'
import { packLists } from './packList'

const PRODUCTS = [
  { id: 'sparks_2000', sparks: 2000, countries: null },
  { id: 'sparks_60', sparks: 60, countries: ['EG'] },
  { id: 'sparks_320', sparks: 320, countries: null },
  { id: 'sparks_125', sparks: 125, countries: ['EG'] },
  { id: 'sparks_650', sparks: 650, countries: null },
]
const ids = (l: { id: string }[]) => l.map((p) => p.id)

const STORE = new Map([['sparks_320', '£E 49.99'], ['sparks_650', '£E 99.99'], ['sparks_2000', '£E 299.99'], ['sparks_60', '£E 9.99'], ['sparks_125', '£E 19.99']])

describe('the Sparks packs a person sees', () => {
  it('the store answered: its prices as given, three main packs, the two country-only ones behind More packs with the tag', () => {
    const l = packLists(PRODUCTS, STORE, 'Egypt')
    expect(ids(l.main)).toEqual(['sparks_320', 'sparks_650', 'sparks_2000'])
    expect(l.extra).toEqual([{ id: 'sparks_60', sparks: 60, price: '£E 9.99', tag: 'Egypt' }, { id: 'sparks_125', sparks: 125, price: '£E 19.99', tag: 'Egypt' }])
    expect(l.popularId).toBe('sparks_650')
    expect(l.main[1]!.price).toBe('£E 99.99')
  })
  it('exactly what the store sells here: a pack it does not offer is absent', () => {
    const l = packLists(PRODUCTS, new Map([['sparks_320', '$0.99'], ['sparks_650', '$1.99']]), 'Egypt')
    expect(ids(l.main)).toEqual(['sparks_320', 'sparks_650'])
    expect(l.extra).toEqual([])
  })
  it('a store that has not answered, or answered with nothing, gives no packs and no prices', () => {
    expect(packLists(PRODUCTS, null, 'Egypt')).toEqual({ main: [], extra: [], popularId: undefined })
    expect(packLists(PRODUCTS, new Map(), 'Egypt').main).toEqual([])
  })
  it('the bonus is the server’s percent, rounded down', () => {
    expect(packBonusSparks(650, 15)).toBe(97)
    expect(packTotalSparks({ sparks: 650 }, 15)).toBe(747)
    expect(packTotalSparks({ sparks: 125 }, 20)).toBe(150)
    expect(packTotalSparks({ sparks: 650 }, 0)).toBe(650)
  })
})
