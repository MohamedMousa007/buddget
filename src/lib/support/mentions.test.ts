import { describe, expect, it } from 'vitest'
import { mentionToken, parseMentions, stripMentions } from './mentions'

const A = '11111111-2222-4333-8444-555555555555'
const B = 'aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee'

describe('mentions', () => {
  it('builds a token and reads the ids back, distinct and in order', () => {
    const body = `${mentionToken('Sara', A)} can you check? cc ${mentionToken('Omar', B)} and ${mentionToken('Sara', A)}`
    expect(parseMentions(body)).toEqual([A, B])
  })
  it('ignores malformed tokens and bare @names', () => {
    expect(parseMentions('@Sara please look, @[Omar](staff:not-a-uuid)')).toEqual([])
  })
  it('a public reply loses the staff id and keeps the name', () => {
    expect(stripMentions(`Thanks! ${mentionToken('Sara', A)} fixed it.`)).toBe('Thanks! @Sara fixed it.')
    expect(stripMentions(`x ${mentionToken('Sara', A)}`)).not.toContain(A)
  })
  it('a name cannot break out of the token', () => {
    expect(mentionToken('Sa]ra\n', A)).toBe(`@[Sara](staff:${A})`)
  })
  it('caps at 10 people', () => {
    const ids = Array.from({ length: 12 }, (_, i) => `00000000-0000-4000-8000-${String(i).padStart(12, '0')}`)
    expect(parseMentions(ids.map((id) => mentionToken('x', id)).join(' '))).toHaveLength(10)
  })
})
