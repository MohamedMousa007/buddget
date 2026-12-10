import { describe, expect, it } from 'vitest'
import { initialLook } from './applyTheme'

describe('Appearance on the basics screen (device round 4, finding 20)', () => {
  it('first time: the phone mode', () => expect(initialLook('light', false, 'dark')).toBe('dark'))
  it('already saved once: the person own choice, not the phone', () => expect(initialLook('light', true, 'dark')).toBe('light'))
})
