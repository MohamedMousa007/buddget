import { describe, expect, it, vi } from 'vitest'

const flagsRead: { result: { data: unknown; error: unknown } } = { result: { data: [], error: null } }
vi.mock('@/lib/server/clientGate', () => ({ gateOutdatedClient: async () => null }))
vi.mock('@/lib/auth/resolveApiUser', () => ({ resolveApiUserId: async () => 'u1' }))
vi.mock('@/lib/entitlements/server', () => ({ getUserEntitlements: async () => ({ planKey: 'free' }) }))
vi.mock('@/lib/server/platformCache', () => ({ cachedSetting: (_k: string[], read: () => Promise<unknown>) => read() }))
vi.mock('@/lib/supabase/service', () => ({
  createServiceRoleClient: () => ({
    from: (table: string) =>
      table === 'feature_flags'
        ? { select: async () => flagsRead.result }
        : { select: () => ({ eq: () => ({ eq: () => ({ maybeSingle: async () => ({ data: { id: 's' } }) }) }) }) },
  }),
}))

import { GET } from './route'

const req = () => new Request('https://x/api/flags?platform=android')

describe('GET /api/flags', () => {
  it('answers 503, not an empty 200, when the flags read fails, so the client asks again', async () => {
    flagsRead.result = { data: null, error: { message: 'db down' } }
    expect((await GET(req())).status).toBe(503)
  })

  it('answers the flags when the read works', async () => {
    flagsRead.result = { data: [{ key: 'onboarding_v2', enabled: true, rollout_pct: 0, platforms: [], plan_keys: [] }], error: null }
    const res = await GET(req())
    expect(res.status).toBe(200)
    expect((await res.json()).flags.onboarding_v2).toBe(true)
  })
})
