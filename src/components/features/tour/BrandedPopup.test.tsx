import { describe, expect, it, vi } from 'vitest'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

vi.mock('@/components/ai/BuddgyIcon', () => ({ BuddgyIcon: () => null }))
const dismissable = vi.fn()
vi.mock('@/hooks/useDismissable', () => ({ useDismissable: (open: boolean) => dismissable(open) }))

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

describe('BrandedPopup back', () => {
  const props = { title: 'Bank messages', body: 'Body', primary: { label: 'Turn on', onClick: () => {} }, ghost: { label: 'Later', onClick: () => {} } }
  it('takes the ghost on back by default', () => {
    dismissable.mockClear()
    renderToStaticMarkup(createElement(BrandedPopup, props))
    expect(dismissable).toHaveBeenLastCalledWith(true)
  })
  it('leaves back to the tour inside a running stop', () => {
    dismissable.mockClear()
    renderToStaticMarkup(createElement(BrandedPopup, { ...props, dismissable: false }))
    expect(dismissable).toHaveBeenLastCalledWith(false)
  })
  it("without a ghost the back guard is not armed, so Back is not swallowed", () => {
    dismissable.mockClear()
    renderToStaticMarkup(createElement(BrandedPopup, { title: "T", body: "B", primary: { label: "Go", onClick: () => {} } }))
    expect(dismissable).toHaveBeenLastCalledWith(false)
  })
  it("with a ghost Back and Escape take it", () => {
    dismissable.mockClear()
    renderToStaticMarkup(createElement(BrandedPopup, { title: "T", body: "B", primary: { label: "Go", onClick: () => {} }, ghost: { label: "Later", onClick: () => {} } }))
    expect(dismissable).toHaveBeenLastCalledWith(true)
  })
})
