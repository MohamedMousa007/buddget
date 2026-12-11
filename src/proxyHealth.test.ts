/**
 * BUD-127: the app's reachability probe must never cost the database anything. The proxy answers
 * /api/health before it builds a Supabase client (no session refresh, no auth read), and adds the
 * native CORS headers so the app can read the `ok` body.
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { NextRequest } from 'next/server'

const createServerClient = vi.hoisted(() => vi.fn(() => { throw new Error('Supabase must not be touched for /api/health') }))
vi.mock('@supabase/ssr', async (orig) => ({ ...(await orig<typeof import('@supabase/ssr')>()), createServerClient }))

beforeEach(() => {
  vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'https://proj.supabase.co')
  vi.stubEnv('NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY', 'sb_publishable_test')
})
afterEach(() => {
  vi.unstubAllEnvs()
  createServerClient.mockClear()
})

describe('proxy: /api/health', () => {
  it('answers without a Supabase client and lets the app read it', async () => {
    const { proxy } = await import('@/proxy')
    const req = new NextRequest('https://buddget.app/api/health', { headers: { host: 'buddget.app', origin: 'https://localhost' } })
    const res = await proxy(req)
    expect(createServerClient).not.toHaveBeenCalled()
    expect(res.headers.get('Access-Control-Allow-Origin')).toBe('https://localhost')
  })

  it('still builds a Supabase client for other API routes', async () => {
    const { proxy } = await import('@/proxy')
    const req = new NextRequest('https://buddget.app/api/flags', { headers: { host: 'buddget.app', origin: 'https://localhost' } })
    await proxy(req).catch(() => undefined)
    expect(createServerClient).toHaveBeenCalled()
  })
})
