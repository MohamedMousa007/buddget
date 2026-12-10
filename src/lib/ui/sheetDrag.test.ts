import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { releaseSheetDrag, SHEET_STILL_OPEN_CHECK_MS } from './sheetDrag'

function run(pull: { offsetY: number; velocityY: number }, { closes, stillOpen }: { closes: boolean; stillOpen: boolean }) {
  const calls: string[] = []
  let pending: (() => void) | null = null
  let delay = -1
  releaseSheetDrag(pull, {
    requestClose: () => {
      calls.push('close')
      return closes
    },
    isOpen: () => stillOpen,
    snapBack: () => calls.push('snap'),
    later: (fn, ms) => {
      pending = fn
      delay = ms
    },
  })
  const flush = () => (pending as (() => void) | null)?.()
  return { calls, flush, delay }
}

describe('releaseSheetDrag (Android user: blank dimmed screen after Keep editing)', () => {
  it('a pull whose close a dismiss guard turned into "Save your changes?" brings the panel back', () => {
    const r = run({ offsetY: 300, velocityY: 1200 }, { closes: false, stillOpen: true })
    expect(r.calls).toEqual(['close', 'snap'])
  })

  it('a short slow pull never asks to close and still returns to rest', () => {
    const r = run({ offsetY: 40, velocityY: 100 }, { closes: true, stillOpen: true })
    expect(r.calls).toEqual(['snap'])
  })

  it('a pull that closes the sheet leaves the exit animation alone', () => {
    const r = run({ offsetY: 200, velocityY: 0 }, { closes: true, stillOpen: false })
    r.flush()
    expect(r.calls).toEqual(['close'])
    expect(r.delay).toBe(SHEET_STILL_OPEN_CHECK_MS)
  })

  it('an owner that kept the sheet open after the close request gets the panel back', () => {
    const r = run({ offsetY: 10, velocityY: 900 }, { closes: true, stillOpen: true })
    expect(r.calls).toEqual(['close'])
    r.flush()
    expect(r.calls).toEqual(['close', 'snap'])
  })

  it('ModalShell releases its drag through it', () => {
    const src = readFileSync(join(process.cwd(), 'src/components/modals/ModalShell.tsx'), 'utf8')
    const onDragEnd = src.slice(src.indexOf('onDragEnd={'), src.indexOf('className={cn(', src.indexOf('onDragEnd={')))
    expect(onDragEnd).toContain('releaseSheetDrag(')
    expect(onDragEnd).toContain('requestClose: guardedDismiss')
  })
})
