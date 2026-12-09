'use client'

import type { HoleBox } from './geometry'

/** Dims the whole screen evenly and leaves a pulsing hole over the target. Nothing renders without a target on screen. */
export function TourSpotlight({ hole }: { hole: HoleBox | null }) {
  if (!hole || hole.height <= 0 || hole.width <= 0) return null
  return (
    <div
      aria-hidden
      data-tour-hole
      className="tour-hole"
      style={{ left: hole.left, top: hole.top, width: hole.width, height: hole.height, borderRadius: hole.radius }}
    />
  )
}
