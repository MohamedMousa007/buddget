'use client'

import type { ReactNode } from 'react'
import { useKeyboardOpen } from '@/hooks/useKeyboardOpen'

/**
 * The page's primary action, held at the bottom of the window: above the tab bar normally, and flush with the window's
 * bottom (which is the keyboard's top) while the keyboard is up and the tab bar has stepped aside. Same sticky footer as
 * the plan review (`PlanFlow`), with the keyboard case added.
 */
export function KeyboardFooter({ children }: { children: ReactNode }) {
  const keyboard = useKeyboardOpen()
  const bottom = keyboard ? 'bottom-[env(safe-area-inset-bottom,0px)]' : 'bottom-[calc(4.5rem+env(safe-area-inset-bottom,0px))]'
  return (
    <div data-keyboard-footer={keyboard ? 'up' : 'down'} className={`sticky ${bottom} z-10 -mx-4 flex flex-col gap-2 bg-[var(--color-brand-bg)] px-4 pb-3 pt-2 lg:bottom-4`}>
      {children}
    </div>
  )
}
