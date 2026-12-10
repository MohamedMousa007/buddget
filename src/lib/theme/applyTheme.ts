import { syncStatusBar } from '@/lib/native/statusBar'

type ThemeSetting = 'dark' | 'light' | 'system'

/** Appearance on the basics screen: the phone's mode the first time, the saved choice once the screen was saved (finding 20). */
export const initialLook = (saved: 'dark' | 'light', savedBefore: boolean, phone: 'dark' | 'light'): 'dark' | 'light' => (savedBefore ? saved : phone)

export function resolveEffective(setting: ThemeSetting): 'dark' | 'light' {
  if (setting === 'system') {
    return typeof window !== 'undefined' && window.matchMedia('(prefers-color-scheme: dark)').matches
      ? 'dark'
      : 'light'
  }
  return setting
}

/**
 * Apply the given theme preference to `<html>`.
 * Adds or removes the `dark` class and keeps a `data-theme` attribute for CSS hooks.
 */
export function applyTheme(setting: ThemeSetting): void {
  if (typeof document === 'undefined') return
  const effective = resolveEffective(setting)
  const root = document.documentElement
  root.classList.toggle('dark', effective === 'dark')
  root.setAttribute('data-theme', effective)
  root.style.colorScheme = effective === 'dark' ? 'dark' : 'light'
  syncStatusBar(effective)
}

/**
 * Inline script source injected in `<head>` to prevent FOUC.
 * Reads the persisted theme from the Zustand store in localStorage.
 * Defaults to 'light' when no preference is stored — light is the product default.
 */
export const THEME_INIT_SCRIPT = `
(function(){
  try {
    var raw = localStorage.getItem('buddget-storage');
    var theme = 'light';
    if (raw) {
      var parsed = JSON.parse(raw);
      var s = parsed && parsed.state && parsed.state.settings;
      if (s && s.theme) theme = s.theme;
    }
    var eff = theme;
    if (theme === 'system') {
      eff = window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    }
    var root = document.documentElement;
    var cl = root.classList;
    if (eff === 'dark') cl.add('dark'); else cl.remove('dark');
    root.setAttribute('data-theme', eff);
    root.style.colorScheme = eff === 'dark' ? 'dark' : 'light';
  } catch(e) {
    // Storage unavailable (private mode, blocked cookies) — fall back to the
    // product default, which is LIGHT.
    var r = document.documentElement;
    r.classList.remove('dark');
    r.setAttribute('data-theme', 'light');
    r.style.colorScheme = 'light';
  }
})();
`
