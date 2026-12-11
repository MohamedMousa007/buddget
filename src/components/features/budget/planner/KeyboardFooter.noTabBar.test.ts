import { createElement as h } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { KeyboardFooter } from './KeyboardFooter'

describe('KeyboardFooter on a page without a tab bar', () => {
  it('sits on the safe area, not on the tab bar', () => {
    expect(renderToStaticMarkup(h(KeyboardFooter, null, 'x'))).toContain('4rem')
    expect(renderToStaticMarkup(h(KeyboardFooter, { tabBar: false, children: 'x' }))).not.toContain('4rem')
  })
})

describe('KeyboardFooter above the tab bar (device round 4, finding 17)', () => {
  it('meets the 4rem bar with no gap for rows to show through, the button kept where it was (4rem + pb-5 = 4.5rem + pb-3)', () => {
    const html = renderToStaticMarkup(h(KeyboardFooter, null, 'x'))
    expect(html).toContain('bottom-[calc(4rem+env(safe-area-inset-bottom,0px))]')
    expect(html).toContain('pb-5')
  })
})
