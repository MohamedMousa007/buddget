import { describe, expect, it } from 'vitest'
import { needsViewportReset } from './iosViewportReset'

const base = { editableFocused: false, innerHeight: 800, visualHeight: 800, scrollHeight: 800, scrollY: 0, offsetTop: 0 }

describe('needsViewportReset', () => {
  it('leaves a settled page alone', () => {
    expect(needsViewportReset(base)).toBe(false)
  })
  it('resets a stuck visual-viewport offset even on a long page', () => {
    expect(needsViewportReset({ ...base, scrollHeight: 3000, offsetTop: 47 })).toBe(true)
  })
  it('resets a scroll past the maximum', () => {
    expect(needsViewportReset({ ...base, scrollY: 60 })).toBe(true)
  })
  it('keeps the offset while an input is focused', () => {
    expect(needsViewportReset({ ...base, editableFocused: true })).toBe(false)
  })
  it('keeps the offset while the keyboard is still up', () => {
    expect(needsViewportReset({ ...base, visualHeight: 450 })).toBe(false)
  })
  it('never jumps a page that scrolls legitimately', () => {
    expect(needsViewportReset({ ...base, scrollHeight: 1600, scrollY: 500 })).toBe(false)
  })
})

describe('waitForKeyboardClose', () => {
  it('resolves on a resize event', async () => {
    const { waitForKeyboardClose } = await import('./iosViewportReset')
    let fn: () => void = () => {}
    const vv = { addEventListener: (_: 'resize', f: () => void) => { fn = f }, removeEventListener: () => {} }
    const p = waitForKeyboardClose(vv, 10000)
    fn()
    await expect(p).resolves.toBeUndefined()
  })
  it('resolves after the cap with no event', async () => {
    const { waitForKeyboardClose } = await import('./iosViewportReset')
    const vv = { addEventListener: () => {}, removeEventListener: () => {} }
    await expect(waitForKeyboardClose(vv, 20)).resolves.toBeUndefined()
  })
})
