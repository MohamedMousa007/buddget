'use client'

import { useEffect, useState } from 'react'
import { offscreen, type TargetRect } from './geometry'

export interface TourLayout {
  target: TargetRect | null
  /** Top edge of the topmost open sheet, px from the viewport top. */
  sheetTop: number | null
  /** Any sheet is open, even one too tall to report a top edge. */
  sheetOpen: boolean
  vw: number
  vh: number
}

/** A sheet's open animation is framer-driven (no animationend); measure again once it has settled. */
const SETTLE_MS = 320

/** The app header under the tour bar: a target beneath it is not really in view. */
const HEADER_CLEAR = 56

// The first one on screen: a target can also sit in a header hidden at this width.
const findTarget = (targetId: string | null) =>
  targetId ? Array.from(document.querySelectorAll<HTMLElement>(`[data-tour-target="${targetId}"]`)).find((e) => e.getClientRects().length > 0) ?? null : null

const inFixedChrome = (el: HTMLElement) => {
  for (let n: HTMLElement | null = el; n && n !== document.body; n = n.parentElement) if (getComputedStyle(n).position === 'fixed') return true
  return false
}

/** Brings a page target that sits under the bars into view, once, before it is ringed. Fixed chrome (tab bar, header) never scrolls. */
function bringIntoView(el: HTMLElement) {
  if (inFixedChrome(el)) return
  const bar = document.querySelector('.tour-bar')?.getBoundingClientRect().bottom ?? 0
  const r = el.getBoundingClientRect()
  if (r.width > 0 && r.height > 0 && offscreen(r, window.innerHeight, bar + HEADER_CLEAR)) el.scrollIntoView({ block: 'center' })
}

function measure(el: HTMLElement | null): TourLayout {
  const vw = window.innerWidth
  const vh = window.innerHeight
  const r = el?.getBoundingClientRect()
  const target =
    el && r && r.width > 0 && r.height > 0
      ? { left: r.left, top: r.top, width: r.width, height: r.height, radius: parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0 }
      : null
  const sheets = document.querySelectorAll<HTMLElement>('[role="dialog"][data-modal-layer]')
  const sheet = sheets[sheets.length - 1]
  const sheetTop = sheet ? sheet.getBoundingClientRect().top : null
  return { target, sheetOpen: !!sheet, sheetTop: sheetTop !== null && sheetTop > 0 && sheetTop < vh ? sheetTop : null, vw, vh }
}

const same = (a: TourLayout, b: TourLayout) =>
  a.vw === b.vw && a.vh === b.vh && a.sheetTop === b.sheetTop && a.sheetOpen === b.sheetOpen &&
  (a.target === b.target || (!!a.target && !!b.target && (Object.keys(a.target) as (keyof TargetRect)[]).every((k) => a.target![k] === b.target![k])))

/** Where the tour's target and any open sheet sit, kept fresh on resize, scroll, animations and DOM changes. */
export function useTourLayout(targetId: string | null): TourLayout | null {
  const [layout, setLayout] = useState<TourLayout | null>(null)

  useEffect(() => {
    let frame = 0
    let settle: ReturnType<typeof setTimeout> | undefined
    let scrolledTo: HTMLElement | null = null
    const run = () => {
      frame = 0
      const el = findTarget(targetId)
      if (el && el !== scrolledTo && !el.closest('[data-modal-layer]')) {
        scrolledTo = el
        bringIntoView(el)
      }
      const next = measure(el)
      setLayout((prev) => (prev && same(prev, next) ? prev : next))
    }
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(run)
      clearTimeout(settle)
      settle = setTimeout(run, SETTLE_MS)
    }
    schedule()
    const onFrame = () => {
      if (!frame) frame = requestAnimationFrame(run)
    }
    window.addEventListener('resize', schedule)
    window.addEventListener('scroll', onFrame, { capture: true, passive: true })
    document.addEventListener('animationend', onFrame, true)
    document.addEventListener('transitionend', onFrame, true)
    const mo = new MutationObserver(schedule)
    mo.observe(document.body, { childList: true, subtree: true })
    return () => {
      cancelAnimationFrame(frame)
      clearTimeout(settle)
      window.removeEventListener('resize', schedule)
      window.removeEventListener('scroll', onFrame, { capture: true })
      document.removeEventListener('animationend', onFrame, true)
      document.removeEventListener('transitionend', onFrame, true)
      mo.disconnect()
    }
  }, [targetId])

  return layout
}
