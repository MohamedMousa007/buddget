import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { ReactElement } from 'react'

// 55a0857e moved the sheet's open/close handling out of effects: closing clears in the same render, opening starts the
// scan in the same render, and the auto-start runs once per opening. Driven through the hook runner (no DOM here).
vi.mock('react', async (orig) => {
  const o = await orig<typeof import('react')>()
  const { hooks } = await import('@/hooks/__tests__/liteReact')
  return { ...o, ...hooks, default: { ...o, ...hooks } }
})
const h = vi.hoisted(() => ({ native: true }))
vi.mock('@/lib/native/isNative', () => ({ isNative: () => h.native, isAndroid: () => false, isIOS: () => h.native, getPlatform: () => (h.native ? 'ios' : 'web') }))
vi.mock('@/lib/native/cameraScanner', () => {
  class ReceiptCaptureCancelled extends Error {}
  class CameraUnavailable extends Error {}
  return { ReceiptCaptureCancelled, CameraUnavailable, scanDocument: vi.fn() }
})
vi.mock('@/lib/apiBase', () => ({ apiFetchAuth: vi.fn() }))
vi.mock('@/lib/i18n', async () => {
  const { en } = await import('@/lib/i18n/dictionaries/en')
  return { useT: () => en }
})
vi.mock('@/lib/store/useFinanceStore', () => {
  const state = { addExpense: vi.fn(), addReceipt: vi.fn(), paymentMethods: [], settings: { baseCurrency: 'EGP' } }
  return { useFinanceStore: (sel: (s: typeof state) => unknown) => sel(state), newClientId: () => 'id-1' }
})
vi.mock('zustand/react/shallow', () => ({ useShallow: <F,>(f: F) => f }))
vi.mock('@/hooks/useNetworkStatus', () => ({ isOnline: () => true }))
vi.mock('@/lib/navigation/backGuard', () => ({ registerBackGuard: () => () => {} }))
vi.mock('@/lib/ai/useBuddgyMood', () => ({ useBuddgyMoodWhile: () => {}, useBuddgyMoodOnce: () => {} }))
vi.mock('@/lib/usage/usageStore', () => ({ useUsageStore: { getState: () => ({ setSignal: () => {} }) } }))
vi.mock('@/lib/native/receiptImages', () => ({ saveReceiptImage: vi.fn() }))
vi.mock('@/lib/store/usePendingAiJobs', () => ({ usePendingAiJobs: { getState: () => ({ addJob: () => true }) }, savePendingMedia: vi.fn(), deletePendingMedia: vi.fn() }))

import { cleanupLite, hooks, renderLite } from '@/hooks/__tests__/liteReact'
import { apiFetchAuth } from '@/lib/apiBase'
import { scanDocument } from '@/lib/native/cameraScanner'
import { receiptScanCopyEn as rc } from '@/lib/i18n/receiptCopy'
import { ReceiptScanSheet } from './ReceiptScanSheet'

/** Every string the sheet put in its element tree (titles, labels, text), without rendering child components. */
function words(node: unknown, out: string[] = []): string[] {
  if (typeof node === 'string') out.push(node)
  else if (Array.isArray(node)) node.forEach((n) => words(n, out))
  else if (node && typeof node === 'object' && 'props' in node) {
    for (const v of Object.values((node as ReactElement<Record<string, unknown>>).props)) words(v, out)
  }
  return out
}
/** The first element in the tree that carries the given prop. */
function withProp(node: unknown, prop: string): ReactElement<Record<string, unknown>> | null {
  if (Array.isArray(node)) {
    for (const n of node) { const f = withProp(n, prop); if (f) return f }
  } else if (node && typeof node === 'object' && 'props' in node) {
    const el = node as ReactElement<Record<string, unknown>>
    if (prop in el.props) return el
    return withProp(el.props.children, prop)
  }
  return null
}
/** The first element with an onClick whose own text includes `label`. */
function findButton(node: unknown, label: string): ReactElement<Record<string, unknown>> | null {
  if (Array.isArray(node)) {
    for (const n of node) { const f = findButton(n, label); if (f) return f }
  } else if (node && typeof node === 'object' && 'props' in node) {
    const el = node as ReactElement<Record<string, unknown>>
    if (typeof el.props.onClick === 'function' && words(el.props.children).includes(label)) return el
    return findButton(el.props.children, label)
  }
  return null
}
const flush = () => new Promise<void>((r) => setTimeout(r, 0))
const scan = vi.mocked(scanDocument)
const api = vi.mocked(apiFetchAuth)
const receipt = { merchant: 'Corner Shop', amount: 120, currency: 'EGP', date: '2026-12-01', category: 'groceries', items: [], charges: [], isReceipt: true }
const okResponse = () => ({ ok: true, status: 200, json: async () => ({ receipt }) }) as unknown as Response

type Props = Parameters<typeof ReceiptScanSheet>[0]
/** Renders the sheet as its parent would: new props re-render it. */
function mount(props: Omit<Props, 'onClose'>) {
  const first: Props = { onClose: vi.fn(), ...props }
  let setProps!: (p: Props) => void
  let current = first
  const view = renderLite(() => {
    const [p, set] = hooks.useState(first)
    setProps = set
    current = p
    return ReceiptScanSheet(p)
  })
  return {
    get props() { return current },
    view,
    text: () => words(view.result.current),
    /** The parsed receipt on screen, if the result view is showing. */
    shown: () => (withProp(view.result.current, 'onRescan')?.props.result as { merchant?: string } | undefined)?.merchant ?? null,
    set(next: Partial<Props>) { view.act(() => setProps({ ...current, ...next })) },
  }
}

beforeEach(() => {
  h.native = true
  scan.mockReset()
  api.mockReset()
  vi.stubGlobal('fetch', vi.fn(async () => ({ blob: async () => new Blob(['x']) })))
})
afterEach(() => {
  cleanupLite()
  vi.unstubAllGlobals()
})

describe('the receipt sheet on a phone', () => {
  it('opening shows the camera starting and opens the scanner exactly once, however often the sheet re-renders', async () => {
    scan.mockReturnValue(new Promise(() => {}))
    const s = mount({ open: true })
    expect(s.text()).toContain(rc.openingCamera)
    expect(scan).toHaveBeenCalledTimes(1)
    expect(scan).toHaveBeenCalledWith('camera')
    s.set({ onClose: vi.fn() })
    s.set({ onClose: vi.fn() })
    await s.view.actAsync(flush)
    expect(scan).toHaveBeenCalledTimes(1)
  })

  it('closing empties the sheet in the same render; opening again starts a new scan', async () => {
    scan.mockResolvedValue([{ dataUrl: 'data:image/jpeg;base64,AAAA', file: new Blob(['x']) } as never])
    api.mockResolvedValue(okResponse())
    const s = mount({ open: true })
    await s.view.actAsync(flush)
    expect(s.shown()).toBe('Corner Shop')
    s.set({ open: false })
    expect(s.shown()).toBeNull()
    expect(s.text()).toContain(rc.idlePrompt)
    expect(scan).toHaveBeenCalledTimes(1)
    s.set({ open: true })
    expect(scan).toHaveBeenCalledTimes(2)
    expect(s.text()).toContain(rc.openingCamera)
  })

  it('when the camera cannot be used, it says so for this phone and offers a photo from the library (BUD-138)', async () => {
    const { CameraUnavailable } = await import('@/lib/native/cameraScanner')
    scan.mockRejectedValueOnce(new CameraUnavailable())
    const s = mount({ open: true })
    await s.view.actAsync(flush)
    expect(s.text()).toContain(rc.errors.cameraBlocked('ios'))
    expect(s.text().join(' ')).not.toContain('Camera access denied')
    const gallery = findButton(s.view.result.current, rc.chooseGallery)
    expect(gallery).not.toBeNull()
    scan.mockReturnValue(new Promise(() => {}))
    s.view.act(() => (gallery!.props.onClick as () => void)())
    expect(scan).toHaveBeenLastCalledWith('gallery')
  })

  it('any other failure before a photo exists also offers the library beside Scan again', async () => {
    scan.mockRejectedValueOnce(new Error('scanner broke'))
    const s = mount({ open: true })
    await s.view.actAsync(flush)
    expect(findButton(s.view.result.current, rc.scanAgain)).not.toBeNull()
    expect(findButton(s.view.result.current, rc.chooseGallery)).not.toBeNull()
  })

  it('backing out of the scanner closes the sheet', async () => {
    const { ReceiptCaptureCancelled } = await import('@/lib/native/cameraScanner')
    scan.mockRejectedValue(new ReceiptCaptureCancelled())
    const s = mount({ open: true })
    await s.view.actAsync(flush)
    expect(s.props.onClose).toHaveBeenCalledTimes(1)
  })

  it('rescanning from a result opens the scanner once more, not twice', async () => {
    scan.mockResolvedValue([{ dataUrl: 'data:image/jpeg;base64,AAAA', file: new Blob(['x']) } as never])
    api.mockResolvedValue(okResponse())
    const s = mount({ open: true })
    await s.view.actAsync(flush)
    const result = withProp(s.view.result.current, 'onRescan')
    expect(result).not.toBeNull()
    s.view.act(() => (result!.props.onRescan as () => void)())
    await s.view.actAsync(flush)
    expect(scan).toHaveBeenCalledTimes(2)
  })
})

describe('the receipt sheet with a stored photo (offline queue)', () => {
  it('parses the stored photo once and never opens the camera', async () => {
    api.mockResolvedValue(okResponse())
    const s = mount({ open: true, seed: { jobId: 'job-1', dataUrl: 'data:image/jpeg;base64,AAAA' } })
    expect(s.text()).toContain(rc.openingCamera)
    await s.view.actAsync(flush)
    await s.view.actAsync(flush)
    expect(scan).not.toHaveBeenCalled()
    expect(api).toHaveBeenCalledTimes(1)
    expect(api.mock.calls[0][0]).toBe('/api/receipt/scan')
    expect(s.shown()).toBe('Corner Shop')
  })

  it('closing while the photo is being read cancels the request, and its late answer never shows', async () => {
    let answer!: (r: Response) => void
    api.mockReturnValue(new Promise<Response>((r) => { answer = r }))
    const s = mount({ open: true, seed: { jobId: 'job-1', dataUrl: 'data:image/jpeg;base64,AAAA' } })
    await s.view.actAsync(flush)
    await s.view.actAsync(flush)
    expect(api).toHaveBeenCalledTimes(1)
    const signal = (api.mock.calls[0][1] as RequestInit).signal!
    s.set({ open: false })
    expect(signal.aborted).toBe(true)
    await s.view.actAsync(async () => { answer(okResponse()); await flush() })
    expect(s.shown()).toBeNull()
    expect(s.text()).toContain(rc.idlePrompt)
  })
})

describe('the receipt sheet on the web', () => {
  it('opens on the choice of camera or gallery and starts nothing by itself (no user gesture)', async () => {
    h.native = false
    const s = mount({ open: true })
    await s.view.actAsync(flush)
    expect(s.text()).toContain(rc.idlePrompt)
    expect(scan).not.toHaveBeenCalled()
  })
})
