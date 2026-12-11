import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('react', async (orig) => {
  const o = await orig<typeof import('react')>()
  const { hooks } = await import('@/hooks/__tests__/liteReact')
  return { ...o, ...hooks, default: { ...o, ...hooks } }
})
vi.mock('@/lib/apiBase', () => ({ buildAuthHeaders: async () => new Headers(), apiUrl: (p: string) => p, usesRemoteApi: () => false }))

import { useState } from 'react'
import { cleanupLite, renderLite } from '@/hooks/__tests__/liteReact'
import { useAdminQuery } from './adminClient'

type Reply = { resolve: (body: unknown) => void }
const replies = new Map<string, Reply[]>()
const fetchSpy = vi.fn((url: string) => new Promise((resolve) => {
  const list = replies.get(url) ?? []
  list.push({ resolve: (body) => resolve({ ok: true, status: 200, json: async () => body }) })
  replies.set(url, list)
}))
const tick = () => new Promise((r) => setTimeout(r, 0))
const answer = async (url: string, body: unknown) => {
  await tick()
  replies.get(url)!.shift()!.resolve(body)
  await tick()
}
let n = 0
const unique = () => `/api/admin/t${++n}`

beforeEach(() => {
  replies.clear()
  fetchSpy.mockClear()
  vi.stubGlobal('fetch', fetchSpy)
})
afterEach(() => {
  cleanupLite()
  vi.unstubAllGlobals()
})

function mountAt(first: string) {
  let go: (p: string) => void = () => {}
  const h = renderLite(() => {
    const [path, setPath] = useState(first)
    go = setPath
    return useAdminQuery<{ v: number }>(path)
  })
  return { h, go: (p: string) => h.act(() => go(p)) }
}

describe('useAdminQuery', () => {
  it('loads, then a remount inside the stale window shows the cached copy without loading or refetching', async () => {
    const path = unique()
    const a = mountAt(path)
    expect(a.h.result.current.loading).toBe(true)
    await a.h.actAsync(() => answer(path, { v: 1 }))
    expect(a.h.result.current).toMatchObject({ data: { v: 1 }, loading: false, error: null })

    const b = mountAt(path)
    expect(b.h.result.current).toMatchObject({ data: { v: 1 }, loading: false })
    expect(fetchSpy).toHaveBeenCalledTimes(1)
  })

  it("switching to a cached path shows it at once, and the old path's late answer never replaces it", async () => {
    const cached = unique()
    const warm = mountAt(cached)
    await warm.h.actAsync(() => answer(cached, { v: 7 }))

    const slow = unique()
    const q = mountAt(slow)
    q.go(cached)
    expect(q.h.result.current).toMatchObject({ data: { v: 7 }, loading: false })
    await q.h.actAsync(() => answer(slow, { v: 99 }))
    expect(q.h.result.current).toMatchObject({ data: { v: 7 }, loading: false })
  })

  it('refresh shows loading until the new answer lands', async () => {
    const path = unique()
    const q = mountAt(path)
    await q.h.actAsync(() => answer(path, { v: 1 }))
    let done: Promise<void> = Promise.resolve()
    q.h.act(() => { done = q.h.result.current.refresh() })
    expect(q.h.result.current.loading).toBe(true)
    await q.h.actAsync(async () => { await answer(path, { v: 2 }); await done })
    expect(q.h.result.current).toMatchObject({ data: { v: 2 }, loading: false })
  })
})
