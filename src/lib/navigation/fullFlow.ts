import { useEffect, useSyncExternalStore } from 'react'

/**
 * A full-page flow that owns the screen (the Budget Builder). While one is mounted the Buddgy orb steps aside, and the
 * tab bar steps aside while the keyboard is up, so neither covers the field being typed in or the Continue under it.
 */
let depth = 0
const listeners = new Set<() => void>()

export function enterFullFlow(): () => void {
  depth += 1
  listeners.forEach((l) => l())
  let left = false
  return () => {
    if (left) return
    left = true
    depth -= 1
    listeners.forEach((l) => l())
  }
}

const subscribe = (cb: () => void) => {
  listeners.add(cb)
  return () => { listeners.delete(cb) }
}

export const fullFlowActive = () => depth > 0

export function useFullFlow(): boolean {
  return useSyncExternalStore(subscribe, fullFlowActive, () => false)
}

/** Where a focused field sits once the keyboard is up: mid-window, so the button under it stays in view. */
const CENTRE_DELAY_MS = 300

/**
 * Marks the calling page as a full-page flow for as long as it is mounted, and centres a field in the window when it is
 * focused (the keyboard resizes the window after focus, and the browser's own scroll leaves the field at the very edge).
 * Fields of a sheet or the chat opened over the page are left to their own keyboard handling.
 */
export function useFullFlowMarker(active = true): void {
  useEffect(() => {
    if (!active) return undefined
    const leave = enterFullFlow()
    let timer: number | undefined
    const onFocus = (e: FocusEvent) => {
      const el = e.target
      if (!(el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement)) return
      // Only the page's own fields: a sheet or the chat opened over it brings its own keyboard handling.
      if (!el.closest('main') || el.closest('[role="dialog"]')) return
      window.clearTimeout(timer)
      timer = window.setTimeout(() => el.scrollIntoView({ block: 'center', behavior: 'smooth' }), CENTRE_DELAY_MS)
    }
    document.addEventListener('focusin', onFocus)
    return () => {
      document.removeEventListener('focusin', onFocus)
      window.clearTimeout(timer)
      leave()
    }
  }, [active])
}

/** The tab bar is hidden only when a full-page flow is open and the keyboard is up. */
export const tabBarHidden = (flow: boolean, keyboard: boolean): boolean => flow && keyboard
