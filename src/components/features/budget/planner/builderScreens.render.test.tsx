// Device round 4: one "See my plan" on the first-plan cheer, and the primary action rides above the keyboard.
import { describe, expect, it, vi } from 'vitest'
import { createElement as h } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

const keyboard = vi.hoisted(() => ({ open: false }))
vi.mock('@/hooks/useKeyboardOpen', () => ({ useKeyboardOpen: () => keyboard.open }))

import { KeyboardFooter } from './KeyboardFooter'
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
