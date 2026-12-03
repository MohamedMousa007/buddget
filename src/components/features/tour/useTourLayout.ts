'use client'

import { useEffect, useState } from 'react'
import type { TargetRect } from './geometry'

export interface TourLayout {
  target: TargetRect | null
  /** Top edge of the topmost open sheet, px from the viewport top. */
  sheetTop: number | null
  vw: number
  vh: number
}

/** A sheet's open animation is framer-driven (no animationend); measure again once it has settled. */
const SETTLE_MS = 320

function measure(targetId: string | null): TourLayout {
  const vw = window.innerWidth
  const vh = window.innerHeight
  // The first one on screen: a target can also sit in a header hidden at this width.
  const el = targetId ? Array.from(document.querySelectorAll<HTMLElement>(`[data-tour-target="${targetId}"]`)).find((e) => e.getClientRects().length > 0) ?? null : null
  const r = el?.getBoundingClientRect()
  const target =
    el && r && r.width > 0 && r.height > 0
      ? { left: r.left, top: r.top, width: r.width, height: r.height, radius: parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0 }
      : null
  const sheets = document.querySelectorAll<HTMLElement>('[role="dialog"][data-modal-layer]')
  const sheet = sheets[sheets.length - 1]
  const sheetTop = sheet ? sheet.getBoundingClientRect().top : null
  return { target, sheetTop: sheetTop !== null && sheetTop > 0 && sheetTop < vh ? sheetTop : null, vw, vh }
}

const same = (a: TourLayout, b: TourLayout) =>
  a.vw === b.vw && a.vh === b.vh && a.sheetTop === b.sheetTop &&
  (a.target === b.target || (!!a.target && !!b.target && (Object.keys(a.target) as (keyof TargetRect)[]).every((k) => a.target![k] === b.target![k])))

/** Where the tour's target and any open sheet sit, kept fresh on resize, scroll, animations and DOM changes. */
export function useTourLayout(targetId: string | null): TourLayout | null {
  const [layout, setLayout] = useState<TourLayout | null>(null)

  useEffect(() => {
    let frame = 0
    let settle: ReturnType<typeof setTimeout> | undefined
    const run = () => {
      frame = 0
      const next = measure(targetId)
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
