import { describe, expect, it, vi } from 'vitest'

vi.mock('server-only', () => ({}))

import { verifyAttachments } from './supportAttachments'
import type { ServiceClient } from '@/lib/supabase/service'

const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0, 0, 0, 0, 0])

function setup(total: number | null, bytes = PNG, ok = true) {
  const remove = vi.fn()
  const service = { storage: { from: () => ({ createSignedUrls: async (paths: string[]) => ({ data: paths.map((p) => ({ path: p, signedUrl: `https://s/${p}` })) }), remove }) } } as unknown as ServiceClient
  const doFetch = (async () => new Response(bytes, { status: ok ? 206 : 500, headers: total === null ? {} : { 'content-range': `bytes 0-15/${total}` } })) as typeof fetch
  return { remove, run: (size: number) => verifyAttachments(service, [{ path: 'u/a.png', mime: 'image/png', size }], doFetch) }
}

describe('verifyAttachments', () => {
  it('keeps a real image and records its real size, not the declared one', async () => {
    expect(await setup(2048).run(1)).toEqual([{ path: 'u/a.png', mime: 'image/png', size: 2048 }])
  })
  it('deletes an image over 5 MB even when it was declared as 1 byte', async () => {
    const s = setup(6 * 1024 * 1024)
    expect(await s.run(1)).toEqual([])
    expect(s.remove).toHaveBeenCalledWith(['u/a.png'])
  })
  it('deletes bytes that are not the declared type', async () => {
    const s = setup(100, new Uint8Array(16))
    expect(await s.run(100)).toEqual([])
    expect(s.remove).toHaveBeenCalled()
  })
  it('a storage error leaves the file off the message without deleting it', async () => {
    const s = setup(null, PNG, false)
    expect(await s.run(100)).toEqual([])
    expect(s.remove).not.toHaveBeenCalled()
  })
})
