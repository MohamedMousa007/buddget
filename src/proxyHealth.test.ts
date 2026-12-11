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

  it('answers the app CORS preflight for the probe without touching Supabase', async () => {
    const { proxy } = await import('@/proxy')
    const req = new NextRequest('https://buddget.app/api/health', { method: 'OPTIONS', headers: { host: 'buddget.app', origin: 'capacitor://localhost' } })
    const res = await proxy(req)
    expect(res.status).toBe(204)
    expect(res.headers.get('Access-Control-Allow-Origin')).toBe('capacitor://localhost')
    expect(createServerClient).not.toHaveBeenCalled()
  })

  it('gives a foreign origin no CORS header, and still never touches Supabase', async () => {
    const { proxy } = await import('@/proxy')
    const req = new NextRequest('https://buddget.app/api/health', { headers: { host: 'buddget.app', origin: 'https://evil.example' } })
    const res = await proxy(req)
    expect(res.headers.get('Access-Control-Allow-Origin')).toBeNull()
    expect(createServerClient).not.toHaveBeenCalled()
  })

  it('skips Supabase only for the exact probe path, not for /api/health/deep or look-alikes', async () => {
    const { proxy } = await import('@/proxy')
    for (const path of ['/api/health/deep', '/api/healthz', '/api/health-check']) {
      createServerClient.mockClear()
      await proxy(new NextRequest(`https://buddget.app${path}`, { headers: { host: 'buddget.app', origin: 'https://localhost' } })).catch(() => undefined)
      expect(createServerClient, path).toHaveBeenCalled()
    }
  })
})
