import { describe, expect, it, vi } from 'vitest'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

vi.mock('@/components/ai/BuddgyIcon', () => ({ BuddgyIcon: () => null }))

import { BrandedPopup } from './BrandedPopup'

const render = (size?: 'default' | 'compact' | 'full') =>
  renderToStaticMarkup(createElement(BrandedPopup, { title: 'All set', body: 'Body', size, primary: { label: 'Go', onClick: () => {} } }))

describe('BrandedPopup size', () => {
  it('full is a whole opaque screen under the bar with no card chrome', () => {
    const out = render('full')
    expect(out).toContain('tour-full')
    expect(out).toContain('safe-area-inset-bottom')
    expect(out).not.toContain('tour-popup')
    expect(out).not.toContain('rounded-3xl')
    expect(out).toContain('role="dialog"')
  })
  it('the default stays a card over the dim', () => {
    const out = render()
    expect(out).toContain('tour-popup')
    expect(out).toContain('rounded-3xl')
    expect(out).not.toContain('tour-full')
  })
})
