import type { CapacitorConfig } from '@capacitor/cli'

/**
 * Capacitor 8 config for the buddget native app.
 *
 * Web layer is built as a static export from Next.js (`out/`) and shipped
 * inside the iOS/Android binaries. All API calls (`/api/*`) are made via
 * `NEXT_PUBLIC_API_BASE_URL` to the deployed origin (e.g. https://buddget.app).
 *
 * Run after pulling: `npx cap add android` / `npx cap add ios`
 * — see `docs/CAPACITOR_BOOTSTRAP.md`.
 */
const config: CapacitorConfig = {
  appId: 'app.buddget',
  appName: 'buddget',
  webDir: 'out',
  server: {
    /** allowNavigation lets the WebView talk to the production API origin. */
    allowNavigation: ['buddget.app', '*.buddget.app'],
    androidScheme: 'https',
    iosScheme: 'https',
  },
  android: {
    allowMixedContent: false,
    /**
     * No `captureInput`: it hands every field a bare BaseInputConnection (CapacitorWebView.onCreateInputConnection)
     * that never fills EditorInfo, so the keyboard saw plain text everywhere and `inputMode="decimal"` amount fields
     * opened QWERTY on Android.
     */
    minWebViewVersion: 111,
    /** Off unless explicitly requested (`CAP_WEBVIEW_DEBUG=1 npx cap sync`): a bare sync must never ship a remotely inspectable WebView. */
    webContentsDebuggingEnabled: process.env.CAP_WEBVIEW_DEBUG === '1',
  },
  ios: {
    /**
     * `never` = WKWebView does NOT auto-inset for the safe area. The web layer
     * owns all inset handling via CSS `env(safe-area-inset-*)`, so this avoids
     * double-counting (the giant top gap) and the dynamic-inset scroll jitter
     * that `always`/`automatic` cause. Single source of truth = CSS.
     */
    contentInset: 'never',
    scrollEnabled: true,
  },
  plugins: {
    SplashScreen: {
      launchShowDuration: 1500,
      launchAutoHide: true,
      backgroundColor: '#0A100F',
      androidSplashResourceName: 'splash',
      androidScaleType: 'CENTER_CROP',
      showSpinner: false,
      splashFullScreen: true,
      splashImmersive: true,
    },
    // The cap sync hook of @capgo/capacitor-social-login writes this into its gradle.properties. No Facebook sign-in:
    // leaving the Facebook SDK out also drops the AD_ID / ACCESS_ADSERVICES_* permissions it merges into the Android manifest.
    SocialLogin: {
      providers: { facebook: false },
    },
    // Without this the Android SystemBars plugin defaults to the OS theme on cold start, before JS can run.
    // The app's viewport is `viewport-fit=cover`; saying so up front stops the plugin padding the first layout and
    // dropping the padding after page load, which left the header under the status bar on some cold starts.
    // Insets: `SafeAreaPadding.kt` pads the window natively, so the plugin's own handling is off.
    SystemBars: { style: 'LIGHT', insetsHandling: 'disable' },
    // Product default theme is light; the JS layer re-syncs to the stored theme on boot (src/lib/native/statusBar.ts).
    StatusBar: {
      style: 'LIGHT',
      backgroundColor: '#F4F7F6',
    },
    PushNotifications: {
      presentationOptions: ['badge', 'sound', 'alert'],
    },
    LocalNotifications: {
      smallIcon: 'ic_stat_buddget',
      iconColor: '#12B0A0',
    },
    Camera: {
      androidScaleType: 'CENTER_CROP',
    },
    BiometricAuth: {
      // Reason / fallback strings handled per-call from the JS layer.
    },
  },
}

export default config
