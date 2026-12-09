import { beforeEach, describe, expect, it, vi } from 'vitest'

const setColor = vi.hoisted(() => vi.fn((_o: { color: string }) => Promise.resolve()))
vi.mock('@capacitor/core', () => ({
  SystemBars: { setStyle: () => Promise.resolve() },
  SystemBarsStyle: { Dark: 'DARK', Light: 'LIGHT' },
  registerPlugin: () => ({ setColor }),
}))
vi.mock('@capacitor/status-bar', () => ({
  StatusBar: { setStyle: () => Promise.resolve(), setBackgroundColor: () => Promise.resolve() },
  Style: { Dark: 'DARK', Light: 'LIGHT' },
}))
vi.mock('@/lib/native/isNative', () => ({ isNative: () => true, getPlatform: () => 'android' }))

import { holdDarkStatusBar, syncStatusBar } from './statusBar'

describe('Android window background (edge-to-edge ignores StatusBar.setBackgroundColor)', () => {
  beforeEach(() => setColor.mockClear())
  // The paint follows SystemBars.setStyle (which repaints in the OS theme colour), so it lands a tick later.
  const settle = () => new Promise((r) => setTimeout(r))

  it('paints the window in the app theme colour', async () => {
    syncStatusBar('dark')
    await settle()
    expect(setColor).toHaveBeenLastCalledWith({ color: '#0A100F' })
    syncStatusBar('light')
    await settle()
    expect(setColor).toHaveBeenLastCalledWith({ color: '#F4F7F6' })
  })

  it('paints dark on an always-dark screen and restores the app theme on release', async () => {
    syncStatusBar('light')
    const release = holdDarkStatusBar()
    await settle()
    expect(setColor).toHaveBeenLastCalledWith({ color: '#0A100F' })
    release()
    await settle()
    expect(setColor).toHaveBeenLastCalledWith({ color: '#F4F7F6' })
  })

  it('paints only the newest colour when themes change back to back', async () => {
    syncStatusBar('light')
    syncStatusBar('dark')
    await settle()
    expect(setColor.mock.calls).toEqual([[{ color: '#0A100F' }]])
  })
})
