import { describe, expect, it } from 'vitest'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { TourSpotlight } from './TourSpotlight'

const hole = { left: 10, top: 10, width: 50, height: 50, radius: 12 }
const render = (h: typeof hole | null, dim?: boolean, sheetOpen?: boolean) => renderToStaticMarkup(createElement(TourSpotlight, { hole: h, dim, sheetOpen }))

describe('TourSpotlight', () => {
  it('rings a target on screen', () => {
    expect(render(hole)).toContain('tour-hole')
  })
  it('dims the whole screen when a beat has no ring, and also for an empty hole', () => {
    expect(render(null)).toContain('tour-dim')
    expect(render({ ...hole, height: 0 })).toContain('tour-dim')
  })
  it('an example page stays undimmed', () => {
    expect(render(null, false)).toBe('')
  })
  it('draws no dim over an open sheet, whose own scrim dims the page', () => {
    expect(render(null, true, true)).toBe('')
  })
  it('keeps the ring on a target inside an open sheet, marked so it adds no dim', () => {
    const html = render(hole, true, true)
    expect(html).toContain('tour-hole')
    expect(html).toContain('data-over-sheet')
    expect(render(hole)).not.toContain('data-over-sheet')
  })
})
