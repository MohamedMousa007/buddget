'use client'

import type { Ref } from 'react'
import { fitBigNumber, fitExactNumber } from './fitText'

/** How long a tapped figure shows its exact amount before going back. */
export const EXACT_MS = 4000

/** Calls `revert` after {@link EXACT_MS}; returns the cancel, so it is an effect body. */
export function autoRevert(revert: () => void): () => void {
  const id = setTimeout(revert, EXACT_MS)
  return () => clearTimeout(id)
}

const DOTTED = 'underline decoration-dotted decoration-2 underline-offset-[6px] decoration-[color-mix(in_oklab,var(--flow-band-fg)_45%,transparent)]'

export interface ExactFigureProps {
  /** The short form, and the exact amount that takes its place on a tap. */
  figure: string
  exact: string
  compact: boolean
  swapped: boolean
  onToggle: () => void
  /** Names the figure and always carries the exact amount. */
  ariaLabel: string
  /** With a caption: the number row's side figure. Without: the big figure. */
  caption?: string
  /** The big figure's element, for shrinking it to its line. */
  figureRef?: Ref<HTMLButtonElement>
}

/** A band figure that swaps to its exact amount in its own place, shrinking to fit; the band never grows. */
export function ExactFigure({ figure, exact, compact, swapped, onToggle, ariaLabel, caption, figureRef }: ExactFigureProps) {
  const text = swapped ? exact : figure
  // A figure that is already exact keeps its size: only a different string is restyled to fit.
  const differs = swapped && exact !== figure
  const common = { type: 'button' as const, onClick: onToggle, 'aria-pressed': swapped, 'aria-label': ariaLabel }
  const button = caption === undefined ? (
    <button {...common} ref={figureRef} data-raw-button-ok="the hero figure itself: a tap shows the exact amount"
      className={`relative -my-[5px] shrink-0 whitespace-nowrap py-[5px] text-start after:absolute after:inset-x-0 after:top-1/2 after:h-11 after:-translate-y-1/2 after:content-[''] font-mono-numbers font-semibold leading-none tracking-[-0.03em] ${differs ? fitExactNumber(text) : fitBigNumber(text)} ${compact || differs ? DOTTED : ''}`}>
      {text}
    </button>
  ) : (
    <button {...common} data-raw-button-ok="the side figure: a tap shows the exact amount"
      className="-me-1 -mt-2.5 min-h-11 shrink-0 rounded-lg px-1 text-end text-[0.71875rem] leading-[1.3] text-[var(--flow-band-fg-2)]">
      <b className={`block whitespace-nowrap font-mono-numbers text-[var(--flow-band-fg)] ${differs && text.length >= 12 ? 'text-[0.75rem]' : 'text-[0.9375rem]'} ${compact || differs ? 'underline decoration-dotted underline-offset-4' : ''}`}>{text}</b>
      {caption}
    </button>
  )
  return (
    <>
      {button}
      {/* A changed button label is not announced; this region is, and it exists before the swap fills it. */}
      <span aria-live="polite" className="sr-only">{swapped ? ariaLabel : ''}</span>
    </>
  )
}
