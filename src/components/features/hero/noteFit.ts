/**
 * How many leading parts of the band's note stay on its one line. All of them when they fit; otherwise as many as fit
 * beside the "+N" chip (`chip` includes its leading margin), possibly none.
 */
export function visibleCount(widths: number[], gap: number, chip: number, available: number): number {
  const fits = (w: number) => w <= available + 0.5
  let used = 0
  const ends = widths.map((w, i) => (used += w + (i ? gap : 0)))
  if (!ends.length || fits(ends[ends.length - 1])) return widths.length
  let n = 0
  while (n < widths.length - 1 && fits(ends[n] + chip)) n++
  return n
}

/** Calls `run` whenever any of the elements changes size; returns the stop. */
export function watchSizes(elements: (Element | null)[], run: () => void): () => void {
  if (typeof ResizeObserver === 'undefined') return () => {}
  const watch = new ResizeObserver(run)
  for (const el of elements) if (el) watch.observe(el)
  return () => watch.disconnect()
}
