/** The Accounts stop: the tab, the example page, the empty state, a sheet, the saved account, free practice. */
export type AccountsBeat = 'go' | 'arrive' | 'do' | 'sheet' | 'see' | 'free'

export interface AccountsFacts {
  onAccounts: boolean
  /** The example page was shown. */
  arrived: boolean
  free: boolean
  /** A set-up account exists (`isSetUpAccount`: the untracked system Cash never counts). */
  hasAccount: boolean
  sheetOpen: boolean
}

/**
 * Derived from the facts, never stored, so the step is done on the saved record and never on a sheet closing: a sheet
 * closed without saving goes back to the empty state, and a user who already has an account lands on See.
 */
export function accountsBeat({ onAccounts, arrived, free, hasAccount, sheetOpen }: AccountsFacts): AccountsBeat {
  if (free) return 'free'
  if (!onAccounts) return 'go'
  if (sheetOpen) return 'sheet'
  if (hasAccount) return 'see'
  return arrived ? 'do' : 'arrive'
}
