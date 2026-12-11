import { describe, expect, it } from 'vitest'
import { SYSTEM_PROMPT } from './prompt'

describe('Buddgy chat prompt', () => {
  it('gives the model the Arabic category names', () => {
    expect(SYSTEM_PROMPT).toContain('Groceries = بقالة')
  })
})
