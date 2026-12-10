import { describe, expect, it } from 'vitest'
import type { Loose } from '../types'
import { factsFromFields } from './fields'

describe('bill names typed or edited in Arabic keep their category (device round 4, finding 19)', () => {
  it('Arabic names map like the English ones', () => {
    const q = { id: 'utilities.bills' }
    const r: Loose = factsFromFields(q, { meta: { currency: 'EGP' } }, { bills: [{ name: 'المحمول', amount: '200' }, { name: 'فاتورة الكهرباء', amount: '500' }, { name: 'النت', amount: '300' }] }, '2026-12-10')
    expect(r.errors ?? []).toEqual([])
    expect(r.facts.map((f: Loose) => f.data.cat)).toEqual(['utilities.mobile', 'utilities.electricity', 'utilities.internet'])
  })
})
