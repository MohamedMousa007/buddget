import { describe, expect, it } from 'vitest'
import { signedLinearDraftUrl, signTicketMarker, verifiedTicketNumber } from './linearMarker'

const SECRET = 'whsec-test'

describe('signed ticket marker', () => {
  it('round-trips inside a markdown description', () => {
    const marker = signTicketMarker(124, SECRET)
    expect(marker).toMatch(/^buddget-ticket: 124\.[0-9a-f]{32}$/)
    expect(verifiedTicketNumber(`## Facts\n- Ticket: #124\n\n${marker}`, SECRET)).toBe(124)
  })
  it('refuses an unsigned marker (no legacy markers exist live)', () => {
    expect(verifiedTicketNumber('buddget-ticket: 124', SECRET)).toBeNull()
  })
  it('refuses a valid tag moved to another ticket number', () => {
    const tag = signTicketMarker(124, SECRET).split('.')[1]
    expect(verifiedTicketNumber(`buddget-ticket: 125.${tag}`, SECRET)).toBeNull()
  })
  it('refuses a tampered, truncated or other-secret tag', () => {
    const marker = signTicketMarker(124, SECRET)
    const flipped = marker.slice(0, -1) + (marker.endsWith('0') ? '1' : '0')
    expect(verifiedTicketNumber(flipped, SECRET)).toBeNull()
    expect(verifiedTicketNumber(marker.slice(0, -2), SECRET)).toBeNull()
    expect(verifiedTicketNumber(signTicketMarker(124, 'other-secret'), SECRET)).toBeNull()
  })
  it('a forged marker placed first wins over a real one later, so the issue links nothing', () => {
    expect(verifiedTicketNumber(`buddget-ticket: 9\n${signTicketMarker(124, SECRET)}`, SECRET)).toBeNull()
  })
  it('is not the webhook signature: the tag differs from a plain HMAC of the marker with the secret', async () => {
    const { createHmac } = await import('node:crypto')
    const tag = signTicketMarker(124, SECRET).split('.')[1]
    expect(createHmac('sha256', SECRET).update('ticket:124').digest('hex').slice(0, 32)).not.toBe(tag)
  })
})

describe('signedLinearDraftUrl', () => {
  const facts = { number: 124, category: 'bug', priority: 'high', area: null, platform: null, version: null, reopenCount: 0 }
  it('ends the description with a marker the webhook accepts', () => {
    const d = new URL(signedLinearDraftUrl(facts, SECRET)!).searchParams.get('description')!
    expect(verifiedTicketNumber(d, SECRET)).toBe(124)
  })
  it('gives no link without the secret, so no unsigned marker is ever issued', () => {
    expect(signedLinearDraftUrl(facts, undefined)).toBeNull()
    expect(signedLinearDraftUrl(facts, '')).toBeNull()
  })
})
