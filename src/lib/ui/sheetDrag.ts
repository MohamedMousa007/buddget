/** How far (px) or fast (px/s) a sheet must be pulled down by its handle to ask to close. */
export const SHEET_CLOSE_PULL_PX = 72
export const SHEET_CLOSE_PULL_VELOCITY = 450
/** Long enough for the owner's state change to land, well inside the 260 ms exit. */
export const SHEET_STILL_OPEN_CHECK_MS = 120

/**
 * The release of a sheet dragged down by its handle. The drag has no lower bound, so the panel stays wherever the
 * finger let go. A pull that does not close the sheet (too short, a dismiss guard opened "Save your changes?", or
 * the owner kept it open) must bring the panel back to rest, or the open sheet sits off screen behind its own dimmed
 * backdrop and nothing on the page can be tapped.
 */
export function releaseSheetDrag(
  pull: { offsetY: number; velocityY: number },
  io: {
    /** Runs the sheet's dismiss path; false when nothing was asked to close (guard handled it, open grace). */
    requestClose: () => boolean
    isOpen: () => boolean
    snapBack: () => void
    later: (fn: () => void, ms: number) => void
  },
): void {
  const pulled = pull.offsetY > SHEET_CLOSE_PULL_PX || pull.velocityY > SHEET_CLOSE_PULL_VELOCITY
  if (!pulled || !io.requestClose()) {
    io.snapBack()
    return
  }
  io.later(() => {
    if (io.isOpen()) io.snapBack()
  }, SHEET_STILL_OPEN_CHECK_MS)
}
