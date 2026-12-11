import { describe, expect, it } from 'vitest'
import { bubblePlacement, holeBox, offscreen, sheetMaxHeight } from './geometry'

const tab = { left: 10, top: 780, width: 60, height: 64, radius: 0 }

describe('holeBox', () => {
  it('pads the target and rounds it by its radius plus the pad', () => {
    expect(holeBox({ left: 100, top: 100, width: 54, height: 54, radius: 18 }, 12, 393, 852)).toEqual({ left: 88, top: 88, width: 78, height: 78, radius: 30 })
  })
  it('keeps the ring inside the viewport and stays centred on the target', () => {
    const h = holeBox(tab, 6, 393, 852)
    expect(h.left).toBe(4)
    expect(h.left + h.width / 2).toBe(40)
    expect(h.top + h.height).toBeLessThanOrEqual(852 - 4)
  })
  it('never rounds past a pill', () => {
    const h = holeBox({ left: 100, top: 100, width: 200, height: 20, radius: 40 }, 6, 393, 852)
    expect(h.radius).toBe(16)
  })
})

describe('the ring', () => {
  it('sits exactly 6px off the target (12px on +) with the 2px line outside the hole', () => {
    const h = holeBox({ left: 100, top: 300, width: 54, height: 54, radius: 18 }, 6, 393, 852)
    expect(100 - h.left).toBe(6)
    expect(300 - h.top).toBe(6)
    expect(100 - holeBox({ left: 100, top: 300, width: 54, height: 54, radius: 18 }, 12, 393, 852).left).toBe(12)
  })
})

describe('bubblePlacement', () => {
  const hole = holeBox(tab, 6, 393, 852)
  it('sits above a target in the lower half and below one in the upper half', () => {
    expect(bubblePlacement({ mode: 'auto', hole, sheetTop: null, vh: 852, bubbleHeight: 120 })).toEqual({ side: 'above', bottom: 852 - hole.top + 16 })
    const high = holeBox({ ...tab, top: 80 }, 6, 393, 852)
    expect(bubblePlacement({ mode: 'auto', hole: high, sheetTop: null, vh: 852, bubbleHeight: 120 })).toEqual({ side: 'below', top: high.top + high.height + 16 })
  })
  it('goes just above an open sheet', () => {
    expect(bubblePlacement({ mode: 'auto', hole, sheetTop: 400, vh: 852, bubbleHeight: 120 })).toEqual({ side: 'above', bottom: 462 })
  })
  it('fixed rests above the tab bar unless that covers the target; mid centres', () => {
    expect(bubblePlacement({ mode: 'fixed', hole: null, sheetTop: null, vh: 852, bubbleHeight: 120 })).toMatchObject({ rest: true })
    const mid = holeBox({ ...tab, top: 700 }, 6, 393, 852)
    expect(bubblePlacement({ mode: 'fixed', hole: mid, sheetTop: null, vh: 852, bubbleHeight: 120 }).rest).toBeUndefined()
    expect(bubblePlacement({ mode: 'mid', hole, sheetTop: null, vh: 852, bubbleHeight: 120 })).toEqual({ side: 'mid' })
  })
  it('above keeps the bubble over a target in the upper half, so the cards under it stay clear', () => {
    const cards = holeBox({ left: 16, top: 260, width: 361, height: 300, radius: 16 }, 6, 393, 852)
    expect(bubblePlacement({ mode: 'above', hole: cards, sheetTop: null, vh: 852, bubbleHeight: 120 })).toEqual({ side: 'above', bottom: 852 - cards.top + 16 })
    expect(bubblePlacement({ mode: 'above', hole: null, sheetTop: null, vh: 852, bubbleHeight: 120 })).toEqual({ side: 'mid' })
  })
})

describe('under the tour bar', () => {
  it('slides an above bubble down when a tall sheet would push it under the bar', () => {
    expect(bubblePlacement({ mode: 'auto', hole: null, sheetTop: 120, vh: 568, bubbleHeight: 200, minTop: 60 })).toEqual({ side: 'above', bottom: 308 })
    expect(bubblePlacement({ mode: 'auto', hole: null, sheetTop: 400, vh: 852, bubbleHeight: 120, minTop: 60 })).toEqual({ side: 'above', bottom: 462 })
  })
  it('moves a below bubble down to the bar and leaves the resting bubble alone', () => {
    const high = holeBox({ ...tab, top: 0, height: 10 }, 6, 393, 852)
    expect(bubblePlacement({ mode: 'auto', hole: high, sheetTop: null, vh: 852, bubbleHeight: 120, minTop: 80 })).toEqual({ side: 'below', top: 80 })
    expect(bubblePlacement({ mode: 'fixed', hole: null, sheetTop: null, vh: 568, bubbleHeight: 600, minTop: 60 })).toMatchObject({ rest: true })
  })
})

describe('a target off the screen', () => {
  it('gets a hole of no height, never a negative one', () => {
    expect(holeBox({ left: 16, top: 900, width: 100, height: 40, radius: 12 }, 6, 393, 852).height).toBe(0)
    expect(holeBox({ left: 16, top: -200, width: 100, height: 40, radius: 12 }, 6, 393, 852).height).toBe(0)
  })
  it('needs a scroll when it sits under the bar or the tab bar', () => {
    expect(offscreen({ top: 300, bottom: 360 }, 852, 100)).toBe(false)
    expect(offscreen({ top: 790, bottom: 850 }, 852, 100)).toBe(true)
    expect(offscreen({ top: 40, bottom: 90 }, 852, 100)).toBe(true)
  })
})

describe('sheetMaxHeight', () => {
  it('caps a tall sheet so the bubble fits between the bar and its top edge', () => {
    expect(sheetMaxHeight({ vh: 844, barBottom: 56, bubbleHeight: 120, sheetTop: 90 })).toBe(844 - (56 + 8 + 120 + 10))
  })
  it('leaves a sheet that already clears the bubble alone', () => {
    expect(sheetMaxHeight({ vh: 844, barBottom: 56, bubbleHeight: 120, sheetTop: 300 })).toBeNull()
    expect(sheetMaxHeight({ vh: 844, barBottom: 56, bubbleHeight: 120, sheetTop: null })).toBeNull()
  })
  it('keeps the cap while the sheet sits at it, so it cannot grow back under the bubble', () => {
    const need = 56 + 8 + 49 + 10
    const cap = 844 - need
    expect(sheetMaxHeight({ vh: 844, barBottom: 56, bubbleHeight: 49, sheetTop: need })).toBeNull()
    expect(sheetMaxHeight({ vh: 844, barBottom: 56, bubbleHeight: 49, sheetTop: need, applied: cap })).toBe(cap)
    expect(sheetMaxHeight({ vh: 844, barBottom: 56, bubbleHeight: 49, sheetTop: 400, applied: cap })).toBeNull()
  })
  it('waits for the bubble and bar to be measured, and never squeezes the sheet below a usable height', () => {
    expect(sheetMaxHeight({ vh: 844, barBottom: 0, bubbleHeight: 120, sheetTop: 90 })).toBeNull()
    expect(sheetMaxHeight({ vh: 568, barBottom: 56, bubbleHeight: 300, sheetTop: 90 })).toBe(320)
  })
})

describe('below: under a tall target, clear of the page header (device round 4, finding 21)', () => {
  const hole = { top: 340, left: 8, width: 380, height: 340, radius: 16 }
  it('sits under the target when it fits in the window', () => {
    expect(bubblePlacement({ mode: 'below', hole, sheetTop: null, vh: 900, bubbleHeight: 120 })).toEqual({ side: 'below', top: 696 })
  })
  it('rests on the window bottom when it would leave the window, never back above', () => {
    expect(bubblePlacement({ mode: 'below', hole, sheetTop: null, vh: 900, bubbleHeight: 220 })).toEqual({ side: 'below', bottom: 16, rest: true })
  })
})

describe('below: the Budget stop never covers the builder header, in either language (device final check)', () => {
  // Hole = the intent cards; EN's bubble is taller than AR's. Header = everything above hole.top.
  const cases = [
    { name: 'Android 384x783 EN', vh: 783, hole: { top: 324, left: 8, width: 368, height: 318, radius: 22 }, bubbleHeight: 149, minTop: 94 },
    { name: 'Android 384x783 AR', vh: 783, hole: { top: 324, left: 8, width: 368, height: 300, radius: 22 }, bubbleHeight: 128, minTop: 94 },
    { name: 'iPhone 393x852 EN', vh: 852, hole: { top: 360, left: 8, width: 377, height: 330, radius: 22 }, bubbleHeight: 149, minTop: 110 },
    { name: 'iPhone 393x852 AR', vh: 852, hole: { top: 360, left: 8, width: 377, height: 300, radius: 22 }, bubbleHeight: 128, minTop: 110 },
    { name: 'iPhone SE 375x667 EN, scrolled', vh: 667, hole: { top: 140, left: 8, width: 359, height: 380, radius: 22 }, bubbleHeight: 160, minTop: 94 },
  ]
  it.each(cases)('$name: under the intents or on the bottom edge, its top below the header', ({ vh, hole, bubbleHeight, minTop }) => {
    const p = bubblePlacement({ mode: 'below', hole, sheetTop: null, vh, bubbleHeight, minTop })
    expect(p.side).toBe('below')
    const top = p.top ?? vh - (p.bottom ?? 0) - bubbleHeight
    expect(top).toBeGreaterThanOrEqual(hole.top)
    expect(top + bubbleHeight).toBeLessThanOrEqual(vh)
  })
})
