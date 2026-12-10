import { describe, expect, it } from 'vitest'
import { createElement as h } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { AmountField } from './AmountField'

/** The builder's money fields read "EGP" like the inline money everywhere else, not the "E£" sign. */
describe('AmountField unitAs', () => {
  const html = (unitAs?: 'sign' | 'code') => renderToStaticMarkup(h(AmountField, { value: '', onChange: () => undefined, currency: 'EGP', label: 'Amount', ...(unitAs ? { unitAs } : {}) }))

  it('shows the letters when asked', () => {
    expect(html('code')).toContain('EGP')
    expect(html('code')).not.toContain('E£')
  })

  it('shows the same letters by default: EGP has no separate sign any more', () => {
    expect(html()).toContain('EGP')
    expect(html('sign')).not.toContain('E£')
  })
})
