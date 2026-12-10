import { createElement as h } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { KeyboardFooter } from './KeyboardFooter'

describe('KeyboardFooter on a page without a tab bar', () => {
  it('sits on the safe area, not 4.5rem up', () => {
    expect(renderToStaticMarkup(h(KeyboardFooter, null, 'x'))).toContain('4.5rem')
    expect(renderToStaticMarkup(h(KeyboardFooter, { tabBar: false, children: 'x' }))).not.toContain('4.5rem')
  })
})
