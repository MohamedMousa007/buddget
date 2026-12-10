import { describe, expect, it } from 'vitest'
import { attachmentPath, attachmentProblem, bytesMatchMime, MAX_ATTACHMENTS, MAX_VIDEO_BYTES, ownAttachments, sniffFamily } from './attachments'

const uid = '11111111-2222-4333-8444-555555555555'
const fid = () => crypto.randomUUID()
const MB = 1024 * 1024
const img = () => ({ path: attachmentPath(uid, fid(), 'image/webp'), mime: 'image/webp', size: 300_000 })
const vid = (ms = 12_000) => ({ path: attachmentPath(uid, fid(), 'video/mp4'), mime: 'video/mp4', size: 8 * MB, duration_ms: ms })

describe('attachment limits (SPEC 3.8)', () => {
  it('images up to 5 MB (old clients upload originals), videos up to 25 MB', () => {
    expect(attachmentProblem({ type: 'image/jpeg', size: 5 * MB })).toBeNull()
    expect(attachmentProblem({ type: 'image/jpeg', size: 5 * MB + 1 })).toBe('size')
    expect(attachmentProblem({ type: 'video/mp4', size: MAX_VIDEO_BYTES, durationMs: 30_000 })).toBeNull()
    expect(attachmentProblem({ type: 'video/mp4', size: MAX_VIDEO_BYTES + 1, durationMs: 30_000 })).toBe('size')
  })
  it('a video must say how long it is, and be at most 30 s', () => {
    expect(attachmentProblem({ type: 'video/quicktime', size: MB })).toBe('duration')
    expect(attachmentProblem({ type: 'video/webm', size: MB, durationMs: 30_400 })).toBeNull()
    expect(attachmentProblem({ type: 'video/webm', size: MB, durationMs: 31_000 })).toBe('duration')
    expect(attachmentProblem({ type: 'video/webm', size: MB, durationMs: 0 })).toBe('duration')
  })
  it('refuses SVG, PDF, archives and anything else', () => {
    for (const type of ['image/svg+xml', 'application/pdf', 'application/zip', 'text/html', 'video/x-msvideo']) expect(attachmentProblem({ type, size: 100 })).toBe('type')
  })
  it('a message carries up to 4 items with at most one video', () => {
    expect(ownAttachments(uid, [img(), img(), img(), vid()])).toHaveLength(4)
    expect(ownAttachments(uid, Array.from({ length: MAX_ATTACHMENTS + 1 }, img))).toBeNull()
    expect(ownAttachments(uid, [vid(), vid()])).toBeNull()
  })
  it('keeps only the allow-listed keys in the row (no bytes, no URLs)', () => {
    const v = { ...vid(), url: 'https://x', data: 'base64...' }
    expect(Object.keys(ownAttachments(uid, [v])![0]!).sort()).toEqual(['duration_ms', 'mime', 'path', 'size'])
    expect(Object.keys(ownAttachments(uid, [{ ...img(), data: 'x' }])![0]!).sort()).toEqual(['mime', 'path', 'size'])
  })
  it("refuses another user's folder and an extension that does not match the type", () => {
    expect(ownAttachments(uid, [{ ...img(), path: attachmentPath('aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee', fid(), 'image/webp') }])).toBeNull()
    expect(ownAttachments(uid, [{ ...vid(), mime: 'video/quicktime' }])).toBeNull()
    expect(ownAttachments(uid, [{ ...vid(), duration_ms: 45_000 }])).toBeNull()
  })
})

describe('magic bytes', () => {
  const bytes = (...parts: Array<number[] | string>) => new Uint8Array(parts.flatMap((p) => (typeof p === 'string' ? [...p].map((c) => c.charCodeAt(0)) : p)))
  const JPEG = bytes([0xff, 0xd8, 0xff, 0xe0], 'JFIF')
  const PNG = bytes([0x89], 'PNG', [0x0d, 0x0a, 0x1a, 0x0a])
  const WEBP = bytes('RIFF', [0, 0, 0, 0], 'WEBP')
  const MP4 = bytes([0, 0, 0, 0x20], 'ftypisom')
  const MOV = bytes([0, 0, 0, 0x14], 'ftypqt  ')
  const MOV_OLD = bytes([0, 0, 0, 0x08], 'wide')
  const HEIC = bytes([0, 0, 0, 0x18], 'ftypheic')
  const WEBM = bytes([0x1a, 0x45, 0xdf, 0xa3, 0x9f])
  const HTML = bytes('<html><script>')

  it('recognises each allowed family', () => {
    expect([JPEG, PNG, WEBP, MP4, HEIC, WEBM].map(sniffFamily)).toEqual(['jpeg', 'png', 'webp', 'mp4', 'heif', 'webm'])
    expect(sniffFamily(HTML)).toBeNull()
  })
  it('matches the declared type, including QuickTime as an ISO file', () => {
    expect(bytesMatchMime(JPEG, 'image/jpeg')).toBe(true)
    expect(bytesMatchMime(HEIC, 'image/heic')).toBe(true)
    expect(bytesMatchMime(MOV, 'video/quicktime')).toBe(true)
    expect(bytesMatchMime(MOV_OLD, 'video/quicktime')).toBe(true)
    expect(bytesMatchMime(WEBM, 'video/webm')).toBe(true)
  })
  it('a renamed file fails', () => {
    expect(bytesMatchMime(HTML, 'image/png')).toBe(false)
    expect(bytesMatchMime(PNG, 'image/jpeg')).toBe(false)
    expect(bytesMatchMime(MP4, 'image/webp')).toBe(false)
    expect(bytesMatchMime(new Uint8Array(), 'image/png')).toBe(false)
  })
})
