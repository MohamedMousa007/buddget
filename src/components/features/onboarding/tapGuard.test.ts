import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it, vi } from 'vitest'
import { CLOSE_GRACE_MS, createCloseGuard } from './tapGuard'

describe('close guard (ONB-06)', () => {
  it('swallows a tap that lands right after the sheet closed, passes it after the grace', () => {
    let t = 10_000
    const g = createCloseGuard(() => t)
    const later = vi.fn()
    const tap = g.guard(later)
    tap()
    expect(later).toHaveBeenCalledTimes(1)
    g.arm()
    t += 150
    tap()
    expect(later).toHaveBeenCalledTimes(1)
    t += CLOSE_GRACE_MS
    tap()
    expect(later).toHaveBeenCalledTimes(2)
  })

  it('StepAccounts arms the guard when the sheet closes and wraps both footer buttons', () => {
    const src = readFileSync(join(__dirname, 'StepAccounts.tsx'), 'utf8')
    expect(src).toContain('closeGuard.arm(); setAdding(null)')
    expect(src).toContain('closeGuard.guard(chrome.next)')
    expect(src).toContain('closeGuard.guard(() => (rows.length > 0')
  })
})
