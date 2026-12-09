// The port reproduces the frozen JavaScript engine: every golden case gives the same figures and the same hash of the
// whole plan (document 26, section 2.2). Regenerate the fixture with simulation/export-golden.mjs, never by hand.
import type { Loose } from '../types'
import { describe, expect, test } from 'vitest'
import { buildPlan } from '../engine/plan'
import { hash, stable } from '../money'
import { SNAPSHOT } from '../__fixtures__/snapshot'
import { loadGolden, summaryOf } from '../__fixtures__/golden'

const golden = loadGolden()

describe('golden plans from the frozen engine', () => {
  test('the fixture holds every case of section 2.2', () => {
    expect(golden.meta.sha).toBe('e10884f2')
    expect(golden.cases.length).toBe(golden.meta.cases)
    expect(golden.cases.filter((c) => c.id.startsWith('persona:')).length).toBe(96)
  })

  for (const c of golden.cases) {
    test(c.id, () => {
      const plan = buildPlan(structuredClone(c.profile), SNAPSHOT, c.opts)
      expect(summaryOf(plan)).toEqual(c.expect)
      expect(hash(stable(plan))).toBe(c.expect.hash)
    })
  }
})
