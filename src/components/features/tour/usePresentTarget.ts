'use client'

import { useEffect, useState } from 'react'

/** The first of `ids` (in order) whose `data-tour-target` is on the page, kept fresh as the DOM changes. */
export function usePresentTarget(ids: readonly string[]): string | null {
  const key = ids.join('|')
  const [found, setFound] = useState<string | null>(null)
  useEffect(() => {
    const list = key.split('|')
    const check = () => setFound(list.find((id) => document.querySelector(`[data-tour-target="${id}"]`)) ?? null)
    check()
    const mo = new MutationObserver(check)
    mo.observe(document.body, { childList: true, subtree: true })
    return () => mo.disconnect()
  }, [key])
  return found
}
