import { describe, expect, it } from 'vitest'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { TourSpotlight } from './TourSpotlight'

const hole = { left: 10, top: 10, width: 50, height: 50, radius: 12 }
const render = (h: typeof hole | null, dim?: boolean) => renderToStaticMarkup(createElement(TourSpotlight, { hole: h, dim }))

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
})
