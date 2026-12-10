import { describe, expect, it } from 'vitest'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { CurrencyList } from './CurrencyList'

const render = (note?: (c: string) => string | undefined) =>
  renderToStaticMarkup(createElement(CurrencyList, { value: 'USD', onSelect: () => {}, base: 'USD', codes: ['USD', 'EGP', 'XAU'], note }))

describe('CurrencyList note', () => {
  it('shows the note under a currency and in its tile label', () => {
    const out = render((c) => (c === 'USD' ?'no rate held' : undefined))
    expect(out).toContain('no rate held')
    expect(out).toMatch(/aria-label="[^"]*no rate held"/)
  })
  it('default shows none', () => {
    expect(render()).not.toContain('no rate held')
  })
})
