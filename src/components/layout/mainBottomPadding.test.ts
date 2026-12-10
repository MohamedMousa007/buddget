import { describe, expect, it } from 'vitest'
import { mainBottomPadding } from './mainBottomPadding'

describe('mainBottomPadding', () => {
  it('gives /start no tab-bar clearance on any platform, iOS included', () => {
    for (const path of ['/start', '/start/']) {
      expect(mainBottomPadding(path)).toContain('pb-0')
      expect(mainBottomPadding(path)).not.toMatch(/9rem|platform-ios/)
    }
  })
  it('keeps the clearance on pages with a tab bar', () => {
    expect(mainBottomPadding('/flow')).toContain('pb-[calc(9rem+env(safe-area-inset-bottom,0px))]')
  })
})
