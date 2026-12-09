'use client'

import { useEffect } from 'react'

/**
 * Ref-counted background scroll lock. Every open overlay (ModalShell sheets,
 * numpad, More sheet, date picker, auth modal, …) locks the window scroll so a
 * touch-drag on the backdrop / non-scrolling chrome can't bleed through and
 * scroll the page behind it. Ref-counting is required so nested sheets compose:
 * the previous ad-hoc locks restored `overflow=''` on close, which clobbered a
 * still-open parent's lock. Only the first lock captures / the last release
 * restores.
 */
const owners = new Set<symbol>()
let saved = ''
let savedPad = ''

/** Returns an idempotent release: a double cleanup can never drop another overlay's lock. */
export function lockScroll(): () => void {
  if (typeof document === 'undefined') return () => {}
  const token = Symbol('scroll-lock')
  if (owners.size === 0) {
    const gap = window.innerWidth - document.documentElement.clientWidth
    // A `hidden` already on the body here is a leftover, never the page's own value.
    saved = document.body.style.overflow === 'hidden' ? '' : document.body.style.overflow
    savedPad = document.body.style.paddingRight
    document.body.style.overflow = 'hidden'
    if (gap > 0) document.body.style.paddingRight = `${gap}px`
  }
  owners.add(token)
  return () => {
    if (!owners.delete(token) || owners.size > 0) return
    document.body.style.overflow = saved
    document.body.style.paddingRight = savedPad
  }
}

export function isScrollLocked(): boolean {
  return owners.size > 0
}

/** Lock the background scroll while `active` is true. */
export function useScrollLock(active: boolean): void {
  useEffect(() => {
    if (!active) return
    return lockScroll()
  }, [active])
}
