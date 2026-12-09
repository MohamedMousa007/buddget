import { describe, expect, it } from 'vitest'
import { needsViewportReset } from './iosViewportReset'

const base = { editableFocused: false, innerHeight: 800, visualHeight: 800, scrollHeight: 800 }

describe('needsViewportReset', () => {
  it('resets when keyboard is gone, nothing focused and page is not scrollable', () => {
    expect(needsViewportReset(base)).toBe(true)
  })
  it('keeps the offset while an input is focused', () => {
    expect(needsViewportReset({ ...base, editableFocused: true })).toBe(false)
  })
  it('keeps the offset while the keyboard is still up', () => {
    expect(needsViewportReset({ ...base, visualHeight: 450 })).toBe(false)
  })
  it('never jumps a page that scrolls legitimately', () => {
    expect(needsViewportReset({ ...base, scrollHeight: 1600 })).toBe(false)
  })
})
