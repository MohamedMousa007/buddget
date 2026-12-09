'use client'

import { useSyncExternalStore } from 'react'

const QUERY = '(min-width: 1024px)'

const subscribe = (cb: () => void) => {
  const mq = window.matchMedia(QUERY)
  mq.addEventListener('change', cb)
  return () => mq.removeEventListener('change', cb)
}

/** The desktop layout (sidebar, no bottom bar). The tour's voice practice needs the phone's + button, so it skips there. */
export function useDesktop(): boolean {
  return useSyncExternalStore(subscribe, () => window.matchMedia(QUERY).matches, () => false)
}
