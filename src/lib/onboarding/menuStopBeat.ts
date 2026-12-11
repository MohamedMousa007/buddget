/** A stop reached from the profile menu (Income, Subscriptions): the menu row, the example page, the empty state, a sheet, the result. */
export type MenuStopBeat = 'go' | 'arrive' | 'do' | 'sheet' | 'see' | 'none'

export interface MenuStopFacts {
  onPage: boolean
  /** The example page was shown. */
  arrived: boolean
  hasRecord: boolean
  sheetOpen: boolean
  /** The user said they have none (income: no fixed payday). */
  saidNone?: boolean
}

/** Derived, never stored: a closed sheet goes back to the empty state, a saved record lands on See and beats `none`. */
export function menuStopBeat({ onPage, arrived, hasRecord, sheetOpen, saidNone = false }: MenuStopFacts): MenuStopBeat {
  if (!onPage) return 'go'
  if (sheetOpen) return 'sheet'
  if (hasRecord) return 'see'
  if (saidNone) return 'none'
  return arrived ? 'do' : 'arrive'
}
