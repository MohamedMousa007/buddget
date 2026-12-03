'use client'

import { useEffect } from 'react'
import { useTourSession } from '@/lib/onboarding/tourSession'
import { usePresentTarget } from './usePresentTarget'

/** While `active`, the profile menu opens by itself and the ring goes on its `row`; with the menu closed, on the avatar that opens it. */
export function useMenuGo(row: string, active: boolean): string | null {
  const setMenuOpen = useTourSession((s) => s.setMenuOpen)
  useEffect(() => {
    if (!active) return
    setMenuOpen(true)
    return () => setMenuOpen(false)
  }, [active, setMenuOpen])
  return usePresentTarget(active ? [row, 'profile-avatar'] : [])
}
