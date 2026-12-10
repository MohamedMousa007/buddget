import { beforeEach, describe, expect, it, vi } from 'vitest'

const setStyle = vi.hoisted(() => vi.fn((_o: { style: string }) => Promise.resolve()))
vi.mock('@capacitor/core', () => ({
  SystemBars: { setStyle: () => Promise.resolve() },
  SystemBarsStyle: { Dark: 'DARK', Light: 'LIGHT' },
  registerPlugin: () => ({ setColor: () => Promise.resolve() }),
}))
vi.mock('@capacitor/status-bar', () => ({
  StatusBar: { setStyle, setBackgroundColor: () => Promise.resolve() },
  Style: { Dark: 'DARK', Light: 'LIGHT' },
}))
vi.mock('@/lib/native/isNative', () => ({ isNative: () => true, getPlatform: () => 'ios' }))

import { holdDarkStatusBar, statusBarFor, syncStatusBar } from './statusBar'

const last = () => setStyle.mock.calls.at(-1)![0].style

describe('statusBarFor', () => {
  it('dark app: light icons on the dark brand bg', () => {
    expect(statusBarFor('dark')).toEqual({ style: 'DARK', color: '#0A100F' })
  })
  it('light app: dark icons on the light brand bg', () => {
    expect(statusBarFor('light')).toEqual({ style: 'LIGHT', color: '#F4F7F6' })
  })
})

describe('holdDarkStatusBar', () => {
  beforeEach(() => setStyle.mockClear())

  it('pins dark over a light app theme, ignores applyTheme while held, restores the latest theme on release', () => {
    syncStatusBar('light')
    const release = holdDarkStatusBar()
    expect(last()).toBe('DARK')
    syncStatusBar('light')
    expect(last()).toBe('DARK')
    release()
    expect(last()).toBe('LIGHT')
  })

  it('stays dark until the last overlapping holder releases; release is idempotent', () => {
    syncStatusBar('light')
    const a = holdDarkStatusBar()
    const b = holdDarkStatusBar()
    a()
    a()
    expect(last()).toBe('DARK')
    b()
    expect(last()).toBe('LIGHT')
  })
})
