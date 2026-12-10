import { afterEach, describe, expect, it, vi } from 'vitest'

const h = vi.hoisted(() => ({ rpc: vi.fn() }))
vi.mock('@/lib/supabase/client', () => ({ createClient: () => ({ rpc: h.rpc }) }))

import { fetchInviterFirstName } from './referralsApi'

const respond = (status: number, body: unknown) => vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify(body), { status })))

afterEach(() => { vi.unstubAllGlobals(); h.rpc.mockReset() })

describe('fetchInviterFirstName', () => {
  it('reads the name from the rate-limited server route, never the RPC', async () => {
    respond(200, { name: ' Mohamed ' })
    expect(await fetchInviterFirstName('MOHAME-7K2')).toBe('Mohamed')
    expect(vi.mocked(fetch).mock.calls[0]![0]).toContain('/api/site/waitlist/pass?code=MOHAME-7K2')
    expect(h.rpc).not.toHaveBeenCalled()
  })

  it('answers null for an unknown code, a rate limit or a network error', async () => {
    respond(200, { name: null })
    expect(await fetchInviterFirstName('ZZ-000')).toBeNull()
    respond(429, { error: 'rate_limited' })
    expect(await fetchInviterFirstName('ZZ-000')).toBeNull()
    vi.stubGlobal('fetch', vi.fn(async () => { throw new Error('offline') }))
    expect(await fetchInviterFirstName('ZZ-000')).toBeNull()
  })
})
