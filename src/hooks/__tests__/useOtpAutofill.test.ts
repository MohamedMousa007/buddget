import { describe, it, expect, vi, afterEach } from 'vitest'

vi.mock('react', async (orig) => {
  const o = await orig<typeof import('react')>()
  const { hooks } = await import('./liteReact')
  return { ...o, ...hooks, default: { ...o, ...hooks } }
})
const m = vi.hoisted(() => ({
  clipboard: '',
  resume: null as null | (() => void),
  isAndroid: vi.fn(() => true),
}))
vi.mock('@/lib/native/isNative', () => ({ isAndroid: m.isAndroid }))
vi.mock('@capacitor/clipboard', () => ({ Clipboard: { read: async () => ({ value: m.clipboard, type: 'text/plain' }) } }))
vi.mock('@capacitor/app', () => ({
  App: { addListener: async (_e: string, fn: () => void) => { m.resume = fn; return { remove: async () => { m.resume = null } } } },
}))

import { useState } from 'react'
import { cleanupLite, renderLite } from './liteReact'
import { useOtpAutofill } from '@/hooks/useOtpAutofill'
import { EMAIL_OTP_LENGTH } from '@/lib/auth/otp'

const code = '7'.repeat(EMAIL_OTP_LENGTH)
const flush = () => new Promise<void>((r) => setTimeout(r, 0))

afterEach(() => {
  cleanupLite()
  m.resume = null
  m.clipboard = ''
})

describe('Android email-code autofill', () => {
  it('a code copied while away is handed to the latest callback on resume, never a stale one', async () => {
    const first = vi.fn()
    const latest = vi.fn()
    let swap: (f: (c: string) => void) => void = () => {}
    const h = renderLite(() => {
      const [cb, setCb] = useState<(c: string) => void>(() => first)
      swap = (f) => setCb(() => f)
      useOtpAutofill(cb)
    })
    await flush()
    expect(m.resume).not.toBeNull()
    h.act(() => swap(latest))
    m.clipboard = `Your code is ${code}`
    m.resume!()
    await flush()
    expect(latest).toHaveBeenCalledWith(code)
    expect(first).not.toHaveBeenCalled()
  })

  it('does nothing off Android', async () => {
    m.isAndroid.mockReturnValueOnce(false)
    const onCode = vi.fn()
    m.clipboard = code
    renderLite(() => useOtpAutofill(onCode))
    await flush()
    expect(onCode).not.toHaveBeenCalled()
    expect(m.resume).toBeNull()
  })
})
