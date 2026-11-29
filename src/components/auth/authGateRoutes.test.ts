import { describe, expect, it } from 'vitest'
import { isAuthGateBypassRoute } from './authGateRoutes'

describe('isAuthGateBypassRoute', () => {
  it('lets the inbound auth flow, legal pages, the invite landing and the admin portal through', () => {
    for (const p of ['/reset-password', '/auth/callback', '/legal/privacy', '/i/MOHAME-7K2', '/admin', '/admin/accept']) {
      expect(isAuthGateBypassRoute(p)).toBe(true)
    }
  })
  it('keeps every app screen behind the gate, including look-alike prefixes of /i/ and /admin', () => {
    for (const p of ['/', '/flow', '/i', '/income', '/insights', '/settings', '/administrator', '/admins']) {
      expect(isAuthGateBypassRoute(p)).toBe(false)
    }
  })
})
