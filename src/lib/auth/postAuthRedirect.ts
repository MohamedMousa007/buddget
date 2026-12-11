import { withTrailingSlash } from '@/lib/navigation/navigate'
import { isIOS, isNative } from '@/lib/native/isNative'
import { resetViewport, waitForKeyboardClose } from '@/lib/native/iosViewportReset'

/** A same-site path or '/'. Browsers read `\` as `/` and drop tabs and newlines, so `/\\evil.com` and `/\t/evil.com` leave the site. */
export function safeInternalPath(path: string | null | undefined): string {
  if (!path || !path.startsWith('/') || path.startsWith('//') || /[\\\u0000-\u001f]/.test(path)) return '/'
  return path
}

const NATIVE_NAV_GUARD_MS = 5000
let lastNativeNavAt = 0

/** Test hook: forget the last native navigation. */
export function resetNativeNavGuard(): void {
  lastNativeNavAt = 0
}

/**
 * Navigate to a top-level route after a successful auth action.
 *
 * Native (Capacitor) ships a Next static export with NO server: `router.replace`
 * + `router.refresh` can leave `usePathname()` desynced from the rendered route,
 * so the root-layout AppShell computes the wrong bare/chrome state and the user
 * lands on the dashboard with no header/tabs. A hard `location.assign` loads the
 * destination's static HTML fresh — layout, page, and pathname stay consistent,
 * and the session is restored from localStorage on reload. Web keeps the smooth
 * client-side replace.
 */
export function navigateAfterAuth(
  router: { replace: (href: string) => void },
  rawTarget: string,
): void {
  const target = safeInternalPath(rawTarget)
  if (isNative()) {
    // A second hard load while the first is in flight cancels it and iOS shows "This page couldn't load".
    const now = Date.now()
    if (now - lastNativeNavAt < NATIVE_NAV_GUARD_MS) return
    lastNativeNavAt = now
    const href = withTrailingSlash(target)
    if (isIOS() && document.activeElement instanceof HTMLElement && document.activeElement !== document.body) {
      const closed = waitForKeyboardClose(window.visualViewport)
      resetViewport()
      void closed.then(() => { resetViewport(); window.location.assign(href) })
      return
    }
    window.location.assign(href)
    return
  }
  router.replace(target)
}
