import { readFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

/** QA-130 12A: popLayout measures the leaving card through the child's ref; without it the card stays in the layout and the next one jumps. */
describe('BannerStack popLayout child', () => {
  const src = readFileSync(path.join(__dirname, 'BannerStack.tsx'), 'utf8')

  it('SwipeCard takes the ref and puts it on its motion element', () => {
    expect(src).toContain('mode="popLayout"')
    expect(src).toMatch(/function SwipeCard\(\{\s*ref,/)
    expect(src).toMatch(/<motion\.div\s+ref=\{ref\}/)
  })
})
