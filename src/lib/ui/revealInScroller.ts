export interface VBox { top: number; bottom: number }

/** How far to scroll a container (positive = down) so `field` sits inside `scroller` with `margin` to spare. */
export function revealDelta(field: VBox, scroller: VBox, margin: number): number {
  const minTop = scroller.top + margin
  const maxBottom = scroller.bottom - margin
  if (field.bottom - field.top >= maxBottom - minTop) return field.top - minTop
  if (field.top < minTop) return field.top - minTop
  if (field.bottom > maxBottom) return field.bottom - maxBottom
  return 0
}

function scrollParent(el: HTMLElement, stop: HTMLElement): HTMLElement | null {
  for (let p = el.parentElement; p && p !== stop.parentElement; p = p.parentElement) {
    const oy = getComputedStyle(p).overflowY
    if ((oy === 'auto' || oy === 'scroll') && p.scrollHeight > p.clientHeight) return p
  }
  return null
}

/** Scroll the sheet's own scroller so the focused field is visible above the keyboard. */
export function revealFocusedField(panel: HTMLElement, margin = 16): void {
  const el = document.activeElement
  if (!(el instanceof HTMLElement) || !panel.contains(el)) return
  const scroller = scrollParent(el, panel)
  if (!scroller) return
  const delta = revealDelta(el.getBoundingClientRect(), scroller.getBoundingClientRect(), margin)
  if (delta) scroller.scrollTop += delta
}
