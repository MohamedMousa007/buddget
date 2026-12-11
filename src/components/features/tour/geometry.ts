export interface TargetRect {
  left: number
  top: number
  width: number
  height: number
  /** The target's own corner radius, px. */
  radius: number
}

export interface HoleBox {
  left: number
  top: number
  width: number
  height: number
  radius: number
}

/** The 2px outline drawn flush outside the hole. */
const RING = 2
const EDGE = 2
/** A target with square corners still gets a rounded hole. */
const FALLBACK_RADIUS = 12

/**
 * The hole: `pad` px around the target, kept (ring included) inside the viewport. Horizontally it shrinks
 * symmetrically so it stays centred on the target while it still covers it.
 */
export function holeBox(t: TargetRect, pad: number, vw: number, vh: number): HoleBox {
  let l = Math.max(t.left - pad, EDGE + RING)
  let r = Math.min(t.left + t.width + pad, vw - EDGE - RING)
  const c = t.left + t.width / 2
  const half = Math.min(c - l, r - c)
  if (half >= t.width / 2) {
    l = c - half
    r = c + half
  }
  const top = Math.max(t.top - pad, EDGE + RING)
  const bottom = Math.min(t.top + t.height + pad, vh - EDGE - RING)
  const height = Math.max(0, bottom - top)
  return { left: l, top, width: r - l, height, radius: Math.min((t.radius || FALLBACK_RADIUS) + pad, height / 2) }
}

export type BubbleMode = 'auto' | 'fixed' | 'mid' | 'above' | 'below'

export interface BubblePlacement {
  side: 'above' | 'below' | 'mid'
  top?: number
  bottom?: number
  /** At the `fixed` resting place, which also clears the bottom safe area. */
  rest?: boolean
}

const GAP = 16
/** Air between the tour bar and a bubble that had to move down to clear it. */
export const BAR_GAP = 8
const SHEET_GAP = 10
/** Where a `fixed` bubble rests: above the 64px tab bar, plus a gap. */
export const FIXED_BOTTOM = 76

/**
 * Beside the target: above it in the lower half of the screen, below it in the upper half, never over it.
 * An open sheet wins (just above its top edge). `fixed` keeps its resting place unless that would cover the
 * target; `mid` always centres; `above` always sits over the target, keeping what is under it clear.
 */
export function bubblePlacement(o: {
  mode: BubbleMode
  hole: HoleBox | null
  sheetTop: number | null
  vh: number
  bubbleHeight: number
  /** Where the tour bar ends: the bubble never rides above it. */
  minTop?: number
}): BubblePlacement {
  return belowBar(placement(o), o.vh, o.bubbleHeight, o.minTop ?? 0)
}

/** A bubble placed above a tall sheet or a high target would end up under the bar: slide it down to the area below it. */
function belowBar(p: BubblePlacement, vh: number, bubbleHeight: number, minTop: number): BubblePlacement {
  if (p.side === 'above' && !p.rest && p.bottom !== undefined && vh - p.bottom - bubbleHeight < minTop) {
    return { ...p, bottom: Math.max(0, vh - minTop - bubbleHeight) }
  }
  if (p.side === 'below' && p.top !== undefined && p.top < minTop) return { ...p, top: minTop }
  return p
}

/** A sheet never gets shorter than this for the bubble's sake: its form must stay usable. */
const SHEET_MIN = 320

/** The tallest an open sheet may be so its bubble fits between the tour bar and the sheet's top edge; null when it already fits. */
export function sheetMaxHeight(o: {
  vh: number
  barBottom: number
  bubbleHeight: number
  sheetTop: number | null
  /** The cap already applied: a sheet sitting at it clears the bubble only because of it, so releasing it would let the sheet grow back under the bubble. */
  applied?: number | null
}): number | null {
  if (o.sheetTop === null || !o.bubbleHeight || !o.barBottom) return null
  const needTop = o.barBottom + BAR_GAP + o.bubbleHeight + SHEET_GAP
  const atCap = o.applied != null && o.sheetTop <= o.vh - o.applied + 1
  if (o.sheetTop >= needTop && !atCap) return null
  return Math.max(SHEET_MIN, o.vh - needTop)
}

/** The target sits where the bubble and ring would be cut off or hidden behind the bar or the tab bar. */
export function offscreen(r: { top: number; bottom: number }, vh: number, clearTop: number, clearBottom = FIXED_BOTTOM): boolean {
  return r.top < clearTop || r.bottom > vh - clearBottom
}

function placement(o: {
  mode: BubbleMode
  hole: HoleBox | null
  sheetTop: number | null
  vh: number
  bubbleHeight: number
}): BubblePlacement {
  const { mode, hole, sheetTop, vh, bubbleHeight } = o
  if (mode === 'mid') return { side: 'mid' }
  if (mode === 'above' && hole) return { side: 'above', bottom: vh - hole.top + GAP }
  // Under a tall target whose page header carries its own Buddgy (the dimmed tab bar may sit under it). When it does not
  // fit, it rests on the window's bottom edge, over the target's lower end, never back up on the header: going above
  // flipped it between languages, since the longer English bubble missed the room by a few px (device final check).
  if (mode === 'below' && hole) {
    const top = hole.top + hole.height + GAP
    return top + bubbleHeight <= vh - GAP ? { side: 'below', top } : { side: 'below', bottom: GAP, rest: true }
  }
  if (mode === 'fixed') {
    const restTop = vh - FIXED_BOTTOM - bubbleHeight
    const covers = hole && restTop < hole.top + hole.height && vh - FIXED_BOTTOM > hole.top
    if (!covers) return { side: 'above', bottom: FIXED_BOTTOM, rest: true }
  } else if (sheetTop !== null) {
    return { side: 'above', bottom: vh - sheetTop + SHEET_GAP }
  }
  if (!hole) return { side: 'mid' }
  return hole.top + hole.height / 2 > vh / 2
    ? { side: 'above', bottom: vh - hole.top + GAP }
    : { side: 'below', top: hole.top + hole.height + GAP }
}
