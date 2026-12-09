import { describe, expect, it, vi } from 'vitest'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

vi.mock('@/components/ai/BuddgyIcon', () => ({ BuddgyIcon: () => null }))

import { TourBubble } from './TourBubble'

describe('TourBubble mode', () => {
  it('inline sits in the page: no fixed position, no placement, no tour layer, and needs no geometry', () => {
    const out = renderToStaticMarkup(createElement(TourBubble, { title: 'Hi', text: 'Body', mode: 'inline' }))
    expect(out).not.toContain('fixed')
    expect(out).not.toContain('tour-say')
    expect(out).not.toContain('data-tour-layer')
    expect(out).not.toContain('style=')
    expect(out).toContain('Hi')
    expect(out).toContain('rounded-ss-md')
  })
  it('the default is still placed over the page', () => {
    const out = renderToStaticMarkup(createElement(TourBubble, { title: 'Hi', hole: null, sheetTop: null, vh: 800 }))
    expect(out).toContain('tour-say')
    expect(out).toContain('fixed')
    expect(out).toContain('data-tour-layer')
  })
})
