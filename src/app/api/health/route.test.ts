/**
 * BUD-127: the app's reachability probe trusts only a 200 whose JSON says `ok: true`, so this route must keep answering
 * exactly that, never be cached (a cached OK would read as online with no network), and carry nothing secret.
 */
import { afterEach, describe, expect, it, vi } from 'vitest'
import { GET } from './route'

afterEach(() => vi.unstubAllEnvs())

describe('GET /api/health', () => {
  it('answers 200 with ok: true and is never cached', async () => {
    const res = GET()
    expect(res.status).toBe(200)
    expect(res.headers.get('Cache-Control')).toBe('no-store')
    const body = await res.json()
    expect(body.ok).toBe(true)
    expect(Number.isNaN(Date.parse(body.time))).toBe(false)
  })

  it('names the build without leaking environment secrets', async () => {
    vi.stubEnv('VERCEL_GIT_COMMIT_SHA', 'abcdef1234567890')
    vi.stubEnv('SUPABASE_SECRET_KEY', 'sb_secret_should_not_leak')
    const body = await GET().json()
    expect(body.commit).toBe('abcdef1')
    expect(Object.keys(body).sort()).toEqual(['commit', 'ok', 'region', 'time', 'version'])
    expect(JSON.stringify(body)).not.toContain('sb_secret')
  })
})
