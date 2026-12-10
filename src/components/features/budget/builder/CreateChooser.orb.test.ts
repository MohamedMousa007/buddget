// The orb stays on the no-plan Budget tab (the chooser is the tab) and steps aside once the chooser is a sheet over it.
// As the tab, the orb rests at its lowest spot so it never sits over the Blank, Template and Copy row (device round 5).
import { describe, expect, it, vi } from 'vitest'
import { createElement as h } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

const marker = vi.hoisted(() => ({ calls: [] as (boolean | undefined)[], low: [] as (boolean | undefined)[] }))
vi.mock('@/lib/navigation/fullFlow', () => ({ useFullFlowMarker: (active?: boolean) => { marker.calls.push(active) } }))
vi.mock('@/lib/navigation/orbLow', () => ({ useOrbLowMarker: (active?: boolean) => { marker.low.push(active) } }))

import { CreateChooser } from './CreateChooser'

const noop = () => {}
const props = { plans: [], drafts: [], onIntent: noop, onBlank: noop, onTemplate: noop, onCopy: noop, onContinue: noop }

describe('CreateChooser and the Buddgy orb', () => {
  it('does not mark a full flow when it is the tab itself, and asks the orb to rest low', () => {
    marker.calls.length = 0
    marker.low.length = 0
    renderToStaticMarkup(h(CreateChooser, props))
    expect(marker.calls).toEqual([false])
    expect(marker.low).toEqual([true])
  })
  it('marks a full flow when opened over the Budget page', () => {
    marker.calls.length = 0
    marker.low.length = 0
    renderToStaticMarkup(h(CreateChooser, { ...props, onClose: noop }))
    expect(marker.calls).toEqual([true])
    expect(marker.low).toEqual([false])
  })
})
