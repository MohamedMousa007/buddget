import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto'
import { linearNewUrl, type DraftFacts } from '@/lib/support/linearLink'

/**
 * The `buddget-ticket: N.<nonce>.<tag>` marker a Linear issue carries so the webhook can link it to ticket N.
 *
 * - The tag is an HMAC only the server can make, so a forged or edited marker links nothing. Its key is derived from
 *   LINEAR_WEBHOOK_SECRET with a fixed label (HMAC(secret, label)): no new secret, and a tag is never a valid webhook
 *   signature.
 * - The nonce is issued per "Create in Linear" click and stored on the ticket (`linear_marker_nonce`, migration 0407).
 *   The webhook links only while the stored nonce matches and clears it on the first link, so a real marker copied into
 *   a second issue, or reused after an unlink, links nothing. A new click rotates the nonce and retires older markers.
 * Lowercase hex survives Linear's markdown.
 */
const KEY_LABEL = 'buddget-ticket-marker:v2'
const TAG_HEX = 32
const NONCE_HEX = 16
const MARKER_RE = /buddget-ticket:\s*(\d{1,9})(?:\.([0-9a-f]+))?(?:\.([0-9a-f]+))?/i

function markerKey(secret: string): Buffer {
  return createHmac('sha256', secret).update(KEY_LABEL).digest()
}

function tagFor(ticketNumber: number, nonce: string, secret: string): string {
  return createHmac('sha256', markerKey(secret)).update(`ticket:${ticketNumber}:${nonce}`).digest('hex').slice(0, TAG_HEX)
}

/** A fresh per-draft nonce (64 bits, lowercase hex). */
export function newMarkerNonce(): string {
  return randomBytes(NONCE_HEX / 2).toString('hex')
}

export function signTicketMarker(ticketNumber: number, nonce: string, secret: string): string {
  return `buddget-ticket: ${ticketNumber}.${nonce}.${tagFor(ticketNumber, nonce, secret)}`
}

/**
 * The first marker in a description, when its tag is ours for that number and nonce; unsigned, legacy (no nonce) or
 * tampered markers give null. The caller must still match the nonce against the ticket's stored one.
 */
export function verifiedTicketMarker(description: string, secret: string): { number: number; nonce: string } | null {
  const m = MARKER_RE.exec(description)
  const nonce = m?.[2]?.toLowerCase()
  if (!m || !nonce || !m[3] || nonce.length !== NONCE_HEX) return null
  const n = Number(m[1])
  const given = Buffer.from(m[3].toLowerCase())
  const expected = Buffer.from(tagFor(n, nonce, secret))
  return given.length === expected.length && timingSafeEqual(given, expected) ? { number: n, nonce } : null
}

/** The prefilled linear.new link with a signed marker; null without the secret, since nothing could link back. */
export function signedLinearDraftUrl(facts: DraftFacts, nonce: string, secret: string | undefined): string | null {
  return secret ? linearNewUrl(facts, signTicketMarker(facts.number, nonce, secret)) : null
}
