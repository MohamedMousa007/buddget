'use client'

import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { useT } from '@/lib/i18n'
import { registerBackGuard } from '@/lib/navigation/backGuard'
import { visibleCount, watchSizes } from './noteFit'

const GAP = 12
const CHIP_SPACE = 6
const CHIP = 'inline-flex h-[18px] shrink-0 items-center rounded-full bg-[var(--flow-band-mix)] px-[7px] text-[0.6875rem] font-bold text-[var(--flow-band-fg)]'

/** One note line. Parts that do not fit (whole parts, never a cut figure) move behind "+N", which shows the full note. */
export function NoteOverflow({ parts, separator }: { parts: ReactNode[]; separator?: string }) {
  const t = useT().common
  const box = useRef<HTMLSpanElement>(null)
  const ghost = useRef<HTMLSpanElement>(null)
  const measure = useRef(() => {})
  const [count, setCount] = useState(parts.length)
  const [open, setOpen] = useState(false)
  const shown = Math.min(count, parts.length)
  const hidden = parts.length - shown
  const gap = separator ? 0 : GAP
  const sep = (i: number) => (separator && i ? <span className="whitespace-pre">{separator}</span> : null)

  useLayoutEffect(() => {
    measure.current = () => {
      const available = box.current?.clientWidth
      const items = ghost.current?.children
      // A view that is not displayed measures 0: keep the last answer.
      if (!available || !items) return
      const widths = Array.from(items, (el) => (el as HTMLElement).offsetWidth)
      const chip = widths.pop() ?? 0
      setCount(visibleCount(widths, gap, chip + CHIP_SPACE, available))
    }
    measure.current()
  })

  useEffect(() => {
    const run = () => measure.current()
    // The box changes with the screen; the ghost row also changes with the text size, which the box does not see.
    const unwatch = watchSizes([box.current, ghost.current], run)
    void document.fonts?.ready.then(run)
    return unwatch
  }, [])

  // The line grew wide enough for everything: the chip is gone, so its card is closed too.
  if (open && !hidden) setOpen(false)

  // Outside tap and Escape come from the popover; hardware back, iOS swipe-back and browser back are wired here.
  useEffect(() => {
    if (!open) return
    const close = () => setOpen(false)
    window.addEventListener('popstate', close)
    const unregister = registerBackGuard(() => { close(); return true })
    return () => { window.removeEventListener('popstate', close); unregister() }
  }, [open])

  return (
    <span ref={box} className="relative block">
      {/* Every part at its natural width, plus the widest chip, for measuring. */}
      <span aria-hidden className="pointer-events-none invisible absolute inset-x-0 top-0 h-0 overflow-hidden">
        <span ref={ghost} className="flex w-max whitespace-nowrap">
          {parts.map((p, i) => <span key={i} className="shrink-0">{sep(i)}{p}</span>)}
          <span className={CHIP}>+{parts.length}</span>
        </span>
      </span>
      <span dir="auto" className="flex items-center whitespace-nowrap" style={{ columnGap: gap }}>
        {parts.slice(0, shown).map((p, i) => <span key={i}>{sep(i)}{p}</span>)}
        {hidden > 0 ? (
          <Popover open={open} onOpenChange={setOpen}>
            <PopoverTrigger
              type="button"
              data-raw-button-ok="the note line's +N chip: an 18px pill with a 44px tap box around it"
              aria-label={`${t.showMore} (+${hidden})`}
              className={`${CHIP} relative cursor-pointer after:absolute after:-inset-x-2.5 after:-inset-y-[13px] after:content-['']`}
              style={shown ? { marginInlineStart: CHIP_SPACE - gap } : undefined}
            >
              <span dir="ltr">+{hidden}</span>
            </PopoverTrigger>
            {/* Over the page, so the band's own ink is swapped for the page's. */}
            <PopoverContent
              align="end"
              className="w-auto max-w-[calc(100vw-2rem)] gap-3 border border-[var(--color-brand-border)] bg-[var(--color-brand-card)] p-3 text-xs leading-relaxed text-[var(--color-brand-text-secondary)] [--flow-band-fg:var(--color-brand-text-primary)]"
              onClick={(e) => { if ((e.target as Element).closest('button')) setOpen(false) }}
            >
              {parts.map((p, i) => <span key={i} dir="auto">{p}</span>)}
            </PopoverContent>
          </Popover>
        ) : null}
      </span>
    </span>
  )
}
