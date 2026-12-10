// Device round 4: one "See my plan" on the first-plan cheer, and the primary action rides above the keyboard.
import { describe, expect, it, vi } from 'vitest'
import { createElement as h } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

const keyboard = vi.hoisted(() => ({ open: false }))
vi.mock('@/hooks/useKeyboardOpen', () => ({ useKeyboardOpen: () => keyboard.open }))

import { coveredBelow, KeyboardFooter } from './KeyboardFooter'
import { PlanCheer } from './PlanCheer'

describe('first-plan cheer', () => {
  it('has exactly one See my plan button', () => {
    const html = renderToStaticMarkup(h(PlanCheer, { body: 'It covers everything you must pay this month.', onDone: () => undefined }))
    expect(html.match(/See my plan/g)).toHaveLength(1)
    expect(html.match(/<button/g)).toHaveLength(1)
  })
})

describe('KeyboardFooter', () => {
  it('sits above the tab bar by default and flush with the window bottom while the keyboard is up', () => {
    keyboard.open = false
    const down = renderToStaticMarkup(h(KeyboardFooter, null, h('button', null, 'Continue')))
    expect(down).toContain('data-keyboard-footer="down"')
    expect(down).toContain('bottom-[calc(4.5rem+env(safe-area-inset-bottom,0px))]')
    keyboard.open = true
    const up = renderToStaticMarkup(h(KeyboardFooter, null, h('button', null, 'Continue')))
    expect(up).toContain('data-keyboard-footer="up"')
    expect(up).toContain('bottom-[env(safe-area-inset-bottom,0px)]')
    expect(up).not.toContain('4.5rem')
  })
})

// iOS round 9: iOS shrinks only the visual viewport, so the footer lifts by the part the keyboard covers.
describe('coveredBelow', () => {
  it('is the layout height the visual viewport no longer shows, and 0 when the window itself resized', () => {
    expect(coveredBelow(844, 508, 0)).toBe(336)
    expect(coveredBelow(844, 508, 120)).toBe(216)
    expect(coveredBelow(508, 508, 0)).toBe(0)
    expect(coveredBelow(844, 900, 0)).toBe(0)
  })
})
