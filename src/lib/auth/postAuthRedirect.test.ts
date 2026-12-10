import { beforeEach, describe, expect, it, vi } from 'vitest'
import { navigateAfterAuth, resetNativeNavGuard, safeInternalPath } from '@/lib/auth/postAuthRedirect'

vi.mock('@/lib/native/isNative', () => ({ isNative: () => true, isIOS: () => false }))

describe('safeInternalPath', () => {
  it('keeps same-site paths', () => {
    expect(safeInternalPath('/flow')).toBe('/flow')
    expect(safeInternalPath('/flow?tab=1')).toBe('/flow?tab=1')
  })
  it.each(['//evil.com', '/\\evil.com', '/\t/evil.com', 'https://evil.com', '', null, undefined])('refuses %j', (p) => {
    expect(safeInternalPath(p)).toBe('/')
  })
})

describe('navigateAfterAuth on native', () => {
  beforeEach(() => resetNativeNavGuard())
  it('hard-loads once even when called twice (auto-submit plus Confirm tap)', () => {
    const assign = vi.fn()
    vi.stubGlobal('window', { location: { assign } })
    const router = { replace: vi.fn() }
    navigateAfterAuth(router, '/flow')
    navigateAfterAuth(router, '/flow')
    expect(assign).toHaveBeenCalledTimes(1)
    expect(assign).toHaveBeenCalledWith('/flow/')
    vi.unstubAllGlobals()
  })
})
