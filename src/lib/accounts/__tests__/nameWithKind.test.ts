import { describe, it, expect } from 'vitest'
import { nameWithKind } from '@/components/features/accounts/accountDisplay'

describe('nameWithKind', () => {
  it('appends the kind when the name lacks it', () => {
    expect(nameWithKind('QNB', 'Credit')).toBe('QNB Credit')
  })
  it('does not repeat a kind the name already carries, any case', () => {
    expect(nameWithKind('QNB Credit', 'Credit')).toBe('QNB Credit')
    expect(nameWithKind('qnb credit', 'Credit')).toBe('qnb credit')
  })
  it('dedupes Arabic', () => {
    expect(nameWithKind('QNB ائتمان', 'ائتمان')).toBe('QNB ائتمان')
  })
})
