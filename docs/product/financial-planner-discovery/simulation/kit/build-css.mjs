// Compiles kit/app.css: the app's own stylesheet (src/app/globals.css from origin/main, with its tailwind.config.ts) plus
// every Tailwind utility used in the app's src AND in this prototype, so the screens can use the components' real class
// strings. Same pipeline as the onboarding v5 mockup (docs/mockups/onboarding-journey-v5/build/mockup-entry.css on
// claude/buddget-onboarding-redesign-99c340): Geist + IBM Plex Sans Arabic, the fonts next/font injects in the app.
// Run from anywhere:  node docs/product/financial-planner-discovery/simulation/kit/build-css.mjs
// It reads origin/main (git archive into node_modules/.cache, so `tailwindcss` and `tw-animate-css` resolve), never
// the worktree's src, which can lag main.
import { execFileSync, execSync } from 'node:child_process'
import { mkdirSync, rmSync, writeFileSync, readFileSync, statSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const kit = dirname(fileURLToPath(import.meta.url))
const sim = join(kit, '..')
const repo = execSync('git rev-parse --show-toplevel', { cwd: kit }).toString().trim()
// The Tailwind v4 CLI lives in the main checkout's .ds-sync (gitignored), as for .design-sync and the onboarding mockup.
const main = execSync('git rev-parse --path-format=absolute --git-common-dir', { cwd: kit }).toString().trim().replace(/\/\.git$/, '')
const cli = join(main, '.ds-sync/node_modules/@tailwindcss/cli/dist/index.mjs')
const ref = process.env.REF ?? 'origin/main'
const work = join(repo, 'node_modules/.cache/buddget-planner-css')
rmSync(work, { recursive: true, force: true })
mkdirSync(work, { recursive: true })
execSync(`git archive ${ref} src tailwind.config.ts | tar -x -C "${work}"`, { cwd: repo })
const sha = execSync(`git rev-parse --short ${ref}`, { cwd: repo }).toString().trim()
// kit/real.js builds its class strings from shared pieces, so the scanner cannot read them whole: list them inline.
const { REAL } = await import('./real.js')
const inline = [...new Set(Object.values(REAL).flatMap((v) => v.split(/\s+/)).filter(Boolean))].join(' ')
// Each string must already be what the app's tailwind-merge makes of it (no two classes fighting for one property).
const { twMerge } = await import(join(repo, 'node_modules/tailwind-merge/dist/bundle-mjs.mjs'))
const fights = Object.entries(REAL).filter(([, v]) => twMerge(v).split(' ').length !== v.split(' ').length).map(([k]) => k)
if (fights.length) throw new Error(`kit/real.js: classes that tailwind-merge would drop in ${fights.join(', ')}`)

writeFileSync(join(work, 'entry.css'), `/* The font @import must stay first. */
@import url('https://fonts.googleapis.com/css2?family=Geist:wght@300..800&family=IBM+Plex+Sans+Arabic:wght@300;400;500;600;700&display=swap');
@import "./src/app/globals.css";
@source "./src";
@source "${sim}/screens";
@source "${sim}/kit/partials.js";
@source inline("${inline.replaceAll('"', '\\"')}");
@source "${sim}/ui.js";
@source "${sim}/view.js";
body { --font-geist: 'Geist'; --font-sans-ar: 'IBM Plex Sans Arabic'; }
`)
const out = join(kit, 'app.css')
execFileSync('node', [cli, '-i', join(work, 'entry.css'), '-o', out, '--minify'], { stdio: 'inherit', cwd: work })
writeFileSync(out, `/* Compiled from ${ref} ${sha} by kit/build-css.mjs. Do not edit. */\n${readFileSync(out, 'utf8')}`)
rmSync(work, { recursive: true, force: true })
console.log(`kit/app.css ${(statSync(out).size / 1024).toFixed(0)} KB from ${ref} ${sha}`)
