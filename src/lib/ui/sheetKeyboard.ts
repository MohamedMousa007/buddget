/**
 * Android rounds `innerHeight` to a whole px while `visualViewport.height` keeps the fraction (783 vs 782.93 at a
 * 2.8125 dpr), which read as a 0.07px keyboard and kept every sheet in its keyboard state with none up (Samsung
 * final check). A real keyboard or accessory bar is tens of px.
 */
export const SUBPIXEL_NOISE_PX = 1

/**
 * Keyboard geometry for bottom sheets (ModalShell).
 *
 * iOS WKWebView and mobile Safari overlay the keyboard: the layout viewport keeps its height and only
 * `visualViewport` shrinks, so the part of a `bottom: 0` panel hidden behind the keyboard is what lies
 * below the visual viewport. Android resizes the WebView itself (adjustResize + Capacitor SystemBars IME
 * padding), so the two viewports match and this reads 0 there (sub-pixel rounding included).
 */
export function visualKeyboardInset(innerHeight: number, vvHeight: number, vvOffsetTop: number): number {
  const inset = innerHeight - vvHeight - vvOffsetTop
  return inset < SUBPIXEL_NOISE_PX ? 0 : inset
}

/**
 * iOS 26 draws the up/down/Done accessory bar as a floating pill (about 57pt with its gap) above the
 * keyboard. It is not part of the web view's visual viewport, so the panel's bottom edge, and the pinned
 * primary button, land underneath it. Before iOS 26 the bar is attached to the keyboard and already inside
 * the inset; on iPad (hardware keyboard shows only a small shortcut bar) no allowance is made.
 */
export const IOS_ACCESSORY_BAR_PX = 57
export const FLOATING_ACCESSORY_MIN_IOS = 26

export function iosAccessoryAllowance(keyboardInset: number, iosMajor: number | null | undefined, iPad: boolean): number {
  return keyboardInset > 0 && !iPad && iosMajor != null && iosMajor >= FLOATING_ACCESSORY_MIN_IOS ? IOS_ACCESSORY_BAR_PX : 0
}

/**
 * How far a sheet rises: the keyboard, plus the iOS 26 accessory bar while the keyboard is up or a field is focused. The
 * bar also shows alone (hardware keyboard), covering the pinned CTA with nothing else covered (iOS round 13).
 */
export function sheetKeyboardLift(keyboardInset: number, textEntryFocused: boolean, iosMajor: number | null | undefined, iPad: boolean): number {
  return keyboardInset + iosAccessoryAllowance(textEntryFocused ? Math.max(keyboardInset, 1) : keyboardInset, iosMajor, iPad)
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

export function isIPad(): boolean {
  return /iPad/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
}
