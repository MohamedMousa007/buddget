import { SystemBars, SystemBarsStyle, registerPlugin } from '@capacitor/core'
import { StatusBar, Style } from '@capacitor/status-bar'
import { getPlatform, isNative } from '@/lib/native/isNative'

type Effective = 'dark' | 'light'

/** Capacitor `Style.Dark` = light icons (for a dark bar); `Style.Light` = dark icons. Colours mirror `--color-brand-bg`. */
export function statusBarFor(effective: Effective): { style: 'DARK' | 'LIGHT'; color: string } {
  return effective === 'dark' ? { style: 'DARK', color: '#0A100F' } : { style: 'LIGHT', color: '#F4F7F6' }
}

const SystemBarBackground = registerPlugin<{ setColor(o: { color: string }): Promise<void> }>('SystemBarBackground')

let forcedDark = 0
let appEffective: Effective | null = null

function applyBar(effective: Effective): void {
  if (!isNative()) return
  const { style, color } = statusBarFor(effective)
  // SystemBars owns the bar appearance on Android (it re-applies it on config change); without this it follows the OS theme.
  SystemBars.setStyle({ style: style === 'DARK' ? SystemBarsStyle.Dark : SystemBarsStyle.Light }).catch(() => {})
  StatusBar.setStyle({ style: style === 'DARK' ? Style.Dark : Style.Light }).catch(() => {})
  if (getPlatform() === 'android') {
    StatusBar.setBackgroundColor({ color }).catch(() => {})
    // Edge-to-edge ignores the call above; the strips show the window background, which only the native plugin can paint.
    SystemBarBackground.setColor({ color }).catch(() => {})
  }
}

function currentAppTheme(): Effective {
  if (appEffective) return appEffective
  if (typeof document === 'undefined') return 'light'
  return document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light'
}

/** Makes the native status bar follow the app theme (not the OS theme). No-op on web. Stays light-content while a forced-dark screen is mounted. */
export function syncStatusBar(effective: Effective): void {
  appEffective = effective
  applyBar(forcedDark > 0 ? 'dark' : effective)
}

/** Pins the bar to dark while an always-dark screen is up; the returned release restores the real app theme once the last holder lets go. */
export function holdDarkStatusBar(): () => void {
  forcedDark++
  applyBar('dark')
  let released = false
  return () => {
    if (released) return
    released = true
    forcedDark--
    if (forcedDark === 0) applyBar(currentAppTheme())
  }
}
