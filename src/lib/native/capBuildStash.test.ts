import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs'
import { dirname, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

/**
 * `npm run cap:build` moves the server-only files in STASH_TARGETS out of the tree, then runs `next build`, which
 * type-checks every file left in `src`. A file that stays behind and imports a stashed one fails the native build with
 * "Cannot find module" (30ab1d48: trustedDevice.test.ts imported the stashed admin test harness). Only a native build
 * ran into it; this finds it on every test run.
 */
const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../../..')
const script = readFileSync(resolve(ROOT, 'scripts/capacitor-build.mjs'), 'utf8')
const start = script.indexOf('const STASH_TARGETS')
const targets = [...script.slice(start, script.indexOf('\n]', start)).matchAll(/from: '([^']+)'/g)].map((m) => resolve(ROOT, m[1]))
const stashed = (path: string) => targets.some((t) => path === t || path.startsWith(`${t}/`))

const sources: string[] = []
const walk = (dir: string) => {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = resolve(dir, e.name)
    if (e.isDirectory()) walk(p)
    else if (/\.(ts|tsx|mts)$/.test(e.name)) sources.push(p)
  }
}
walk(resolve(ROOT, 'src'))

const resolveImport = (from: string, spec: string): string | null => {
  const base = spec.startsWith('@/') ? resolve(ROOT, 'src', spec.slice(2)) : spec.startsWith('.') ? resolve(dirname(from), spec) : null
  if (!base) return null
  for (const ext of ['', '.ts', '.tsx', '.mts', '/index.ts', '/index.tsx']) {
    const p = base + ext
    if (existsSync(p) && statSync(p).isFile()) return p
  }
  return base
}

/** Every import of a stashed path from a file the build keeps (`vi.mock('…')` strings are not type-checked and are left out). */
function importsOfStashed(): string[] {
  const found: string[] = []
  for (const file of sources) {
    if (stashed(file)) continue
    for (const m of readFileSync(file, 'utf8').matchAll(/(?:\bfrom\s+|\bimport\s*\(\s*|\bimport\s+)['"]([^'"]+)['"]/g)) {
      const target = resolveImport(file, m[1])
      if (target && stashed(target)) found.push(`${relative(ROOT, file)} imports ${m[1]}`)
    }
  }
  return [...new Set(found)]
}

// BUD-127 (7e8ffc26) added a test that imports the stashed `src/proxy.ts`; it is not in STASH_TARGETS. Tracked by the
// `it.fails` below; remove the entry here (and the `.fails`) once it is stashed or no longer imports the proxy.
const KNOWN_OPEN = new Set(['src/proxyHealth.test.ts imports @/proxy'])

describe('the native build stash (scripts/capacitor-build.mjs)', () => {
  it('reads the stash list and walks the source tree', () => {
    expect(targets.length).toBeGreaterThan(10)
    expect(targets.some((t) => t.endsWith('src/app/api'))).toBe(true)
    expect(sources.length).toBeGreaterThan(100)
  })

  it('no file left in the tree imports a stashed one (the trustedDevice test is stashed with the harness it imports)', () => {
    expect(stashed(resolve(ROOT, 'src/lib/server/admin/trustedDevice.test.ts'))).toBe(true)
    expect(importsOfStashed().filter((x) => !KNOWN_OPEN.has(x))).toEqual([])
  })

  // Open bug: `src/proxyHealth.test.ts` stays in the tree during cap:build and imports `@/proxy`, which is stashed, so the
  // build's type-check reports "Cannot find module '@/proxy'". Flip to `it` once fixed.
  it.fails('no known exception is left open', () => {
    expect(importsOfStashed()).toEqual([])
  })
})
