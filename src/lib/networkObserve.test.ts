/**
 * BUD-127: passive recovery depends on every real request to our servers going through observeRequest: apiFetch,
 * apiFetchAuth and the fetch supabase-js uses. If one of them stops wrapping its request, a stale native "offline" is
 * cleared only by the probe timer. The wrapper must hand back the very response, or the very error, it got.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const observeRequest = vi.hoisted(() => vi.fn(<T,>(run: () => Promise<T>) => run()))
vi.mock('@/hooks/useNetworkStatus', () => ({ observeRequest }))

import { apiFetch, apiFetchAuth } from '@/lib/apiBase'
import { secondFactorAwareFetch, useSecondFactorGate } from '@/lib/auth/secondFactorGate'

const fetchMock = vi.fn()

beforeEach(() => {
  observeRequest.mockClear()
  fetchMock.mockReset()
  vi.stubGlobal('fetch', fetchMock)
  vi.stubGlobal('window', { location: { hostname: 'my.buddget.app' } }) // same-origin: no auth headers to build
})
afterEach(() => {
  vi.unstubAllGlobals()
  useSecondFactorGate.setState(useSecondFactorGate.getInitialState())
})

describe('requests to our servers are observed (BUD-127)', () => {
  it('apiFetch goes through observeRequest and returns the response untouched', async () => {
    const res = new Response('{"x":1}', { status: 503 })
    fetchMock.mockResolvedValue(res)
    expect(await apiFetch('/api/flags')).toBe(res)
    expect(observeRequest).toHaveBeenCalledTimes(1)
    expect(fetchMock).toHaveBeenCalledWith('/api/flags', undefined)
  })

  it('apiFetchAuth goes through observeRequest, keeps the headers and passes a network error on as is', async () => {
    const err = new TypeError('Failed to fetch')
    fetchMock.mockRejectedValue(err)
    await expect(apiFetchAuth('/api/devices', { method: 'PATCH', headers: { 'Content-Type': 'application/json' } })).rejects.toBe(err)
    expect(observeRequest).toHaveBeenCalledTimes(1)
    const [, init] = fetchMock.mock.calls[0]!
    expect(new Headers(init.headers).get('content-type')).toBe('application/json')
    expect(init.method).toBe('PATCH')
  })

  it('the fetch supabase-js uses goes through observeRequest and still raises the second-factor gate', async () => {
    const refusal = new Response(JSON.stringify({ code: 'second_factor_required' }), { status: 403, headers: { 'x-second-factor-required': 'true' } })
    fetchMock.mockResolvedValue(refusal)
    const res = await secondFactorAwareFetch('https://proj.supabase.co/rest/v1/expenses?select=id')
    expect(res).toBe(refusal)
    expect(observeRequest).toHaveBeenCalledTimes(1)
    expect(useSecondFactorGate.getState().open).toBe(true)
  })
})
