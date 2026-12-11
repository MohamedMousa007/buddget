import { describe, expect, it } from 'vitest'
import { newMarkerNonce, signedLinearDraftUrl, signTicketMarker, verifiedTicketMarker } from './linearMarker'

const SECRET = 'whsec-test'
const NONCE = '0123456789abcdef'

describe('signed ticket marker', () => {
  it('round-trips number and nonce inside a markdown description', () => {
    const marker = signTicketMarker(124, NONCE, SECRET)
    expect(marker).toMatch(/^buddget-ticket: 124\.[0-9a-f]{16}\.[0-9a-f]{32}$/)
    expect(verifiedTicketMarker(`## Facts\n- Ticket: #124\n\n${marker}`, SECRET)).toEqual({ number: 124, nonce: NONCE })
  })
  it('refuses an unsigned marker and the legacy nonce-less form', () => {
    expect(verifiedTicketMarker('buddget-ticket: 124', SECRET)).toBeNull()
    expect(verifiedTicketMarker(`buddget-ticket: 124.${'a'.repeat(32)}`, SECRET)).toBeNull()
  })
  it('refuses a valid tag moved to another ticket number or another nonce', () => {
    const [, nonce, tag] = signTicketMarker(124, NONCE, SECRET).split('.')
    expect(verifiedTicketMarker(`buddget-ticket: 125.${nonce}.${tag}`, SECRET)).toBeNull()
    expect(verifiedTicketMarker(`buddget-ticket: 124.fedcba9876543210.${tag}`, SECRET)).toBeNull()
  })
  it('refuses a tampered, truncated or other-secret tag', () => {
    const marker = signTicketMarker(124, NONCE, SECRET)
    const flipped = marker.slice(0, -1) + (marker.endsWith('0') ? '1' : '0')
    expect(verifiedTicketMarker(flipped, SECRET)).toBeNull()
    expect(verifiedTicketMarker(marker.slice(0, -2), SECRET)).toBeNull()
    expect(verifiedTicketMarker(signTicketMarker(124, NONCE, 'other-secret'), SECRET)).toBeNull()
  })
  it('a forged marker placed first wins over a real one later, so the issue links nothing', () => {
    expect(verifiedTicketMarker(`buddget-ticket: 9\n${signTicketMarker(124, NONCE, SECRET)}`, SECRET)).toBeNull()
  })
  it('is not the webhook signature: the tag differs from a plain HMAC with the secret', async () => {
    const { createHmac } = await import('node:crypto')
    const tag = signTicketMarker(124, NONCE, SECRET).split('.')[2]
    expect(createHmac('sha256', SECRET).update(`ticket:124:${NONCE}`).digest('hex').slice(0, 32)).not.toBe(tag)
  })
  it('issues 16-hex nonces that differ per call', () => {
    const a = newMarkerNonce()
    expect(a).toMatch(/^[0-9a-f]{16}$/)
    expect(newMarkerNonce()).not.toBe(a)
  })
})

describe('signedLinearDraftUrl', () => {
  const facts = { number: 124, category: 'bug', priority: 'high', area: null, platform: null, version: null, reopenCount: 0 }
  it('ends the description with a marker the webhook accepts', () => {
    const d = new URL(signedLinearDraftUrl(facts, NONCE, SECRET)!).searchParams.get('description')!
    expect(verifiedTicketMarker(d, SECRET)).toEqual({ number: 124, nonce: NONCE })
  })
  it('gives no link without the secret, so no unsigned marker is ever issued', () => {
    expect(signedLinearDraftUrl(facts, NONCE, undefined)).toBeNull()
    expect(signedLinearDraftUrl(facts, NONCE, '')).toBeNull()
  })
})
