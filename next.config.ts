import type { NextConfig } from 'next'
import path from 'path'

/**
 * Capacitor static-export mode: when `CAPACITOR=true` is set in the build env
 * we emit a static HTML bundle to `out/` for the iOS/Android shells. Server
 * features (route handlers, server actions, headers, middleware) are inert in
 * that build — the native app talks to the deployed API origin via
 * `NEXT_PUBLIC_API_BASE_URL` (see `src/lib/apiBase.ts`).
 */
const IS_CAPACITOR = process.env.CAPACITOR === 'true'

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  /** Prefer this app’s root when another lockfile exists higher on disk (Vercel/local). */
  outputFileTracingRoot: path.join(process.cwd()),
  ...(IS_CAPACITOR
    ? {
        output: 'export' as const,
        trailingSlash: true,
        images: { unoptimized: true },
        skipTrailingSlashRedirect: true,
        // Uploaded to Sentry and stripped from the bundle by scripts/capacitor-build.mjs.
        productionBrowserSourceMaps: true,
      }
    : {}),
  // `next dev --webpack` (cloud QA): writes under e2e/ (the synthetic-user ledger, reports) must not rebuild the app
  // mid page load, which hung journeys on "Loading..." with a ChunkLoadError.
  webpack: (config, { dev }) => {
    const ignored = config.watchOptions?.ignored
    if (dev && ignored instanceof RegExp) {
      config.watchOptions = { ...config.watchOptions, ignored: new RegExp(`(?:${ignored.source})|[\\\\/]e2e[\\\\/]`) }
    }
    return config
  },
  headers: async () => [
    {
      // Apple AutoFill fetches this extension-less file and (with nosniff)
      // requires Content-Type: application/json. Vercel would otherwise serve
      // it as octet-stream and the association would fail to validate.
      source: '/.well-known/apple-app-site-association',
      headers: [{ key: 'Content-Type', value: 'application/json' }],
    },
    {
      // The worker script must never be served stale, or a bad worker could outlive its fix.
      source: '/sw.js',
      headers: [{ key: 'Cache-Control', value: 'no-cache, no-store, must-revalidate' }],
    },
    {
      source: '/(.*)',
      headers: [
        { key: 'X-Content-Type-Options', value: 'nosniff' },
        { key: 'X-Frame-Options', value: 'DENY' },
        {
          key: 'Strict-Transport-Security',
          value: 'max-age=63072000; includeSubDomains; preload',
        },
        { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
        {
          key: 'Permissions-Policy',
          value: 'camera=(), microphone=(self), geolocation=(), interest-cohort=()',
        },
        { key: 'X-DNS-Prefetch-Control', value: 'on' },
      ],
    },
  ],
}

export default nextConfig
