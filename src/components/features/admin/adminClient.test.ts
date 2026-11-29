import { describe, expect, it } from 'vitest'
import { AdminApiError, NETWORK_ERROR, errorMessage } from './adminClient'

describe('admin errorMessage', () => {
  it('keeps the server wording for refusals and names a dropped request as a network problem', () => {
    expect(errorMessage(new AdminApiError('Too many attempts. Try again later.', 429))).toBe('Too many attempts. Try again later.')
    expect(errorMessage(new TypeError('Failed to fetch'))).toBe(NETWORK_ERROR)
    expect(errorMessage(new Error('The two passwords do not match.'))).toBe('The two passwords do not match.')
    expect(errorMessage('x')).toBe('Something went wrong.')
  })
})
