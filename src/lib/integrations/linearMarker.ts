import { createHmac, timingSafeEqual } from 'node:crypto'
import { linearNewUrl, type DraftFacts } from '@/lib/support/linearLink'

/**
 * The `buddget-ticket: N.<tag>` marker a Linear issue carries so the webhook can link it to ticket N. Anyone who can write
 * an issue description could type a bare number, so the tag is an HMAC only the server can make: a forged or edited
 * marker links nothing. The key is derived from LINEAR_WEBHOOK_SECRET with a fixed label (HMAC(secret, label)), so no
 * new secret is needed and a marker tag is never a valid webhook signature. Lowercase hex survives Linear's markdown.
 */
const KEY_LABEL = 'buddget-ticket-marker:v1'
const TAG_HEX = 32

function markerKey(secret: string): Buffer {
  return createHmac('sha256', secret).update(KEY_LABEL).digest()
}

function tagFor(ticketNumber: number, secret: string): string {
  return createHmac('sha256', markerKey(secret)).update(`ticket:${ticketNumber}`).digest('hex').slice(0, TAG_HEX)
}

export function signTicketMarker(ticketNumber: number, secret: string): string {
  return `buddget-ticket: ${ticketNumber}.${tagFor(ticketNumber, secret)}`
}

/** The first marker in a description, when its tag is ours for that number; unsigned or tampered markers give null. */
export function verifiedTicketNumber(description: string, secret: string): number | null {
  const m = /buddget-ticket:\s*(\d{1,9})(?:\.([0-9a-f]+))?/i.exec(description)
  if (!m?.[2]) return null
  const n = Number(m[1])
  const given = Buffer.from(m[2].toLowerCase())
  const expected = Buffer.from(tagFor(n, secret))
  return given.length === expected.length && timingSafeEqual(given, expected) ? n : null
}

/** The prefilled linear.new link with a signed marker; null without the secret, since nothing could link back. */
export function signedLinearDraftUrl(facts: DraftFacts, secret: string | undefined): string | null {
  return secret ? linearNewUrl(facts, signTicketMarker(facts.number, secret)) : null
}
