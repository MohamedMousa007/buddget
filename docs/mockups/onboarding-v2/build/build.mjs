// Bundles the prototype into one self-contained file (../index.html): compiled app CSS + shell + every screen.
// Run from the repo root:  node docs/mockups/onboarding-v2/build/build.mjs
// It recompiles app.css first so any Tailwind class used in a screen exists.
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..');
const repo = join(root, '../../..');
const cli = join(repo, '../../../.ds-sync/node_modules/@tailwindcss/cli/dist/index.mjs');

execFileSync('node', [cli, '-i', join(here, 'mockup-entry.css'), '-o', join(root, 'app.css'), '--minify'], { stdio: 'inherit', cwd: repo });

const read = (p) => readFileSync(join(root, p), 'utf8');
const screens = readdirSync(join(root, 'screens')).filter((f) => f.endsWith('.html')).sort()
  .map((f) => `<!-- ${f} -->\n${read('screens/' + f)}`).join('\n');

const css = read('app.css').replace(/@import url\([^)]*\);/, '');
const html = read('src/shell.html')
  .replace('/*APP_CSS*/', () => css)
  .replace('/*SHELL_CSS*/', () => read('src/shell.css'))
  .replace('/*KIT_CSS*/', () => read('src/kit.css'))
  .replace('/*KIT_DATA*/', () => read('src/kit-data.js'))
  .replace('<!--SCREENS-->', () => screens)
  .replace('/*PARTIALS_JS*/', () => read('src/partials.js'))
  .replace('/*SHELL_JS*/', () => read('src/shell.js'));

writeFileSync(join(root, 'index.html'), html);
console.log('built index.html', (html.length / 1024).toFixed(0) + ' KB,', screens.match(/<section class="scr/g)?.length ?? 0, 'screens');
