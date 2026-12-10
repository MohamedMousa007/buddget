import { beforeEach, describe, expect, it, vi } from 'vitest'

const h = vi.hoisted(() => ({ fetch: vi.fn(), lang: 'en' }))
vi.mock('@/lib/apiBase', () => ({ apiFetchAuth: h.fetch }))
vi.mock('@/lib/store/useFinanceStore', () => ({ useFinanceStore: { getState: () => ({ settings: { language: h.lang } }) } }))

import { generateWithFallback, throwIfAiProxyNotOk } from './generateWithFallback'
import { quotaDeniedMessage } from './quotaDeniedCopy'

const denied = (layer = 'window_5h', resetAt: string | null = null) =>
  new Response(JSON.stringify({ error: 'ai_quota', layer, resetAt, stage: 'quota' }), { status: layer === 'feature_disabled' ? 403 : 429 })

beforeEach(() => {
  h.fetch.mockReset()
  h.lang = 'en'
})

describe('quota-denied responses', () => {
  it('are not retried', async () => {
    h.fetch.mockImplementation(async () => denied())
    await generateWithFallback({ contents: [] }, { backoffMs: 0 })
    expect(h.fetch).toHaveBeenCalledTimes(1)
  })

  it('still retry a plain 429', async () => {
    h.fetch.mockImplementation(async () => new Response('{}', { status: 429 }))
    await generateWithFallback({ contents: [] }, { backoffMs: 0 })
    expect(h.fetch).toHaveBeenCalledTimes(3)
  })

  it('show the quota copy, never the Gemini key message', async () => {
    await expect(throwIfAiProxyNotOk(denied())).rejects.toThrow(/limit/i)
    await expect(throwIfAiProxyNotOk(denied())).rejects.not.toThrow(/Google|API key/)
  })

  it('show the plan copy when the feature is off, and Arabic in an Arabic app', async () => {
    h.lang = 'ar'
    await expect(throwIfAiProxyNotOk(denied('feature_disabled'))).rejects.toThrow(/[؀-ۿ]/)
  })
})

describe('non-quota failures in an Arabic app', () => {
  it.each([503, 429, 500, 502])('%s reads Arabic, never the English server text', async (status) => {
    h.lang = 'ar'
    const res = new Response(JSON.stringify({ error: 'The AI service is busy, try again shortly', stage: 'extract' }), { status })
    const err = await throwIfAiProxyNotOk(res).catch((e: Error) => e)
    expect((err as Error).message).toMatch(/[؀-ۿ]/)
    expect((err as Error).message).not.toMatch(/[A-Za-z]{4}/)
  })
  it('English stays as before', async () => {
    const res = new Response(JSON.stringify({ error: 'Failed to process AI request', stage: 'extract' }), { status: 500 })
    await expect(throwIfAiProxyNotOk(res)).rejects.toThrow('Failed to process AI request')
  })
})

describe('quotaDeniedMessage', () => {
  it('names the reset time when known', () => {
    const msg = quotaDeniedMessage('window_5h', new Date(Date.now() + 2 * 3600_000).toISOString(), 'en')
    expect(msg).toMatch(/reset/i)
  })
})

describe('unit-window denials (S5c item 12)', () => {
  it.each(['window_5h', 'window_24h', 'window_7d'])('%s names the reset time and offers no upgrade', (layer) => {
    const text = quotaDeniedMessage(layer, '2026-11-16T10:30:00Z', 'en')
    expect(text).toMatch(/resets around/)
    expect(text).not.toMatch(/upgrade|plus|spark/i)
  })
})

describe('Sparks denial (S5c item 12)', () => {
  it('names the refill date', () => {
    expect(quotaDeniedMessage('sparks', '2026-12-01T00:00:00Z', 'en')).toMatch(/Sparks.*refill on/)
  })
})
