/**
 * Photo and short-video attachments on support messages (SPEC 3.8, DECISIONS.md item 10). The routes enforce these
 * rules; the bucket re-checks type and a 25 MB ceiling on upload, and the client checks only for fast feedback.
 */

export const SUPPORT_BUCKET = 'support-attachments'
export const MAX_ATTACHMENTS = 4
export const MAX_VIDEOS = 1
/** Images: compressed on the device to well under this; the limit stays at 5 MB for old clients that upload originals. */
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024
export const MAX_VIDEO_BYTES = 25 * 1024 * 1024
export const MAX_VIDEO_MS = 30_000
/** A little slack over 30 s for container rounding. */
const VIDEO_MS_SLACK = 500
export const QUOTA_BYTES_30D = 100 * 1024 * 1024
/** Kept for older imports: the image limit. */
export const MAX_ATTACHMENT_BYTES = MAX_IMAGE_BYTES

export const ATTACHMENT_TYPES: Readonly<Record<string, string>> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/heic': 'heic',
  'image/heif': 'heif',
  'video/mp4': 'mp4',
  'video/quicktime': 'mov',
  'video/webm': 'webm',
}

export const isVideo = (mime: string) => mime.startsWith('video/')

export interface Attachment {
  path: string
  mime: string
  size: number
  duration_ms?: number
}

export type AttachmentProblem = 'type' | 'size' | 'count' | 'duration' | 'quota'

export function attachmentProblem(file: { type: string; size: number; durationMs?: number }): AttachmentProblem | null {
  if (!ATTACHMENT_TYPES[file.type]) return 'type'
  const max = isVideo(file.type) ? MAX_VIDEO_BYTES : MAX_IMAGE_BYTES
  if (!(file.size > 0) || file.size > max) return 'size'
  if (isVideo(file.type) && !(typeof file.durationMs === 'number' && file.durationMs > 0 && file.durationMs <= MAX_VIDEO_MS + VIDEO_MS_SLACK)) return 'duration'
  return null
}

/** Where a user's upload lives: always under their own id, named by the server. */
export function attachmentPath(uid: string, id: string, mime: string): string {
  return `${uid}/${id}.${ATTACHMENT_TYPES[mime] ?? 'bin'}`
}

const PATH_RE = /^[0-9a-f-]{36}\/[0-9a-f-]{36}\.(jpg|png|webp|heic|heif|mp4|mov|webm)$/

/**
 * Attachments a message may carry: well formed, the right type, size and length, at most one video, and under the
 * sender's own folder, so nobody can attach (and then get a signed link to) another person's file. Null when any fails.
 */
export function ownAttachments(uid: string, raw: unknown): Attachment[] | null {
  if (raw === undefined || raw === null) return []
  if (!Array.isArray(raw) || raw.length > MAX_ATTACHMENTS) return null
  const out: Attachment[] = []
  for (const a of raw) {
    const r = a as Partial<Attachment> | null
    if (!r || typeof r.path !== 'string' || typeof r.mime !== 'string' || typeof r.size !== 'number') return null
    if (!PATH_RE.test(r.path) || !r.path.startsWith(`${uid}/`)) return null
    if (attachmentProblem({ type: r.mime, size: r.size, durationMs: r.duration_ms })) return null
    if (ATTACHMENT_TYPES[r.mime] !== r.path.split('.').pop()) return null
    out.push(isVideo(r.mime) ? { path: r.path, mime: r.mime, size: r.size, duration_ms: Math.round(r.duration_ms!) } : { path: r.path, mime: r.mime, size: r.size })
  }
  if (out.filter((a) => isVideo(a.mime)).length > MAX_VIDEOS) return null
  return out
}

/** Stored attachment lists are jsonb: read them defensively. */
export function readAttachments(raw: unknown): Attachment[] {
  return Array.isArray(raw) ? raw.filter((a): a is Attachment => !!a && typeof (a as Attachment).path === 'string') : []
}

/**
 * The real type from a file's first bytes, so a renamed file cannot pass as an image or video. Returns the family the
 * bytes prove ('jpeg', 'png', 'webp', 'heif', 'mp4', 'webm') or null.
 */
export function sniffFamily(b: Uint8Array): string | null {
  const ascii = (from: number, to: number) => String.fromCharCode(...b.slice(from, to))
  if (b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'jpeg'
  if (b.length >= 8 && b[0] === 0x89 && ascii(1, 4) === 'PNG') return 'png'
  if (b.length >= 12 && ascii(0, 4) === 'RIFF' && ascii(8, 12) === 'WEBP') return 'webp'
  if (b.length >= 4 && b[0] === 0x1a && b[1] === 0x45 && b[2] === 0xdf && b[3] === 0xa3) return 'webm'
  if (b.length >= 12 && ascii(4, 8) === 'ftyp') {
    const brand = ascii(8, 12)
    return /^(heic|heix|hevc|hevx|mif1|msf1|heim|heis|avif)$/.test(brand) ? 'heif' : 'mp4'
  }
  // Older QuickTime files open with a bare atom instead of ftyp.
  if (b.length >= 8 && /^(moov|mdat|wide|free|skip)$/.test(ascii(4, 8))) return 'mp4'
  return null
}

const FAMILY: Readonly<Record<string, string>> = {
  'image/jpeg': 'jpeg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/heic': 'heif',
  'image/heif': 'heif',
  'video/mp4': 'mp4',
  'video/quicktime': 'mp4',
  'video/webm': 'webm',
}

/** True when the first bytes match the declared type. QuickTime and MP4 share the ISO box layout. */
export function bytesMatchMime(bytes: Uint8Array, mime: string): boolean {
  const fam = sniffFamily(bytes)
  if (!fam) return false
  if (mime === 'video/quicktime' && fam === 'mp4') return true
  return FAMILY[mime] === fam
}
