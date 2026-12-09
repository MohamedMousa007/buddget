import { SystemBars, SystemBarsStyle } from '@capacitor/core'
import { StatusBar, Style } from '@capacitor/status-bar'
import { getPlatform, isNative } from '@/lib/native/isNative'

type Effective = 'dark' | 'light'

/** Capacitor `Style.Dark` = light icons (for a dark bar); `Style.Light` = dark icons. Colours mirror `--color-brand-bg`. */
export function statusBarFor(effective: Effective): { style: 'DARK' | 'LIGHT'; color: string } {
  return effective === 'dark' ? { style: 'DARK', color: '#0A100F' } : { style: 'LIGHT', color: '#F4F7F6' }
}

/** Makes the native status bar follow the app theme (not the OS theme). No-op on web. */
export function syncStatusBar(effective: Effective): void {
  if (!isNative()) return
  const { style, color } = statusBarFor(effective)
  // SystemBars owns the bar appearance on Android (it re-applies it on config change); without this it follows the OS theme.
  SystemBars.setStyle({ style: style === 'DARK' ? SystemBarsStyle.Dark : SystemBarsStyle.Light }).catch(() => {})
  StatusBar.setStyle({ style: style === 'DARK' ? Style.Dark : Style.Light }).catch(() => {})
  if (getPlatform() === 'android') StatusBar.setBackgroundColor({ color }).catch(() => {})
}
