import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { SupabaseClient, User } from '@supabase/supabase-js'
import type { RouteIdentity } from '@/lib/supabase/resolveRouteUser'

const h = vi.hoisted(() => ({ signIn: vi.fn(), limited: vi.fn() }))
vi.mock('server-only', () => ({}))
vi.mock('@supabase/supabase-js', () => ({ createClient: () => ({ auth: { signInWithPassword: h.signIn } }) }))
vi.mock('@/lib/supabase/env', () => ({ requireSupabaseUrl: () => 'http://x', requireSupabasePublishableKey: () => 'k' }))
vi.mock('@/lib/supabase/server', () => ({ createClient: vi.fn() }))
vi.mock('@/lib/server/rateLimit', () => ({ isRateLimited: h.limited }))
vi.mock('@/lib/server/secondFactor', () => ({ INBOX_PROOF_METHODS: ['otp', 'recovery'], INBOX_PROOF_WINDOW_SECONDS: 600 }))

import { verifyReauth } from './reauth'

const identity: RouteIdentity = { id: 'u1', email: 'a@x.com', amr: [{ method: 'password', timestamp: 1 }], sessionId: 's1' }
const user = { id: 'u1', app_metadata: { providers: ['email'] } } as unknown as User
const adminWith = (rpc: unknown) =>
  ({ rpc: vi.fn().mockResolvedValue(rpc), auth: { admin: { signOut: vi.fn().mockResolvedValue({}) } } }) as unknown as SupabaseClient

describe('verifyReauth', () => {
  beforeEach(() => {
    h.signIn.mockReset().mockResolvedValue({ data: { session: { access_token: 't' } }, error: null })
    h.limited.mockReset().mockResolvedValue(false)
  })

  it('accepts the right password from a session that passed its second factor', async () => {
    expect(await verifyReauth(adminWith({ data: true, error: null }), identity, user, 'pw')).toBe('ok')
  })

  it('refuses the password alone from a 2-step session that has not passed its second factor', async () => {
    const admin = adminWith({ data: false, error: null })
    expect(await verifyReauth(admin, identity, user, 'pw')).toBe('reauth_required')
    expect(h.signIn).not.toHaveBeenCalled()
    expect(admin.rpc).toHaveBeenCalledWith('second_factor_verified', { p_user: 'u1', p_session: 's1', p_amr: identity.amr })
  })

  it('fails closed when the second-factor check errors', async () => {
    expect(await verifyReauth(adminWith({ data: null, error: { message: 'down' } }), identity, user, 'pw')).toBe('reauth_required')
  })
})
