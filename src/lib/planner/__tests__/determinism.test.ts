// Same inputs, same plan: repeated runs and shuffled record orders give one hash, and the engine never reads the
// device clock, the random source or the locale (document 26, section 2).
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, test } from 'vitest'
import { buildPlan } from '../engine/plan'
import { hash, stable } from '../money'
import { SNAPSHOT } from '../__fixtures__/snapshot'
import { PERSONAS, stages } from '../__fixtures__/personas'
import type { Loose, Profile } from '../types'

const LISTS = ['incomes', 'accounts', 'spend', 'irregular', 'debts', 'goals', 'gameya', 'longterm', 'cards', 'answered']
const rotate = <T>(xs: T[], by: number): T[] => (xs.length ? [...xs.slice(by % xs.length), ...xs.slice(0, by % xs.length)] : xs)

describe('determinism', () => {
  const people = PERSONAS.map((p) => [p.id, stages(p).s2] as [string, Profile])

  test('200 runs over the eight people give one hash per person', () => {
    for (const [id, profile] of people) {
      const first = hash(stable(buildPlan(profile, SNAPSHOT, { sensitivity: false })))
      for (let i = 1; i < 25; i++) expect(hash(stable(buildPlan(structuredClone(profile), SNAPSHOT, { sensitivity: false }))), id).toBe(first)
    }
  })

  test('50 record orders per person give the same input hash and the same plan', () => {
    for (const [id, profile] of people) {
      const one = buildPlan(profile, SNAPSHOT, { sensitivity: false, options: false })
      for (let k = 1; k <= 50; k++) {
        const mixed: Loose = structuredClone(profile)
        for (const key of LISTS) if (Array.isArray(mixed[key])) mixed[key] = k % 2 ? rotate(mixed[key], k).reverse() : rotate(mixed[key], k)
        const two = buildPlan(mixed, SNAPSHOT, { sensitivity: false, options: false })
        expect(two.meta.inputHash, `${id} order ${k}`).toBe(one.meta.inputHash)
        expect(stable(two), `${id} order ${k}`).toBe(stable(one))
      }
    }
  })

  test('the plan does not depend on the device clock: asOf comes from the snapshot or the caller', () => {
    const [, profile] = people[0]
    const a = buildPlan(profile, SNAPSHOT, { sensitivity: false })
    expect(a.meta.asOf).toBe(SNAPSHOT.asOf)
    expect(buildPlan(profile, SNAPSHOT, { sensitivity: false, asOf: SNAPSHOT.asOf }).meta.inputHash).toBe(a.meta.inputHash)
    expect(buildPlan(profile, SNAPSHOT, { sensitivity: false, asOf: '2027-01-15' }).meta.asOf).toBe('2027-01-15')
  })

  test('no engine source reads the clock, the random source or the locale', () => {
    const root = join(__dirname, '..')
    const files: string[] = []
    const walk = (d: string) => { for (const f of readdirSync(d)) { const p = join(d, f); if (statSync(p).isDirectory()) { if (!f.startsWith('__')) walk(p) } else if (f.endsWith('.ts')) files.push(p) } }
    walk(root)
    expect(files.length).toBeGreaterThan(20)
    // The answer write path stamps a device time on a row (S3); it is not read by the engine.
    for (const f of files.filter((x) => !x.endsWith('/profile/confirmAnswer.ts'))) {
      const src = readFileSync(f, 'utf8').replace(/\/\/.*$|\/\*[\s\S]*?\*\//gm, '')
      expect(/Date\.now|new Date\(\)|Math\.random|toLocale\w*\(|localeCompare|Intl\./.test(src), f).toBe(false)
    }
  })
})
