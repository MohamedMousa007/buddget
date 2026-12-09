// S7: the catalogue is complete in both languages, never says "loans", and a held legal text is English plus a note.
import { describe, expect, it } from 'vitest'
import { HELD_NOTE, PLANNER_AR, PLANNER_EN, PLANNER_HELD, createPlannerCopy, type PlannerCopyKey } from '../plannerCopy'

const keys = Object.keys(PLANNER_EN) as PlannerCopyKey[]

describe('planner copy', () => {
  it('has an Arabic text for every key that is not held, and no Arabic for a key that is not in English', () => {
    const missing = keys.filter((k) => !PLANNER_HELD.has(k) && !PLANNER_AR[k])
    expect(missing).toEqual([])
    expect(Object.keys(PLANNER_AR).filter((k) => !(k in PLANNER_EN))).toEqual([])
  })
  it('keeps the same {params} in both languages', () => {
    const params = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort()
    const off = keys.filter((k) => PLANNER_AR[k] && params(PLANNER_AR[k] as string).join() !== params(PLANNER_EN[k]).join())
    expect(off).toEqual([])
  })
  it('never uses the word loans', () => {
    const all = [...Object.values(PLANNER_EN), ...Object.values(PLANNER_AR)] as string[]
    expect(all.filter((v) => /\bloans?\b|قرض|قروض/i.test(v))).toEqual([])
  })
  it('shows a held text in English with the note, and fills params', () => {
    const ar = createPlannerCopy('ar')
    const held = [...PLANNER_HELD][0] as PlannerCopyKey
    expect(ar.t(held, { a: 'EGP', b: '1', c: '2', d: 'x', e: '' })).toContain(HELD_NOTE)
    expect(createPlannerCopy('en').t('known.n', { n: 40 })).toBe('40% known')
    expect(ar.t('known.n', { n: 40 })).not.toBe('40% known')
  })
  it('reads an engine sentence by its template in either language', () => {
    const en = createPlannerCopy('en')
    expect(en.eng({ key: 'k', template: 'Hello {pname}', params: { pname: 'Sam' } })).toBe('Hello Sam')
    expect(en.eng(null, 'plain')).toBe('plain')
  })
})
