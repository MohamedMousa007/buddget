import { afterEach, describe, expect, it, vi } from 'vitest'

// BUD-137: legal pages render outside the shell, so in the apps they need their own way back.
const nav = vi.hoisted(() => ({ navigate: vi.fn() }))
vi.mock('@/lib/navigation/navigate', () => nav)

import { leaveLegalPage } from './LegalFrame'

afterEach(() => {
  vi.unstubAllGlobals()
  nav.navigate.mockReset()
})

describe('leaving a legal page in the apps', () => {
  it('goes back to the screen that opened it', () => {
    const back = vi.fn()
    vi.stubGlobal('window', { history: { length: 3, back } })
    leaveLegalPage()
    expect(back).toHaveBeenCalledTimes(1)
    expect(nav.navigate).not.toHaveBeenCalled()
  })

  it('lands on Flow when the legal page was the first page loaded', () => {
    const back = vi.fn()
    vi.stubGlobal('window', { history: { length: 1, back } })
    leaveLegalPage()
    expect(back).not.toHaveBeenCalled()
    expect(nav.navigate).toHaveBeenCalledWith('/flow', { replace: true })
  })
})
