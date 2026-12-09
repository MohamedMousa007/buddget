'use client'

import type { HoleBox } from './geometry'

/**
 * Dims the whole screen evenly and leaves a pulsing hole over the target. A beat without a target on screen gets the same
 * dim without the ring; `dim={false}` is for the example pages, which stay as they are.
 */
export function TourSpotlight({ hole, dim = true }: { hole: HoleBox | null; dim?: boolean }) {
  if (!hole || hole.height <= 0 || hole.width <= 0) return dim ? <div aria-hidden data-tour-dim className="tour-dim" /> : null
  return (
    <div
      aria-hidden
      data-tour-hole
      className="tour-hole"
      style={{ left: hole.left, top: hole.top, width: hole.width, height: hole.height, borderRadius: hole.radius }}
    />
  )
}
