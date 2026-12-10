// Cloud U9: on the rent question Continue was enabled before a due day was picked, then showed an error. It now waits for
// every field the engine needs, read from the engine's own question (S2, a renter).
import { describe, expect, test } from 'vitest'
import type { Loose } from '../types'
import { S2, memory, planFor } from './support/device'
import { missingRequired } from '../flow/queue'

describe('Continue waits for the fields the engine needs', () => {
  const rent = (planFor(S2, memory()).questions as Loose[]).find((q) => q.id === 'housing.cost')!
  test('the rent question: amount and due day both needed', () => {
    expect(rent.fields.map((f: Loose) => f.key)).toEqual(expect.arrayContaining(['amount', 'day']))
    expect(missingRequired(rent, {})).toBe(true)
    expect(missingRequired(rent, { amount: '5000' })).toBe(true)
    expect(missingRequired(rent, { amount: '5000', day: '  ' })).toBe(true)
    expect(missingRequired(rent, { amount: '5000', day: '1' })).toBe(false)
  })
  test('an optional field, a field off screen and a list are never waited for', () => {
    const q = { fields: [
      { key: 'a', kind: 'amount' },
      { key: 'b', kind: 'amount', optional: true },
      { key: 'c', kind: 'day', when: { key: 'mode', is: ['dated'] } },
      { key: 'rows', kind: 'list', rows: [] },
    ] }
    expect(missingRequired(q, { a: '1' })).toBe(false)
    expect(missingRequired(q, { a: '1', mode: 'dated' })).toBe(true)
  })
})
