import { describe, expect, it } from 'vitest'
import { createElement as h } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { AmountHero } from './AmountHero'

/** BUD-115: an empty hero's input was only as wide as the "0" (about 24px), so the balance field read as a fixed number. */
describe('AmountHero takes the tap around its digits', () => {
  const input = (sign?: string) =>
    renderToStaticMarkup(h(AmountHero, { value: '', onChange: () => undefined, currency: 'EGP', sign })).match(/<input[^>]*>/)![0]

  it('the input reaches 12px past each side and 2px above and below the digits (at least 44x44), text unmoved', () => {
    for (const sign of [undefined, '+']) {
      const html = input(sign)
      for (const cls of ['-left-3', '-top-0.5', 'w-[calc(100%+1.5rem)]', 'h-[calc(100%+0.25rem)]', 'px-3']) expect(html).toContain(cls)
    }
  })
})
