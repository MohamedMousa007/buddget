import { useFinanceStore } from '@/lib/store/useFinanceStore'
import { closeAccount } from './actions'
import { cascadeSlices, undoMethodCascade } from './methodCascade'

/**
 * Runs a card delete or an account close and returns an Undo that puts back everything it changed: the method, cards it
 * detached, the default it moved, a deleted card's debt rows, the debt goal that went with them and the links cleared
 * on expenses and income. Restored rows get a fresh edit time (the server clears a tombstone only for a newer action).
 * Null when refused: money is still set aside in it (I-14), so nothing changed.
 */
export function removeMethodWithUndo(id: string, mode: 'delete' | 'close'): (() => void) | null {
  const was = cascadeSlices(useFinanceStore.getState())
  const done = mode === 'close' ? closeAccount(id) : useFinanceStore.getState().deletePaymentMethod(id)
  if (!done) return null
  return undoMethodCascade(was, cascadeSlices(useFinanceStore.getState()), id)
}
