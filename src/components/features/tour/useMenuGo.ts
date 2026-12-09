'use client'

import { useEffect } from 'react'
import { useTourSession } from '@/lib/onboarding/tourSession'
import { usePresentTarget } from './usePresentTarget'

/** While `active`, the profile menu opens by itself and the ring goes on its `row`; with the menu closed, on the avatar that opens it. It closes when the beat leaves. */
export function useMenuGo(row: string, active: boolean): string | null {
  const setMenuOpen = useTourSession((s) => s.setMenuOpen)
  const closeMenu = useTourSession((s) => s.closeMenu)
  useEffect(() => {
    if (!active) return
    setMenuOpen(true)
    return closeMenu
  }, [active, setMenuOpen, closeMenu])
  return usePresentTarget(active ? [row, 'profile-avatar'] : [])
}
