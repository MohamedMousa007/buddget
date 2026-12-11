'use client'

import type { HoleBox } from './geometry'

/**
 * Dims the whole screen evenly and leaves a pulsing hole over the target. A beat without a target on screen gets the same
 * dim without the ring; `dim={false}` is for the example pages, which stay as they are. Over an open sheet the sheet's own scrim dims the page, so only the ring is drawn.
 * `block` catches every tap (a blocking beat over a sheet stays clear, the sheet's scrim already dims).
 */
export function TourSpotlight({ hole, dim = true, sheetOpen = false, block = false }: { hole: HoleBox | null; dim?: boolean; sheetOpen?: boolean; /** A modal beat (the pause question): the screen under it takes no taps, over a sheet too. */ block?: boolean }) {
  if (block) return <div aria-hidden data-tour-dim data-block="" data-over-sheet={sheetOpen ? '' : undefined} className="tour-dim" />
  if (!hole || hole.height <= 0 || hole.width <= 0) return dim && !sheetOpen ? <div aria-hidden data-tour-dim className="tour-dim" /> : null
  return (
    <div
      aria-hidden
      data-tour-hole
      data-over-sheet={sheetOpen ? '' : undefined}
      className="tour-hole"
      style={{ left: hole.left, top: hole.top, width: hole.width, height: hole.height, borderRadius: hole.radius }}
    />
  )
}
