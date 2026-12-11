'use client'

import { apiFetchAuth } from '@/lib/apiBase'
import { isVideo, type Attachment } from './attachments'

const MAX_EDGE = 2048

/**
 * Re-encodes a photo as WebP at most 2048 px on its long edge: drops EXIF (location, device) and keeps uploads small.
 * HEIC the WebView cannot decode, or any failure, sends the original; the server still checks its bytes.
 */
async function prepareImage(file: File): Promise<File> {
  try {
    const bitmap = await createImageBitmap(file)
    const scale = Math.min(1, MAX_EDGE / Math.max(bitmap.width, bitmap.height))
    const canvas = document.createElement('canvas')
    canvas.width = Math.round(bitmap.width * scale)
    canvas.height = Math.round(bitmap.height * scale)
    canvas.getContext('2d')?.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
    bitmap.close()
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/webp', 0.85))
    return blob && blob.type === 'image/webp' ? new File([blob], 'image.webp', { type: 'image/webp' }) : file
  } catch {
    return file
  }
}

/** A video's length from its metadata, or null when the WebView cannot read it. */
export function videoDurationMs(file: File): Promise<number | null> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file)
    const video = document.createElement('video')
    const done = (ms: number | null) => {
      URL.revokeObjectURL(url)
      resolve(ms)
    }
    video.preload = 'metadata'
    video.onloadedmetadata = () => done(Number.isFinite(video.duration) ? Math.round(video.duration * 1000) : null)
    video.onerror = () => done(null)
    video.src = url
  })
}

export type UploadProblem = 'quota' | 'rate' | 'type' | 'size' | 'duration' | 'network'
export type UploadResult = { ok: true; attachment: Attachment } | { ok: false; problem: UploadProblem }

/** The upload route's refusal (`problem`: quota | type | size | duration, or 429) as a reason the person can act on. */
export function uploadProblem(status: number, body: unknown): UploadProblem {
  if (status === 429) return 'rate'
  const p = (body as { problem?: unknown } | null)?.problem
  return p === 'quota' || p === 'type' || p === 'size' || p === 'duration' ? p : 'network'
}

/** PUT through XHR rather than fetch: fetch cannot report upload progress, and a 25 MB video needs a real bar. */
function putWithProgress(url: string, headers: Record<string, string>, body: Blob, onProgress?: (fraction: number) => void): Promise<boolean> {
  return new Promise((resolve) => {
    const xhr = new XMLHttpRequest()
    xhr.open('PUT', url)
    for (const [k, v] of Object.entries(headers)) xhr.setRequestHeader(k, v)
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable && e.total > 0) onProgress?.(e.loaded / e.total)
    }
    xhr.onload = () => resolve(xhr.status >= 200 && xhr.status < 300)
    xhr.onerror = () => resolve(false)
    xhr.onabort = () => resolve(false)
    xhr.send(body)
  })
}

/** Uploads one photo or video through a server-issued, single-use link. Returns what the message should carry, or why it could not. */
export async function uploadSupportAttachment(original: File, durationMs?: number, onProgress?: (fraction: number) => void): Promise<UploadResult> {
  try {
    const file = isVideo(original.type) ? original : await prepareImage(original)
    const res = await apiFetchAuth('/api/support/attachments', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mime: file.type, size: file.size, durationMs }),
    })
    if (!res.ok) return { ok: false, problem: uploadProblem(res.status, await res.json().catch(() => null)) }
    const { path, signedUrl } = (await res.json()) as { path: string; signedUrl: string }
    // Same request storage-js uploadToSignedUrl makes for a raw body; the public key satisfies the API gateway.
    const headers: Record<string, string> = { 'Content-Type': file.type, 'x-upsert': 'false', 'cache-control': 'max-age=3600' }
    const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
    if (key) headers.apikey = key
    if (!(await putWithProgress(signedUrl, headers, file, onProgress))) {
      // Frees the reserved quota now; it would otherwise lapse when the upload link expires.
      void apiFetchAuth('/api/support/attachments', { method: 'DELETE', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ path }) }).catch(() => undefined)
      return { ok: false, problem: 'network' }
    }
    const attachment: Attachment = durationMs ? { path, mime: file.type, size: file.size, duration_ms: durationMs } : { path, mime: file.type, size: file.size }
    return { ok: true, attachment }
  } catch {
    return { ok: false, problem: 'network' }
  }
}
