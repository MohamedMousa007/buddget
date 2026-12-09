import { describe, it, expect } from 'vitest'
import { revealDelta } from './revealInScroller'

describe('revealDelta', () => {
  const scroller = { top: 100, bottom: 500 }
  it('0 when the field is fully inside with margin', () => {
    expect(revealDelta({ top: 200, bottom: 250 }, scroller, 16)).toBe(0)
  })
  it('scrolls down when the field is below the visible area', () => {
    expect(revealDelta({ top: 480, bottom: 530 }, scroller, 16)).toBe(46)
  })
  it('scrolls up when the field is above the visible area', () => {
    expect(revealDelta({ top: 60, bottom: 110 }, scroller, 16)).toBe(-56)
  })
  it('a field taller than the area aligns its top', () => {
    expect(revealDelta({ top: 300, bottom: 900 }, scroller, 16)).toBe(184)
  })
})
