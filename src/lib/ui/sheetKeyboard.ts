/**
 * Keyboard geometry for bottom sheets (ModalShell).
 *
 * iOS WKWebView and mobile Safari overlay the keyboard: the layout viewport keeps its height and only
 * `visualViewport` shrinks, so the part of a `bottom: 0` panel hidden behind the keyboard is what lies
 * below the visual viewport. Android resizes the WebView itself (adjustResize + Capacitor SystemBars IME
 * padding), so the two viewports match and this reads 0 there.
 */
export function visualKeyboardInset(innerHeight: number, vvHeight: number, vvOffsetTop: number): number {
  return Math.max(0, innerHeight - vvHeight - vvOffsetTop)
}

/** A window this much shorter than its tallest height at the same width means the Android keyboard is up. */
export const ANDROID_SHRINK_PX = 120

export function isViewportShrunk(baseHeight: number, innerHeight: number): boolean {
  return baseHeight - innerHeight > ANDROID_SHRINK_PX
}

/**
 * Whether the sheet is in its keyboard state (`data-keyboard-open`). A focused field alone is not enough on
 * Android: back closes the keyboard but leaves the focus. A mouse-driven narrow desktop window has no keyboard.
 */
export function isSheetKeyboardUp(s: {
  desktop: boolean
  bottomInset: number
  textEntryFocused: boolean
  touchPrimary: boolean
  viewportShrunk: boolean
}): boolean {
  return !s.desktop && (s.bottomInset > 0 || (s.textEntryFocused && s.touchPrimary && s.viewportShrunk))
}
