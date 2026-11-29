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

/** Puts the figure back to its class size, then takes off whatever the line still overflows by. */
export function fitFigure(line: HTMLElement, figure: HTMLElement, sizeOf = (el: HTMLElement) => parseFloat(getComputedStyle(el).fontSize)): void {
  // A view that is not displayed measures 0: keep the last answer.
  if (!line.clientWidth) return
  figure.style.fontSize = ''
  const overflow = line.scrollWidth - line.clientWidth
  if (overflow > 0) figure.style.fontSize = `${shrunkSize(sizeOf(figure), figure.offsetWidth, overflow)}px`
}

/**
 * Shrinks a band's big figure only when its line does not fit, so it never runs into the side figure and the unit after
 * it stays whole. The figure keeps its class size wherever there is room. Figure and unit must not shrink themselves,
 * or the line never overflows.
 */
export function useShrinkToFit<F extends HTMLElement = HTMLSpanElement>() {
  const line = useRef<HTMLParagraphElement>(null)
  const figure = useRef<F>(null)
  const unit = useRef<HTMLSpanElement>(null)
  const fit = useRef(() => {})

  useLayoutEffect(() => {
    fit.current = () => {
      if (line.current && figure.current) fitFigure(line.current, figure.current)
    }
    fit.current()
  })

  // Every render: a loading or masked band mounts its figure later.
  useEffect(() => {
    const run = () => fit.current()
    // The row changes with the screen; the line and unit also change with the text size. A refit ends at the same size.
    const unwatch = watchSizes([line.current?.parentElement ?? null, line.current, unit.current], run)
    void document.fonts?.ready.then(run)
    return unwatch
  })

  return { line, figure, unit }
}
