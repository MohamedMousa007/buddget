import { beforeEach, describe, expect, it, vi } from 'vitest'

const h = vi.hoisted(() => ({ fetch: vi.fn() }))
vi.mock('@/lib/apiBase', () => ({ apiFetchAuth: h.fetch }))

import { billingOn, FRESH_MS, refreshUntilStore, storeConfirmed, useBillingStore, type BillingMe } from './billingStore'
import { buildPlanOptions } from './planOptions'

const me = (over: Partial<BillingMe> = {}): BillingMe => ({ planKey: 'free', planName: 'Free', status: 'active', trialEndsAt: null, billingEnabled: false, sparks: null, ...over })
const reply = (body: BillingMe) => ({ ok: true, json: async () => body })

beforeEach(() => {
  h.fetch.mockReset()
  useBillingStore.getState().reset()
})

describe('the billing-off gate', () => {
  it('shows nothing before the server answers', () => {
    expect(billingOn(null)).toBe(false)
    expect(useBillingStore.getState().me).toBeNull()
  })

  it('S8G-07: a failed read raises the error flag, and a good retry clears it', async () => {
    h.fetch.mockResolvedValueOnce({ ok: false, json: async () => ({}) })
    await useBillingStore.getState().refresh()
    expect(useBillingStore.getState().error).toBe(true)
    h.fetch.mockResolvedValueOnce(reply(me()))
    await useBillingStore.getState().refresh()
    expect(useBillingStore.getState()).toMatchObject({ error: false, me: expect.objectContaining({ planKey: 'free' }) })
  })

  it('a failed read leaves billing off', async () => {
    h.fetch.mockRejectedValue(new Error('offline'))
    await useBillingStore.getState().refresh()
    expect(billingOn(useBillingStore.getState().me)).toBe(false)
  })
})

describe('refresh dedupe and freshness (DB load, 2026-11-29)', () => {
  const deferred = () => {
    let resolve!: (v: unknown) => void
    const promise = new Promise((r) => { resolve = r })
    return { promise, resolve }
  }

  it('concurrent reads share one request', async () => {
    h.fetch.mockResolvedValue(reply(me()))
    const s = useBillingStore.getState()
    await Promise.all([s.refresh(), s.refresh(), s.refresh()])
    expect(h.fetch).toHaveBeenCalledTimes(1)
  })

  it('a fresh read is reused, and a stale one is fetched again', async () => {
    const now = vi.spyOn(Date, 'now').mockReturnValue(1_000_000)
    h.fetch.mockResolvedValue(reply(me()))
    await useBillingStore.getState().refresh()
    now.mockReturnValue(1_000_000 + FRESH_MS - 1)
    await useBillingStore.getState().refresh()
    expect(h.fetch).toHaveBeenCalledTimes(1)
    now.mockReturnValue(1_000_000 + FRESH_MS)
    await useBillingStore.getState().refresh()
    expect(h.fetch).toHaveBeenCalledTimes(2)
    now.mockRestore()
  })

  it('force skips the cache and an older in-flight read, and the newer answer wins', async () => {
    const old = deferred()
    h.fetch.mockReturnValueOnce(old.promise).mockResolvedValueOnce(reply(me({ planKey: 'plus' })))
    const s = useBillingStore.getState()
    const first = s.refresh()
    const forced = await s.refresh({ force: true })
    expect(forced?.planKey).toBe('plus')
    old.resolve(reply(me({ planKey: 'free' })))
    await first
    expect(useBillingStore.getState().me?.planKey).toBe('plus')
    expect(h.fetch).toHaveBeenCalledTimes(2)
  })

  it('reset drops an in-flight read, so the next user never sees the previous plan', async () => {
    const old = deferred()
    h.fetch.mockReturnValueOnce(old.promise).mockResolvedValueOnce(reply(me({ planName: 'Next user' })))
    const s = useBillingStore.getState()
    const first = s.refresh()
    s.reset()
    old.resolve(reply(me({ planName: 'Previous user' })))
    await first
    expect(useBillingStore.getState().me).toBeNull()
    await useBillingStore.getState().refresh()
    expect(useBillingStore.getState().me?.planName).toBe('Next user')
  })

  it('a failed read is not cached', async () => {
    h.fetch.mockResolvedValueOnce({ ok: false, json: async () => ({}) }).mockResolvedValueOnce(reply(me()))
    await useBillingStore.getState().refresh()
    await useBillingStore.getState().refresh()
    expect(h.fetch).toHaveBeenCalledTimes(2)
    expect(useBillingStore.getState().error).toBe(false)
  })

  it('a synchronous throw from the fetch still frees the next read', async () => {
    h.fetch.mockImplementationOnce(() => { throw new Error('boom') }).mockResolvedValueOnce(reply(me()))
    await useBillingStore.getState().refresh()
    expect(useBillingStore.getState().error).toBe(true)
    await useBillingStore.getState().refresh()
    expect(h.fetch).toHaveBeenCalledTimes(2)
    expect(useBillingStore.getState().me?.planKey).toBe('free')
  })
})

describe('refreshUntilStore', () => {
  // BDG-019: this used to stop at any plan other than Free, so a trial looked paid before the store's webhook landed.
  const fromStore = { fromStore: true, billingIssue: false, graceEndsAt: null, willRenew: true, renewsAt: '2099-01-01T00:00:00Z', productId: 'pro_monthly', memberSince: null }
  it('retries until the webhook has granted the store plan', async () => {
    h.fetch.mockResolvedValueOnce(reply(me({ billingEnabled: true, planKey: 'plus_trial', status: 'trialing' }))).mockResolvedValueOnce(reply(me({ billingEnabled: true, planKey: 'plus', subscription: fromStore })))
    expect(await refreshUntilStore(3, 0)).toBe(true)
    expect(h.fetch).toHaveBeenCalledTimes(2)
  })
  it('a trial is not enough, and it gives up after the attempts', async () => {
    h.fetch.mockResolvedValue(reply(me({ billingEnabled: true, planKey: 'plus_trial', status: 'trialing', trialEndsAt: '2099-01-01T00:00:00Z' })))
    expect(await refreshUntilStore(2, 0)).toBe(false)
    expect(storeConfirmed(useBillingStore.getState().me)).toBe(false)
  })
})

describe('plan options copy rules', () => {
  const pkg = (packageType: string, priceString: string, pricePerMonthString: string | null) => ({ packageType, product: { priceString, pricePerMonthString } }) as never
  it('annual comes first and its main price is the yearly amount', () => {
    const o = buildPlanOptions([pkg('MONTHLY', '$4.99', null), pkg('ANNUAL', '$39.99', '$3.33'), pkg('LIFETIME', '$99', null)])
    expect(o.map((x) => x.kind)).toEqual(['annual', 'monthly'])
    expect(o[0].price).toBe('$39.99')
    expect(o[0].perMonth).toBe('$3.33')
    expect(o[1].perMonth).toBeNull()
  })
})
