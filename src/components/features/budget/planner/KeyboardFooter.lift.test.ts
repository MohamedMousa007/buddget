import { describe, expect, it } from 'vitest'
import { footerLift } from './KeyboardFooter'

describe('footerLift (iOS round 12: Continue under the accessory bar)', () => {
  it('clears the floating accessory bar on iOS 26 on top of the keyboard', () => {
    expect(footerLift(336, 26, false)).toBe(393)
  })
  it('clears the bar when it shows alone, with no keyboard under it', () => {
    expect(footerLift(0, 26, false)).toBe(57)
  })
  it('adds nothing before iOS 26, off iOS or on iPad', () => {
    expect(footerLift(0, null, false)).toBe(0)
    expect(footerLift(336, 18, false)).toBe(336)
    expect(footerLift(336, null, false)).toBe(336)
    expect(footerLift(336, 26, true)).toBe(336)
  })
})
