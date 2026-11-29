'use client'

import { useEffect, useLayoutEffect, useRef } from 'react'
import { watchSizes } from './noteFit'

/** The smallest a shrunk hero figure gets. */
export const MIN_FIGURE = 18

/** The font size that takes `overflow` px off a figure `width` px wide at `size`. Never larger than `size`. */
export function shrunkSize(size: number, width: number, overflow: number): number {
  if (overflow <= 0 || width <= 0) return size
  return Math.min(size, Math.max(MIN_FIGURE, Math.floor((size * (width - overflow)) / width)))
}

/**
 * Shrinks a band's big figure only when its line does not fit, so the unit after it stays whole. `figure` keeps its
 * class size wherever there is room. The unit must not shrink, or the line never overflows.
 */
export function useShrinkToFit() {
  const line = useRef<HTMLParagraphElement>(null)
  const figure = useRef<HTMLSpanElement>(null)
  const unit = useRef<HTMLSpanElement>(null)
  const fit = useRef(() => {})

  useLayoutEffect(() => {
    fit.current = () => {
      const row = line.current
      const el = figure.current
      // A view that is not displayed measures 0: keep the last answer.
      if (!row?.clientWidth || !el) return
      el.style.fontSize = ''
      const overflow = row.scrollWidth - row.clientWidth
      if (overflow > 0) el.style.fontSize = `${shrunkSize(parseFloat(getComputedStyle(el).fontSize), el.offsetWidth, overflow)}px`
    }
    fit.current()
  })

  useEffect(() => {
    const run = () => fit.current()
    // The number row changes with the screen, the unit with the text size; neither changes when the figure shrinks.
    const unwatch = watchSizes([line.current?.parentElement ?? null, unit.current], run)
    void document.fonts?.ready.then(run)
    return unwatch
  }, [])

  return { line, figure, unit }
}
