import { readFileSync, readdirSync } from 'node:fs'
import { dirname, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

/**
 * 7eee10af: `useEffect(() => window.scrollTo(0, 0), [key])` hands React whatever the call returns as the effect's
 * cleanup. Where the browser call returns a value (a WebView or polyfill), React calls it as a function on the next
 * run and the screen crashes (onboarding About -> Continue). An effect that only calls a browser or element API takes
 * a block body, so it returns nothing.
 */
const SRC = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const files: string[] = []
const walk = (dir: string) => {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = resolve(dir, e.name)
    if (e.isDirectory()) walk(p)
    else if (/\.tsx?$/.test(e.name) && !/\.test\.tsx?$/.test(e.name)) files.push(p)
  }
}
walk(SRC)

/** An effect whose concise body is a call on the window, the document, the navigator or an element ref. */
const RETURNS_A_BROWSER_CALL = /use(?:Layout|Insertion)?Effect\(\s*\(\)\s*=>\s*(?:window|document|globalThis|navigator|\w+\.current\??)\.[\w.?]+\(/g

describe('effects never return a browser call’s value as their cleanup', () => {
  it('no effect in src has a concise body that calls a window, document or element API', () => {
    const found = files.flatMap((f) =>
      [...readFileSync(f, 'utf8').matchAll(RETURNS_A_BROWSER_CALL)].map((m) => `${relative(SRC, f)}: ${m[0]}`),
    )
    expect(found).toEqual([])
  })

  it('the pattern catches the shape that crashed, and passes the fixed one', () => {
    expect('useEffect(() => window.scrollTo(0, 0), [key])').toMatch(RETURNS_A_BROWSER_CALL)
    expect('useLayoutEffect(() => inputRef.current?.focus(), [])').toMatch(RETURNS_A_BROWSER_CALL)
    expect('useEffect(() => { window.scrollTo(0, 0) }, [key])').not.toMatch(RETURNS_A_BROWSER_CALL)
    // A subscription that returns its own unsubscribe is the intended concise form.
    expect('useEffect(() => bindPopState(), [])').not.toMatch(RETURNS_A_BROWSER_CALL)
  })

  it('onboarding and the tour start scroll to the top with a block body (About -> Continue)', () => {
    const read = (p: string) => readFileSync(resolve(SRC, p), 'utf8')
    expect(read('components/features/onboarding/OnboardingJourney.tsx')).toContain('useEffect(() => { window.scrollTo(0, 0) }, [key])')
    expect(read('components/features/tour/start/TourStart.tsx')).toContain('useEffect(() => { window.scrollTo(0, 0) }, [screen])')
  })
})
