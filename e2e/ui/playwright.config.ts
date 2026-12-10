import { existsSync } from 'node:fs'
import { defineConfig, devices } from '@playwright/test'

const chrome = process.env.QA_CHROME ?? (existsSync('/opt/pw-browsers/chromium') ? '/opt/pw-browsers/chromium' : undefined)
const launchOptions = chrome ? { executablePath: chrome } : {}

// Every browser run targets dev.buddget.app (CLAUDE.md "Test on dev"). Set before the journeys fixtures read it, so they
// sign in with an API session cookie (never a typed password) and treat the run as hosted.
process.env.QA_BASE ??= 'https://dev.buddget.app'

/** Playwright specs under e2e/ui (the .mjs scripts here run with node). Run: npx playwright test -c e2e/ui/playwright.config.ts */
export default defineConfig({
  testDir: '.',
  testMatch: '*.spec.ts',
  outputDir: './test-results',
  timeout: 180_000,
  expect: { timeout: 20_000 },
  workers: 1,
  retries: Number(process.env.QA_RETRIES ?? 0),
  reporter: [['line']],
  use: {
    baseURL: process.env.QA_BASE,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    locale: 'en-US',
    timezoneId: 'Africa/Cairo',
    launchOptions,
  },
  projects: [
    { name: 'iphone-393', use: { ...devices['Desktop Chrome'], viewport: { width: 393, height: 852 }, hasTouch: true, launchOptions } },
    { name: 'android-360', use: { ...devices['Desktop Chrome'], viewport: { width: 360, height: 800 }, isMobile: true, hasTouch: true, launchOptions } },
  ],
})
