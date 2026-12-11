// BO-02: the first plan's cheer carries its Undo; the tour's finish must wait until the cheer is closed, or it covers it.
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createElement as h } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

vi.mock('@/lib/native/isNative', () => ({ isNative: () => false }))
vi.mock('./TourDone', () => ({ TourDone: () => h('p', null, 'FINISH') }))
vi.mock('./NotifyPopup', () => ({ NotifyPopup: () => h('p', null, 'NOTIFY') }))
vi.mock('./ProReveal', () => ({ ProReveal: () => null, useProRevealDue: () => false }))
// Server rendering reads a zustand store's initial state, so the session store is stood in for here.
const session = { holdFinish: false }
vi.mock('@/lib/onboarding/tourSession', () => ({ useTourSession: (pick: (s: typeof session) => unknown) => pick(session) }))

import { TourFinish } from './TourFinish'

const hold = (on: boolean) => { session.holdFinish = on }
afterEach(() => hold(false))

describe('TourFinish waits for the first-plan cheer', () => {
  it('draws nothing while the cheer is open', () => {
    hold(true)
    expect(renderToStaticMarkup(h(TourFinish))).not.toContain('FINISH')
  })
  it('shows the finish once the cheer is closed', () => {
    hold(false)
    expect(renderToStaticMarkup(h(TourFinish))).toContain('FINISH')
  })
})
