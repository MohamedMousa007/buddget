import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { iosAccessoryAllowance, IOS_ACCESSORY_BAR_PX, isSheetKeyboardUp, sheetKeyboardLift, isViewportShrunk, visualKeyboardInset } from './sheetKeyboard'

const css = readFileSync(join(process.cwd(), 'src/app/globals.css'), 'utf8')
const rulesFor = (selector: RegExp) => [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].filter((m) => selector.test(m[1])).map((m) => m[2])

describe('visualKeyboardInset (iOS overlay keyboard)', () => {
  it('is the part of the layout viewport hidden below the visual viewport', () => {
    expect(visualKeyboardInset(852, 516, 0)).toBe(336)
    expect(visualKeyboardInset(852, 516, 100)).toBe(236)
  })
  it('is 0 with no keyboard, and never negative while iOS still has the page panned', () => {
    expect(visualKeyboardInset(852, 852, 0)).toBe(0)
    expect(visualKeyboardInset(852, 852, 40)).toBe(0)
  })
  it('Android: the sub-pixel gap between a rounded innerHeight and a fractional visualViewport is no keyboard', () => {
    expect(visualKeyboardInset(783, 782.9333, 0)).toBe(0)
    expect(visualKeyboardInset(783, 782.01, 0)).toBe(0)
    const bottomInset = sheetKeyboardLift(visualKeyboardInset(783, 782.9333, 0), false, null, false)
    expect(isSheetKeyboardUp({ desktop: false, bottomInset, textEntryFocused: false, touchPrimary: true, viewportShrunk: false })).toBe(false)
  })
})

describe('isViewportShrunk (Android resized WebView)', () => {
  it('needs more than 120px of shrink, so a toolbar change is not a keyboard', () => {
    expect(isViewportShrunk(800, 500)).toBe(true)
    expect(isViewportShrunk(800, 700)).toBe(false)
    expect(isViewportShrunk(800, 800)).toBe(false)
  })
})

describe('isSheetKeyboardUp', () => {
  const base = { desktop: false, bottomInset: 0, textEntryFocused: false, touchPrimary: true, viewportShrunk: false }
  it('iOS: an inset alone puts the sheet in its keyboard state', () => {
    expect(isSheetKeyboardUp({ ...base, bottomInset: 300 })).toBe(true)
  })
  it('Android: focus plus a shrunk window; focus left behind after back closed the keyboard is not', () => {
    expect(isSheetKeyboardUp({ ...base, textEntryFocused: true, viewportShrunk: true })).toBe(true)
    expect(isSheetKeyboardUp({ ...base, textEntryFocused: true })).toBe(false)
  })
  it('never on desktop or with a mouse', () => {
    expect(isSheetKeyboardUp({ ...base, desktop: true, bottomInset: 300 })).toBe(false)
    expect(isSheetKeyboardUp({ ...base, touchPrimary: false, textEntryFocused: true, viewportShrunk: true })).toBe(false)
  })
})

describe('sheet CTA CSS contract (globals.css)', () => {
  it('the keyboard state never hides the pinned CTA', () => {
    const rules = rulesFor(/data-keyboard-open[^,]*\.sheet-cta/)
    expect(rules.length).toBeGreaterThan(0)
    for (const body of rules) expect(body).not.toMatch(/display\s*:\s*none|visibility\s*:\s*hidden|opacity\s*:\s*0/)
  })
  it('inside the scroller ModalShell owns, the CTA sticks to the bottom on an opaque card background', () => {
    const [body] = rulesFor(/\[data-sheet-scroll\]\s+\.sheet-cta/)
    expect(body).toMatch(/position\s*:\s*sticky/)
    expect(body).toMatch(/bottom\s*:\s*0/)
    expect(body).toMatch(/background-color\s*:\s*var\(--color-brand-card\)/)
  })
  it('ModalShell marks only its own scroller (not scrollChild sheets)', () => {
    const src = readFileSync(join(process.cwd(), 'src/components/modals/ModalShell.tsx'), 'utf8')
    expect(src).toContain("data-sheet-scroll={scrollChild ? undefined : ''}")
  })
})

describe('iosAccessoryAllowance', () => {
  it('adds the floating accessory bar on iPhone iOS 26+ with the keyboard up', () => {
    expect(iosAccessoryAllowance(336, 26, false)).toBe(IOS_ACCESSORY_BAR_PX)
    expect(iosAccessoryAllowance(336, 27, false)).toBe(IOS_ACCESSORY_BAR_PX)
  })
  it('adds nothing before iOS 26, on iPad, with no keyboard, or with an unknown version', () => {
    expect(iosAccessoryAllowance(336, 25, false)).toBe(0)
    expect(iosAccessoryAllowance(336, 26, true)).toBe(0)
    expect(iosAccessoryAllowance(0, 26, false)).toBe(0)
    expect(iosAccessoryAllowance(336, null, false)).toBe(0)
    expect(iosAccessoryAllowance(336, undefined, false)).toBe(0)
  })
})

describe('sheetKeyboardLift (iOS round 13: the accessory bar alone covered Save, "Save account and card" and Done)', () => {
  it('lifts a sheet by the accessory bar when a field is focused and only the bar shows (hardware keyboard)', () => {
    expect(sheetKeyboardLift(0, true, 26, false)).toBe(IOS_ACCESSORY_BAR_PX)
  })
  it('lifts by the keyboard plus the bar with the software keyboard up', () => {
    expect(sheetKeyboardLift(336, true, 26, false)).toBe(336 + IOS_ACCESSORY_BAR_PX)
    expect(sheetKeyboardLift(336, false, 26, false)).toBe(336 + IOS_ACCESSORY_BAR_PX)
  })
  it('adds nothing with no field focused and no keyboard, before iOS 26, on iPad or off iOS', () => {
    expect(sheetKeyboardLift(0, false, 26, false)).toBe(0)
    expect(sheetKeyboardLift(0, true, 25, false)).toBe(0)
    expect(sheetKeyboardLift(0, true, 26, true)).toBe(0)
    expect(sheetKeyboardLift(0, true, null, false)).toBe(0)
    expect(sheetKeyboardLift(300, true, null, false)).toBe(300)
  })
})
