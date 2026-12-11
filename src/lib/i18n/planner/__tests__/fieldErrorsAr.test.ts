// An error that names a field ("Fill in ...") must name it in Arabic: every label the form builders in fields.ts can pass.
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { createPlannerCopy } from '../plannerCopy'
import { factsFromFields } from '@/lib/planner/engine/fields'

const src = readFileSync(join(process.cwd(), 'src/lib/planner/engine/fields.ts'), 'utf8')
const BUILDER = /\b(?:amount|day|date|rate|count|text|choice|list)\(\s*'[\w.]+',\s*(?:'((?:[^'\\]|\\.)*)'|"((?:[^"\\]|\\.)*)")/g
const labels = [...new Set([...src.matchAll(BUILDER)].map((m) => m[1] ?? m[2]))]
const ar = createPlannerCopy('ar')

describe('Arabic field names in errors', () => {
  it('finds the field labels in the engine', () => {
    expect(labels.length).toBeGreaterThan(40)
    expect(labels).toContain('Day it is due')
  })

  it('names every field in Arabic, never by its English label', () => {
    const english = labels.filter((l) => !/[؀-ۿ]/.test(ar.plain(`Fill in "${l}"`).replace(/^[^"]*"|"$/g, '')))
    expect(english).toEqual([])
  })

  it('translates the exact reported message', () => {
    expect(ar.plain('Fill in "Day it is due"')).toBe('املأ "يوم الاستحقاق"')
  })

  it('translates the message the engine really produces for a blank required field', () => {
    const q = { id: 'debts.payment:d1' }
    const profile = { planCur: 'EGP', country: 'EG', debts: [{ id: 'd1', label: 'Car', value: 1000 }] }
    const out = factsFromFields(q, profile, { payment: 500 }, '2026-01-01') as { errors?: Array<{ message: string }> }
    const msgs = (out.errors ?? []).map((e) => e.message)
    for (const m of msgs) expect(ar.plain(m)).toMatch(/[؀-ۿ]/)
  })
})
