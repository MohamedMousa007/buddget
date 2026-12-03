import { registerBackGuard } from './backGuard'

/** Whether a bottom-nav item is shut while the tour keeps the user on one tab. Nothing is locked without `lockedExcept`. */
export function isNavLocked(href: string | null, lockedExcept: string | undefined): boolean {
  return lockedExcept !== undefined && href !== lockedExcept
}

/**
 * While the nav is locked, back leaves the practice the same way its pill does. Sheets opened later register after
 * this guard, so back still closes them first.
 */
export function lockBack(onBack: () => void): () => void {
  return registerBackGuard(() => {
    onBack()
    return true
  })
}
