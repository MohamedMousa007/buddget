import { describe, expect, it } from 'vitest'
import { factsFromFields } from './fields'

describe('bill names typed or edited in Arabic keep their category (device round 4, finding 19)', () => {
  it('Arabic names map like the English ones', () => {
    const q = { id: 'utilities.bills' }
    const r: any = factsFromFields(q, { meta: { currency: 'EGP' } }, { bills: [{ name: 'المحمول', amount: '200' }, { name: 'فاتورة الكهرباء', amount: '500' }, { name: 'النت', amount: '300' }] }, '2026-12-10')
    expect(r.errors ?? []).toEqual([])
    expect(r.facts.map((f: any) => f.data.cat)).toEqual(['utilities.mobile', 'utilities.electricity', 'utilities.internet'])
  })
})
