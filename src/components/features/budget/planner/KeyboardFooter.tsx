'use client'

import { useEffect, useRef, useState, type ReactNode, type RefObject } from 'react'
import { useKeyboardOpen } from '@/hooks/useKeyboardOpen'
import { useIosMajor } from '@/lib/native/iosVersion'
import { iosAccessoryAllowance, isIPad } from '@/lib/ui/sheetKeyboard'

/**
 * How much of the layout viewport the keyboard covers. iOS shrinks only the visual viewport, so a sticky `bottom` sits
 * behind the keyboard unless it is lifted by this much (iOS round 9: the rent page's Continue). Android resizes the
 * window, so this is 0 there.
 */
export const coveredBelow = (layoutHeight: number, vvHeight: number, vvOffsetTop: number): number =>
  Math.max(0, Math.round(layoutHeight - vvHeight - vvOffsetTop))

/**
 * What the footer has to rise by while a field is focused: the keyboard, plus the floating accessory bar iOS 26 draws above
 * it. The bar also shows alone (hardware keyboard), so it is counted even when nothing else is covered.
 */
export const footerLift = (covered: number, iosMajor: number | null | undefined, iPad: boolean): number =>
  covered + iosAccessoryAllowance(Math.max(covered, 1), iosMajor, iPad)

/** How far to scroll so a focused field's bottom clears the footer's top (iOS round 10: Continue sat over the amount). */
export const overlapBy = (fieldBottom: number, visibleBottom: number, footerHeight: number, gap = 8): number =>
  Math.max(0, Math.ceil(fieldBottom - (visibleBottom - footerHeight - gap)))

/**
 * How far to scroll so the focused field's whole answer block (the rent amount and its due-day row) clears the footer,
 * never so far that the field itself leaves the top of what is visible (iOS round 10: Continue sat over the due-day row).
 */
export const clearBlockBy = (blockBottom: number, fieldTop: number, visibleTop: number, visibleBottom: number, footerHeight: number, gap = 8): number =>
  Math.min(overlapBy(blockBottom, visibleBottom, footerHeight, gap), Math.max(0, Math.floor(fieldTop - visibleTop - gap)))

/** Whether a press inside the footer keeps the text field focused: with the keyboard up, on anything but a field of its own. */
export const keepsFocus = (keyboard: boolean, target: Pick<Element, 'closest'>): boolean =>
  keyboard && !target.closest('input,textarea,select,[contenteditable]')

function useCoveredBelow(on: boolean, footer: RefObject<HTMLDivElement | null>): number {
  const [covered, setCovered] = useState(0)
  const iosMajor = useIosMajor()
  useEffect(() => {
    const vv = window.visualViewport
    // Off, the stale value is ignored by the caller; opening again reads afresh.
    if (!on || !vv) return
    let frame = 0
    const read = () => {
      const below = coveredBelow(window.innerHeight, vv.height, vv.offsetTop)
      const lift = footerLift(below, iosMajor, isIPad())
      setCovered(lift)
      cancelAnimationFrame(frame)
      // Once the footer has moved, the focused field is brought out from under it.
      frame = requestAnimationFrame(() => {
        const field = document.activeElement
        if (!(field instanceof HTMLElement) || !footer.current || footer.current.contains(field)) return
        const block = field.closest('[data-keyboard-block]') ?? field
        const by = clearBlockBy(block.getBoundingClientRect().bottom, field.getBoundingClientRect().top, vv.offsetTop, vv.offsetTop + vv.height - (lift - below), footer.current.offsetHeight)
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
  }, [on, iosMajor, footer])
  return covered
}

/**
 * The page's primary action, held at the bottom of the window: above the tab bar normally, and flush with the keyboard's
 * top while the keyboard is up and the tab bar has stepped aside. Same sticky footer as the plan review (`PlanFlow`), with
 * the keyboard case added.
 */
export function KeyboardFooter({ children, tabBar = true, keepFocus = true }: {
  children: ReactNode
  /** False on a page with no tab bar to clear. */
  tabBar?: boolean
  /** False where Continue stays on the page and shows results the keyboard would cover (DescribeBox). */
  keepFocus?: boolean
}) {
  const keyboard = useKeyboardOpen()
  const ref = useRef<HTMLDivElement>(null)
  const covered = useCoveredBelow(keyboard, ref)
  const onBar = !keyboard && tabBar
  // On the tab bar (h-16) itself, so no strip of the page shows between them; pb-5 keeps the button where it was and clear of the raised + button.
  const bottom = onBar ? 'bottom-[calc(4rem+env(safe-area-inset-bottom,0px))]' : 'bottom-[env(safe-area-inset-bottom,0px)]'
  return (
    <div
      ref={ref}
      data-keyboard-footer={keyboard ? 'up' : 'down'}
      // The first tap on Continue with the keyboard up must not only close the keyboard: the field keeps focus, so the
      // footer does not jump from under the finger before the click (rent page, Android round 5).
      onMouseDown={(e) => { if (keepFocus && keepsFocus(keyboard, e.target as Element)) e.preventDefault() }}
      style={keyboard && covered > 0 ? { bottom: covered } : undefined}
      className={`sticky ${bottom} z-10 -mx-4 flex flex-col gap-2 bg-[var(--color-brand-bg)] px-4 ${onBar ? 'pb-5' : 'pb-3'} pt-2 lg:bottom-4`}
    >
      {children}
    </div>
  )
}
