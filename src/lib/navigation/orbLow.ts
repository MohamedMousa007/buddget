import { useEffect, useSyncExternalStore } from 'react'

/**
 * A screen whose controls reach down to where the Buddgy orb usually rests (the no-plan Budget tab: the chooser's
 * Blank, Template and Copy row). While one is mounted the orb rests at its lowest spot, just above the tab bar, where
 * the shell keeps the page's bottom clear of it (AppShell's bottom clearance), so it never sits over a control.
 */
let depth = 0
const listeners = new Set<() => void>()
const notify = () => listeners.forEach((l) => l())

const subscribe = (cb: () => void) => {
  listeners.add(cb)
  return () => { listeners.delete(cb) }
}

export const orbLowActive = () => depth > 0

export function useOrbLow(): boolean {
  return useSyncExternalStore(subscribe, orbLowActive, () => false)
}

/** Asks the orb to rest at its lowest spot while the calling screen is mounted. */
export function useOrbLowMarker(active = true): void {
  useEffect(() => {
    if (!active) return undefined
    depth += 1
    notify()
    return () => {
      depth -= 1
      notify()
    }
  }, [active])
}
