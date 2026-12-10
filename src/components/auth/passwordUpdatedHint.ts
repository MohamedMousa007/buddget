const KEY = 'bdg-pw-updated'

/** Changes with every full page load, so it tells the page that set the hint apart from the next one. */
const thisLoad = () => String(performance.timeOrigin)

/** Set just before a full reload that follows a password reset, so the next page can say it worked. */
export function setPasswordUpdatedHint(): void {
  try { sessionStorage.setItem(KEY, thisLoad()) } catch { /* private mode: the message is skipped, the password is still changed */ }
}

/**
 * True once, on a later page load; clears it. The page that set the hint keeps it: signing back in can re-mount the
 * reader there, and a note shown on a page that is about to unload is never seen.
 */
export function takePasswordUpdatedHint(): boolean {
  try {
    const setBy = sessionStorage.getItem(KEY)
    if (setBy === null || setBy === thisLoad()) return false
    sessionStorage.removeItem(KEY)
    return true
  } catch { return false }
}
