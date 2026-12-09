import { describe, expect, it } from 'vitest'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { PromptBanner } from './PromptBanner'

describe('PromptBanner inline', () => {
  it('the positive tone is green', () => {
    const out = renderToStaticMarkup(createElement(PromptBanner, { title: 'Good', tone: 'positive' }))
    expect(out).toContain('--color-brand-green-soft')
  })
  it('without a confirm there is no button row', () => {
    const out = renderToStaticMarkup(createElement(PromptBanner, { title: 'Just so you know' }))
    expect(out).not.toContain('<button')
  })
  it('with a confirm the button is unchanged', () => {
    const out = renderToStaticMarkup(createElement(PromptBanner, { title: 'T', confirmLabel: 'Yes', onConfirm: () => {} }))
    expect(out).toContain('Yes')
    expect(out).toContain('<button')
  })
})
