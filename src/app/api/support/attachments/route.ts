import { NextResponse } from 'next/server'
import { z } from 'zod'
import { gateOutdatedClient } from '@/lib/server/clientGate'
import { resolveApiUserId } from '@/lib/auth/resolveApiUser'
import { isRateLimited } from '@/lib/server/rateLimit'
import { createServiceRoleClient } from '@/lib/supabase/service'
import { attachmentPath, attachmentProblem, QUOTA_BYTES_30D, SUPPORT_BUCKET } from '@/lib/support/attachments'

const UPLOADS_PER_HOUR = 30
const releaseSchema = z.object({ path: z.string().max(120) })
const bodySchema = z.object({ mime: z.string().max(40), size: z.number().int(), durationMs: z.number().int().optional() })
const PROBLEM_TEXT = { type: 'Only photos and short videos can be attached', size: 'That file is too large', duration: 'Videos can be up to 30 seconds', count: 'Too many files', quota: 'Upload limit reached for this month' } as const

/**
 * A one-time upload link for a photo or a short video. The server names the file under the caller's own folder; the private bucket
 * re-checks size and type on upload. The returned path is then sent with the message.
 */
export async function POST(request: Request) {
  const outdated = await gateOutdatedClient(request)
  if (outdated) return outdated
  const uid = await resolveApiUserId(request)
  if (!uid) return NextResponse.json({ error: 'Not authenticated' }, { status: 401 })
  const parsed = bodySchema.safeParse(await request.json().catch(() => null))
  if (!parsed.success) return NextResponse.json({ error: 'Invalid request' }, { status: 400 })
  const problem = attachmentProblem({ type: parsed.data.mime, size: parsed.data.size, durationMs: parsed.data.durationMs })
  if (problem) return NextResponse.json({ error: PROBLEM_TEXT[problem], problem }, { status: 400 })

  const service = createServiceRoleClient()
  if (await isRateLimited(service, `support-upload:${uid}`, 3600, UPLOADS_PER_HOUR)) return NextResponse.json({ error: 'Too many uploads, try again later' }, { status: 429 })
  // 100 MB per 30 days (SPEC 3.8). The bytes are reserved in one locked call before the link exists, so parallel
  // requests cannot all pass the check; the reservation lapses with the link, or is released when signing fails.
  const path = attachmentPath(uid, crypto.randomUUID(), parsed.data.mime)
  const { data: reserved, error: reserveError } = await service.rpc('support_reserve_upload', { p_uid: uid, p_path: path, p_bytes: parsed.data.size, p_quota: QUOTA_BYTES_30D })
  if (reserveError) return NextResponse.json({ error: 'Could not prepare the upload' }, { status: 500 })
  if (!reserved) return NextResponse.json({ error: PROBLEM_TEXT.quota, problem: 'quota' }, { status: 400 })
  const { data, error } = await service.storage.from(SUPPORT_BUCKET).createSignedUploadUrl(path)
  if (error || !data) {
    await service.rpc('support_release_upload', { p_uid: uid, p_path: path })
    return NextResponse.json({ error: 'Could not prepare the upload' }, { status: 500 })
  }
  return NextResponse.json({ path, token: data.token, signedUrl: data.signedUrl })
}

/** The upload behind a reserved path failed on the device: frees its bytes now instead of when the link expires. */
export async function DELETE(request: Request) {
  const uid = await resolveApiUserId(request)
  if (!uid) return NextResponse.json({ error: 'Not authenticated' }, { status: 401 })
  const parsed = releaseSchema.safeParse(await request.json().catch(() => null))
  if (!parsed.success || !parsed.data.path.startsWith(`${uid}/`)) return NextResponse.json({ error: 'Invalid request' }, { status: 400 })
  const { error } = await createServiceRoleClient().rpc('support_release_upload', { p_uid: uid, p_path: parsed.data.path })
  if (error) return NextResponse.json({ error: 'Could not release the upload' }, { status: 500 })
  return NextResponse.json({ ok: true })
}
