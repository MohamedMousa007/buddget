'use client'

import { useEffect, useRef, useState, type ReactNode, type RefObject } from 'react'
import { useKeyboardOpen } from '@/hooks/useKeyboardOpen'

/**
 * How much of the layout viewport the keyboard covers. iOS shrinks only the visual viewport, so a sticky `bottom` sits
 * behind the keyboard unless it is lifted by this much (iOS round 9: the rent page's Continue). Android resizes the
 * window, so this is 0 there.
 */
export const coveredBelow = (layoutHeight: number, vvHeight: number, vvOffsetTop: number): number =>
  Math.max(0, Math.round(layoutHeight - vvHeight - vvOffsetTop))

/** How far to scroll so a focused field's bottom clears the footer's top (iOS round 10: Continue sat over the amount). */
export const overlapBy = (fieldBottom: number, visibleBottom: number, footerHeight: number, gap = 8): number =>
  Math.max(0, Math.ceil(fieldBottom - (visibleBottom - footerHeight - gap)))

function useCoveredBelow(on: boolean, footer: RefObject<HTMLDivElement | null>): number {
  const [covered, setCovered] = useState(0)
  useEffect(() => {
    const vv = window.visualViewport
    // Off, the stale value is ignored by the caller; opening again reads afresh.
    if (!on || !vv) return
    let frame = 0
    const read = () => {
      setCovered(coveredBelow(window.innerHeight, vv.height, vv.offsetTop))
      cancelAnimationFrame(frame)
      // Once the footer has moved, the focused field is brought out from under it.
      frame = requestAnimationFrame(() => {
        const field = document.activeElement
        if (!(field instanceof HTMLElement) || !footer.current || footer.current.contains(field)) return
        const by = overlapBy(field.getBoundingClientRect().bottom, vv.offsetTop + vv.height, footer.current.offsetHeight)
        if (by > 0) window.scrollBy(0, by)
      })
    }
    read()
    vv.addEventListener('resize', read)
    vv.addEventListener('scroll', read)
    return () => {
      cancelAnimationFrame(frame)
      vv.removeEventListener('resize', read)
      vv.removeEventListener('scroll', read)
    }
  }, [on])
  return covered
}

/**
 * The page's primary action, held at the bottom of the window: above the tab bar normally, and flush with the keyboard's
 * top while the keyboard is up and the tab bar has stepped aside. Same sticky footer as the plan review (`PlanFlow`), with
 * the keyboard case added.
 */
export function KeyboardFooter({ children, tabBar = true }: { children: ReactNode; /** False on a page with no tab bar to clear. */ tabBar?: boolean }) {
  const keyboard = useKeyboardOpen()
  const ref = useRef<HTMLDivElement>(null)
  const covered = useCoveredBelow(keyboard, ref)
  const bottom = keyboard || !tabBar ? 'bottom-[env(safe-area-inset-bottom,0px)]' : 'bottom-[calc(4.5rem+env(safe-area-inset-bottom,0px))]'
  return (
    <div
      ref={ref}
      data-keyboard-footer={keyboard ? 'up' : 'down'}
      style={keyboard && covered > 0 ? { bottom: covered } : undefined}
      className={`sticky ${bottom} z-10 -mx-4 flex flex-col gap-2 bg-[var(--color-brand-bg)] px-4 pb-3 pt-2 lg:bottom-4`}
    >
      {children}
    </div>
  )
}
