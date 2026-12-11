import { describe, expect, it } from 'vitest'
import { windowShrinkGate } from './panelGeometry'

// Android Round 8: Back closes the keyboard but keeps the focus, so the panel must follow the window, not the focus.
describe('windowShrinkGate', () => {
  it('is up while the window is shrunk and down again once it is back', () => {
    const shrunk = windowShrinkGate()
    expect(shrunk(412, 839)).toBe(false)
    expect(shrunk(412, 527)).toBe(true)
    expect(shrunk(412, 839)).toBe(false)
  })
  it('starts over when the width changes', () => {
    const shrunk = windowShrinkGate()
    shrunk(412, 839)
    expect(shrunk(839, 412)).toBe(false)
  })
})
