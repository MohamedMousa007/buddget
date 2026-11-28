import { create } from 'zustand'
import type { PendingConfirmation } from '@/hooks/useSmsConfirmations'

/**
 * How many held bank messages wait on the user. The held-messages host (mounted once in the shell) owns the fetch and
 * publishes the number here, so the Flow row and the Inbox read it without each fetching the same rows again.
 * Held top-ups ("Where did the money come from?") are published apart: they are answered on Accounts, never in the
 * held-messages sheet, whose Confirm would book them as income.
 */
interface PendingSmsState {
  held: number
  /** When the oldest held message arrived (ms), or null. */
  heldSince: number | null
  setHeld: (held: number, since?: number | null) => void
  topUps: PendingConfirmation[]
  setTopUps: (topUps: PendingConfirmation[]) => void
  /** An answered top-up leaves at once, before the next fetch. */
  dropTopUp: (id: string) => void
}

export const usePendingSmsStore = create<PendingSmsState>((set) => ({
  held: 0,
  heldSince: null,
  setHeld: (held, since = null) => set((s) => (s.held === held && s.heldSince === since ? s : { held, heldSince: since })),
  topUps: [],
  setTopUps: (topUps) => set({ topUps }),
  dropTopUp: (id) => set((s) => ({ topUps: s.topUps.filter((t) => t.id !== id) })),
}))
