import { describe, expect, it } from 'vitest'
import { statusBarFor } from './statusBar'

describe('statusBarFor', () => {
  it('dark app: light icons on the dark brand bg', () => {
    expect(statusBarFor('dark')).toEqual({ style: 'DARK', color: '#0A100F' })
  })
  it('light app: dark icons on the light brand bg', () => {
    expect(statusBarFor('light')).toEqual({ style: 'LIGHT', color: '#F4F7F6' })
  })
})
