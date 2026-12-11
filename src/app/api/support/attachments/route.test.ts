import { beforeEach, describe, expect, it, vi } from 'vitest'

const h = vi.hoisted(() => ({ uid: vi.fn(), limited: vi.fn(), rpc: vi.fn(), sign: vi.fn() }))
vi.mock('server-only', () => ({}))
vi.mock('@/lib/server/clientGate', () => ({ gateOutdatedClient: async () => null }))
vi.mock('@/lib/auth/resolveApiUser', () => ({ resolveApiUserId: h.uid }))
vi.mock('@/lib/server/rateLimit', () => ({ isRateLimited: h.limited }))
vi.mock('@/lib/supabase/service', () => ({
  createServiceRoleClient: () => ({ rpc: h.rpc, storage: { from: () => ({ createSignedUploadUrl: h.sign }) } }),
}))

import { DELETE, POST } from './route'
import { QUOTA_BYTES_30D } from '@/lib/support/attachments'

const UID = '11111111-1111-4111-8111-111111111111'
const req = (method: string, body: unknown) => new Request('http://x', { method, body: JSON.stringify(body) })
const photo = { mime: 'image/webp', size: 300_000 }
const rpcCalls = (name: string) => h.rpc.mock.calls.filter((c) => c[0] === name)

describe('/api/support/attachments', () => {
  beforeEach(() => {
    for (const m of [h.uid, h.limited, h.rpc, h.sign]) m.mockReset()
    h.uid.mockResolvedValue(UID)
    h.limited.mockResolvedValue(false)
    h.rpc.mockResolvedValue({ data: true, error: null })
    h.sign.mockResolvedValue({ data: { token: 't', signedUrl: 'https://signed' }, error: null })
  })

  it('reserves the declared bytes against the quota before signing, for a path under the caller', async () => {
    const res = await POST(req('POST', photo))
    expect(res.status).toBe(200)
    const body = await res.json()
    expect(body.path).toMatch(new RegExp(`^${UID}/[0-9a-f-]{36}\\.webp$`))
    expect(rpcCalls('support_reserve_upload')).toEqual([['support_reserve_upload', { p_uid: UID, p_path: body.path, p_bytes: 300_000, p_quota: QUOTA_BYTES_30D }]])
    expect(h.sign).toHaveBeenCalledWith(body.path)
    expect(h.rpc.mock.invocationCallOrder[0]).toBeLessThan(h.sign.mock.invocationCallOrder[0]!)
  })

  it('refuses over quota without issuing a link', async () => {
    h.rpc.mockResolvedValue({ data: false, error: null })
    const res = await POST(req('POST', photo))
    expect(res.status).toBe(400)
    expect((await res.json()).problem).toBe('quota')
    expect(h.sign).not.toHaveBeenCalled()
  })

  it('a failed reservation is a 500 and issues no link', async () => {
    h.rpc.mockResolvedValue({ data: null, error: { message: 'boom' } })
    expect((await POST(req('POST', photo))).status).toBe(500)
    expect(h.sign).not.toHaveBeenCalled()
  })

  it('releases the reservation when the link cannot be signed', async () => {
    h.sign.mockResolvedValue({ data: null, error: { message: 'storage down' } })
    const res = await POST(req('POST', photo))
    expect(res.status).toBe(500)
    const reserved = rpcCalls('support_reserve_upload')[0]![1] as { p_path: string }
    expect(rpcCalls('support_release_upload')).toEqual([['support_release_upload', { p_uid: UID, p_path: reserved.p_path }]])
  })

  it('checks type, size and rate before reserving anything', async () => {
    expect((await POST(req('POST', { mime: 'application/pdf', size: 10 }))).status).toBe(400)
    expect((await POST(req('POST', { mime: 'image/png', size: 6 * 1024 * 1024 }))).status).toBe(400)
    h.limited.mockResolvedValue(true)
    expect((await POST(req('POST', photo))).status).toBe(429)
    expect(h.rpc).not.toHaveBeenCalled()
  })

  it('DELETE releases only a path under the caller', async () => {
    const own = `${UID}/22222222-2222-4222-8222-222222222222.webp`
    expect((await DELETE(req('DELETE', { path: own }))).status).toBe(200)
    expect(rpcCalls('support_release_upload')).toEqual([['support_release_upload', { p_uid: UID, p_path: own }]])
    expect((await DELETE(req('DELETE', { path: '33333333-3333-4333-8333-333333333333/x.webp' }))).status).toBe(400)
    expect(rpcCalls('support_release_upload')).toHaveLength(1)
  })

  it('needs a signed-in user', async () => {
    h.uid.mockResolvedValue(null)
    expect((await POST(req('POST', photo))).status).toBe(401)
    expect((await DELETE(req('DELETE', { path: 'x' }))).status).toBe(401)
  })
})
