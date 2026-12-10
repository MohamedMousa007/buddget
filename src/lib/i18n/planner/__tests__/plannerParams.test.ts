// Device round 5: "A fuller one of EGP 20,400 ({b})". Every call of the builder's words that names its key and passes its
// params as an object gives each {param} its text holds, in English and Arabic, so no screen shows a raw {token}.
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { PLANNER_AR, PLANNER_EN, type PlannerCopyKey } from '../plannerCopy'

const ROOTS = ['src/components/features/budget', 'src/lib/planner/review', 'src/lib/planner/flow']

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((n) => {
    const p = join(dir, n)
    if (statSync(p).isDirectory()) return n === '__tests__' ? [] : files(p)
    return /\.tsx?$/.test(n) && !/\.test\.tsx?$/.test(n) ? [p] : []
  })
}

/** The text from `open` (an opening bracket) to its matching close, skipping quoted strings. */
function balanced(src: string, open: number): string | null {
  let depth = 0
  for (let i = open; i < src.length; i++) {
    const c = src[i]
    if (c === "'" || c === '"' || c === '`') { const end = src.indexOf(c, i + 1); if (end < 0) return null; i = end; continue }
    if (c === '{' || c === '(' || c === '[') depth++
    else if (c === '}' || c === ')' || c === ']') { depth--; if (depth === 0) return src.slice(open, i + 1) }
  }
  return null
}

/** The top-level keys of an object literal; null when it spreads another object (its keys cannot be read here). */
function keysOf(obj: string): string[] | null {
  const body = obj.slice(1, -1)
  const out: string[] = []
  let depth = 0
  let start = 0
  const parts: string[] = []
  for (let i = 0; i < body.length; i++) {
    const c = body[i]
    if (c === "'" || c === '"') { i = body.indexOf(c, i + 1); continue }
    if (c === '`') { i = body.indexOf('`', i + 1); continue }
    if ('{(['.includes(c)) depth++
    else if ('})]'.includes(c)) depth--
    else if (c === ',' && depth === 0) { parts.push(body.slice(start, i)); start = i + 1 }
  }
  parts.push(body.slice(start))
  for (const raw of parts.map((x) => x.trim()).filter(Boolean)) {
    if (raw.startsWith('...')) return null
    const m = /^(\w+)\s*(?::|$)/.exec(raw)
    if (m) out.push(m[1])
  }
  return out
}

const params = (s: string | undefined) => [...new Set([...(s ?? '').matchAll(/\{(\w+)\}/g)].map((m) => m[1]))]

interface Missing { at: string; key: string; lang: string; missing: string[] }

function scan(): { calls: number; missing: Missing[] } {
  const missing: Missing[] = []
  let calls = 0
  for (const file of ROOTS.flatMap(files)) {
    const src = readFileSync(file, 'utf8')
    for (const m of src.matchAll(/\b(?:words|w)\.t\(\s*'([\w.]+)'/g)) {
      const key = m[1] as PlannerCopyKey
      if (!(key in PLANNER_EN)) continue
      const call = balanced(src, (m.index ?? 0) + m[0].indexOf('('))
      if (!call) continue
      const rest = call.slice(call.indexOf(`'${key}'`) + key.length + 2).trim()
      let given: string[] | null = []
      if (rest.startsWith(',')) {
        const arg = rest.slice(1).trim()
        given = arg.startsWith('{') ? keysOf(balanced(arg, 0) ?? '{}') : null
      }
      if (given === null) continue
      calls++
      for (const [lang, text] of [['en', PLANNER_EN[key]], ['ar', PLANNER_AR[key]]] as const) {
        const need = params(text).filter((p) => !(given as string[]).includes(p))
        if (need.length) missing.push({ at: `${file}:${src.slice(0, m.index).split('\n').length}`, key, lang, missing: need })
      }
    }
  }
  return { calls, missing }
}

describe('builder copy params', () => {
  it('every keyed call fills every {param} of its text, in English and Arabic', () => {
    const { calls, missing } = scan()
    expect(calls).toBeGreaterThan(200)
    expect(missing).toEqual([])
  })
})
