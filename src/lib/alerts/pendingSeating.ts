import { create } from 'zustand'

/**
 * Pending rows on a money screen never move what is already there. The rows present when the page first paints sit in
 * its top slot; a row that arrives later (a fetch or a sync landing) goes in the late slot below the lists, so a tap
 * can never land on a row that just slid under the finger. Each row is in exactly one slot.
 */
export type PendingSlot = 'top' | 'late'

/** The row keys of `keys` that belong in `slot`. Before the page has seated its rows, everything is top. */
export function keysForSlot(keys: readonly string[], seated: ReadonlySet<string> | null, slot: PendingSlot): string[] {
  return keys.filter((k) => ((seated === null || seated.has(k)) ? 'top' : 'late') === slot)
}

interface SeatingState {
  /** Keys shown at first paint of the current visit; null while no page has seated. */
  seated: ReadonlySet<string> | null
  seat: (keys: readonly string[]) => void
  clear: () => void
}

export const usePendingSeating = create<SeatingState>((set) => ({
  seated: null,
  seat: (keys) => set({ seated: new Set(keys) }),
  clear: () => set({ seated: null }),
}))
