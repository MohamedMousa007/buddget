import 'server-only'
import type { ServiceClient } from '@/lib/supabase/service'
import { bytesMatchMime, isVideo, MAX_IMAGE_BYTES, MAX_VIDEO_BYTES, readAttachments, SUPPORT_BUCKET, type Attachment } from '@/lib/support/attachments'

/**
 * Checks each uploaded file's first bytes against its declared type before a message keeps it (SPEC 3.8). A missing
 * file or a mismatch (or a file over its size cap) is deleted from the bucket and left off the message; the rest carry their real size.
 */
export async function verifyAttachments(service: ServiceClient, list: Attachment[], doFetch: typeof fetch = fetch): Promise<Attachment[]> {
  if (!list.length) return list
  const { data } = await service.storage.from(SUPPORT_BUCKET).createSignedUrls(list.map((a) => a.path), 60)
  const urls = new Map((data ?? []).flatMap((d) => (d.path && d.signedUrl ? [[d.path, d.signedUrl] as const] : [])))
  // 'bad' = the bytes prove another type (deleted); 'unknown' = could not read it now (left off, not deleted).
  const checks = await Promise.all(
    list.map(async (a): Promise<'ok' | 'bad' | 'unknown'> => {
      const url = urls.get(a.path)
      if (!url) return 'unknown'
      try {
        const res = await doFetch(url, { headers: { Range: 'bytes=0-15' }, signal: AbortSignal.timeout(5000) })
        if (!res.ok) return 'unknown'
        // The real size, not the declared one: a signed upload link is not bound to the size asked for.
        const total = Number(res.headers.get('content-range')?.split('/')[1])
        if (Number.isFinite(total) && total > (isVideo(a.mime) ? MAX_VIDEO_BYTES : MAX_IMAGE_BYTES)) return 'bad'
        if (Number.isFinite(total) && total > 0) a.size = total
        return bytesMatchMime(new Uint8Array(await res.arrayBuffer()).slice(0, 16), a.mime) ? 'ok' : 'bad'
      } catch {
        return 'unknown'
      }
    }),
  )
  const bad = list.filter((_, i) => checks[i] === 'bad').map((a) => a.path)
  if (bad.length) {
    await service.storage.from(SUPPORT_BUCKET).remove(bad)
    console.warn('[support] attachments refused by content check', bad.length)
  }
  return list.filter((_, i) => checks[i] === 'ok')
}

const VIEW_SECONDS = 600

export interface SignedAttachment {
  url: string
  mime: string
}

/** Short-lived view links for every attachment in a thread, in one storage call. Missing files are left out. */
export async function signThreadAttachments<M extends { attachments?: unknown }>(service: ServiceClient, messages: M[]): Promise<Array<Omit<M, 'attachments'> & { attachments: SignedAttachment[] }>> {
  const lists = messages.map((m) => readAttachments(m.attachments))
  const paths = lists.flat().map((a) => a.path)
  const urls = new Map<string, string>()
  if (paths.length) {
    const { data } = await service.storage.from(SUPPORT_BUCKET).createSignedUrls(paths, VIEW_SECONDS)
    for (const d of data ?? []) if (d.path && d.signedUrl) urls.set(d.path, d.signedUrl)
  }
  return messages.map((m, i) => {
    const { attachments: _drop, ...rest } = m
    void _drop
    return { ...rest, attachments: lists[i]!.flatMap((a) => (urls.has(a.path) ? [{ url: urls.get(a.path)!, mime: a.mime }] : [])) }
  })
}
