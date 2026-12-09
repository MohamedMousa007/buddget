import { existsSync } from 'node:fs'
import { defineConfig, devices } from '@playwright/test'

// QA_CHROME, else the cloud image's installed Chromium, else Playwright's own download.
const chrome = process.env.QA_CHROME ?? (existsSync('/opt/pw-browsers/chromium') ? '/opt/pw-browsers/chromium' : undefined)
const launchOptions = chrome ? { executablePath: chrome } : {}

/** S8d performance harness against a PRODUCTION build: :3100 (never `next dev`) or a hosted build through QA_BASE (dev.buddget.app). Serial, one worker, no retries. */
export default defineConfig({
  testDir: './specs',
  outputDir: './out/pw',
  timeout: 900_000,
  workers: 1,
  retries: 0,
  fullyParallel: false,
  reporter: [['list']],
  use: {
    baseURL: process.env.QA_BASE ?? 'http://localhost:3100',
    bypassCSP: true,
    locale: 'en-US',
    timezoneId: 'Africa/Cairo',
    launchOptions,
    actionTimeout: 60_000,
    navigationTimeout: 120_000,
  },
  projects: [{ name: 'mobile', use: { ...devices['Desktop Chrome'], viewport: { width: 390, height: 844 }, hasTouch: true, launchOptions } }],
})
