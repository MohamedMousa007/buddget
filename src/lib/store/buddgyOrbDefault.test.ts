import { describe, expect, it } from 'vitest'
import { mainBottomPadding } from '@/components/layout/mainBottomPadding'
import { useSettingsStore } from './useSettingsStore'

describe('Buddgy figure clearance (QA-111)', () => {
  it('a new install rests the figure on the left edge, away from row amounts and chevrons', () => {
    expect(useSettingsStore.getInitialState().buddgyOrb.side).toBe('left')
  })
  it('main reserves bottom room beyond the nav so the last row scrolls above the figure', () => {
    expect(mainBottomPadding('/flow')).toContain('pb-[calc(9rem+env(safe-area-inset-bottom,0px))]')
  })
})
