import { beforeEach, describe, expect, it, vi } from 'vitest'

const api = vi.hoisted(() => ({ fetch: vi.fn() }))
vi.mock('@/lib/apiBase', () => ({ apiFetchAuth: api.fetch }))
vi.mock('@/lib/native/isNative', () => ({ getPlatform: () => 'ios' }))

import { cachedFlag, loadFlags, resetFeatureFlags } from './useFeatureFlag'

const ok = (flags: Record<string, boolean>) => ({ ok: true, json: async () => ({ flags }) })
const refused = { ok: false, json: async () => ({ error: 'Not authenticated' }) }

describe('feature flag cache', () => {
  beforeEach(() => {
    resetFeatureFlags()
    api.fetch.mockReset()
  })

  it('holds no answer for a user until their own flags have loaded', async () => {
    expect(cachedFlag('onboarding_v2', 'u1')).toBeNull()
    api.fetch.mockResolvedValueOnce(ok({ onboarding_v2: true }))
    await loadFlags('u1')
    expect(cachedFlag('onboarding_v2', 'u1')).toBe(true)
    expect(cachedFlag('onboarding_v2', 'u2')).toBeNull()
  })

  it('reads a refused load as off but keeps nothing, so the signed-in retry gets the real flag', async () => {
    api.fetch.mockResolvedValueOnce(refused)
    expect(await loadFlags('u1')).toEqual({})
    expect(cachedFlag('onboarding_v2', 'u1')).toBeNull()
    api.fetch.mockResolvedValueOnce(ok({ onboarding_v2: true }))
    expect((await loadFlags('u1')).onboarding_v2).toBe(true)
    expect(cachedFlag('onboarding_v2', 'u1')).toBe(true)
  })

  it('keeps nothing from a network failure', async () => {
    api.fetch.mockRejectedValueOnce(new Error('offline'))
    expect(await loadFlags('u1')).toEqual({})
    expect(cachedFlag('onboarding_v2', 'u1')).toBeNull()
  })

  it('never lets an earlier account answer for the next one', async () => {
    let finishOld!: (v: unknown) => void
    api.fetch.mockReturnValueOnce(new Promise((r) => (finishOld = r)))
    const old = loadFlags('old')
    resetFeatureFlags()
    api.fetch.mockResolvedValueOnce(ok({ onboarding_v2: true }))
    await loadFlags('new')
    finishOld(ok({ onboarding_v2: false }))
    await old
    expect(cachedFlag('onboarding_v2', 'old')).toBeNull()
    expect(cachedFlag('onboarding_v2', 'new')).toBe(true)
  })

  it('asks the server once per account', async () => {
    api.fetch.mockResolvedValue(ok({ onboarding_v2: false }))
    await Promise.all([loadFlags('u1'), loadFlags('u1')])
    await loadFlags('u1')
    expect(api.fetch).toHaveBeenCalledTimes(1)
    expect(cachedFlag('onboarding_v2', 'u1')).toBe(false)
  })
})
