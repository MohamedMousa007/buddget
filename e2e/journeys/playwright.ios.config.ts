import { defineConfig, devices } from '@playwright/test'
import base from './playwright.config'

/**
 * iOS emulation for the ios-*.spec.ts journeys (campaign 2026-11-30, iOS scroll / prefill reports).
 * WebKit with iPhone device descriptors (touch, mobile, Safari UA). The viewports are the app's full screen, because
 * the Capacitor WKWebView has no browser toolbar: iPhone SE 375x667, iPhone 15 393x852.
 * Emulation only: a real iPhone / WKWebView is still required (README-ios.md). Needs `npx playwright install webkit` on the runner.
 * Run: QA_BASE=https://dev.buddget.app npx playwright test -c e2e/journeys/playwright.ios.config.ts
 */
export default defineConfig({
  ...base,
  testMatch: /round4[\\/]ios-.*\.spec\.ts$/, // R8: the bare pattern also caught round2/ios-sms-settings
  outputDir: './test-results-ios',
  reporter: [['list'], ['json', { outputFile: './test-results-ios/results.json' }]],
  workers: 1,
  retries: 0,
  // The base config may point launchOptions at a Chromium binary; WebKit must use its own.
  // R8: in WebKit Playwright's routes do not see requests a service worker makes, so the site's /sw.js answered /api/flags and
  // /api/budget/ai itself and the flag and AI stubs never applied. Blocked here; the app itself never registers it (usePwaUpdate.ts:47).
  use: { ...base.use, launchOptions: {}, serviceWorkers: 'block' },
  projects: [
    { name: 'iphone-se-webkit', use: { ...devices['iPhone SE'], viewport: { width: 375, height: 667 } } },
    { name: 'iphone-15-webkit', use: { ...devices['iPhone 15'], viewport: { width: 393, height: 852 } } },
  ],
})
