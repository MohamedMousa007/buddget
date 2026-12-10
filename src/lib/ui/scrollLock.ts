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
 *
 * The lock is an attribute on <body> (`body[data-scroll-locked]` in globals.css), not an inline `overflow`.
 * Base UI's dialogs (the delete confirm) save the body's inline overflow when they open and write it back when
 * they close. Over an open sheet the saved value was our `hidden`, so a sheet that closed before its confirm
 * finished closing (edit, Delete, confirm) left `hidden` on the page with no owner: Flow no longer scrolled.
 */
const LOCK_ATTR = 'data-scroll-locked'
const owners = new Set<symbol>()
let savedPad = ''

/** Returns an idempotent release: a double cleanup can never drop another overlay's lock. */
export function lockScroll(): () => void {
  if (typeof document === 'undefined') return () => {}
  const token = Symbol('scroll-lock')
  if (owners.size === 0) {
    const body = document.body
    const gap = window.innerWidth - document.documentElement.clientWidth
    // An inline `hidden` here is a leftover from an older lock, never the page's own value.
    if (body.style.overflow === 'hidden') body.style.overflow = ''
    savedPad = body.style.paddingRight
    body.setAttribute(LOCK_ATTR, '')
    if (gap > 0) body.style.paddingRight = `${gap}px`
  }
  owners.add(token)
  return () => {
    if (!owners.delete(token) || owners.size > 0) return
    document.body.removeAttribute(LOCK_ATTR)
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
