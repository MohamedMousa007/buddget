import { describe, expect, it } from 'vitest'
import { useTourSession } from './tourSession'

describe('tour session menu', () => {
  it('closeMenu drops the open request and signals the open menu to close', () => {
    const s = useTourSession.getState()
    s.setMenuOpen(true)
    const before = useTourSession.getState().menuCloses
    useTourSession.getState().closeMenu()
    expect(useTourSession.getState().menuOpen).toBe(false)
    expect(useTourSession.getState().menuCloses).toBe(before + 1)
  })
})
