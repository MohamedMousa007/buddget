// Static audit of the prototype's source. Run: node validation/static-audit.mjs
// Per file under engine/ and intake/: lines of code, anything that would make output depend on time, randomness,
// network, environment, locale or time zone, and any sign of a call to a language model. Comments are removed first
// (they say "no clock, no randomness" and "the model" in plain words), strings and regular expressions are not.
import { readFileSync, readdirSync } from 'node:fs'
import { dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const SIM = `${dirname(fileURLToPath(import.meta.url))}/..`
const DIRS = ['engine', 'intake']

const HAZARDS = [
  ['Math.random', /\bMath\.random\b/],
  ['Date.now', /\bDate\.now\b/],
  ['new Date()', /\bnew\s+Date\(\s*\)/],
  ['Date.parse or Date()', /\bDate\.parse\b|(?<!new\s)(?<![.\w])Date\(\s*\)/],
  ['performance.now', /\bperformance\.now\b/],
  ['fetch', /\bfetch\s*\(/],
  ['XMLHttpRequest', /\bXMLHttpRequest\b/],
  ['WebSocket or EventSource', /\b(WebSocket|EventSource)\b/],
  ['import( )', /\bimport\s*\(/],
  ['require(', /\brequire\s*\(/],
  ['process.* or env', /\bprocess\.|\bglobalThis\b|\bDeno\./],
  ['node: or network import', /from\s+['"](node:|https?:|http|https|net|dns|child_process|fs|os)/],
  ['crypto random', /\bcrypto\.(getRandomValues|randomUUID|randomBytes)\b/],
  ['local-time Date getters', /\.(getFullYear|getMonth|getDate|getDay|getHours|getMinutes|getTimezoneOffset)\s*\(/],
  ['locale APIs (toLocale*, Intl, localeCompare)', /\.toLocale\w*\s*\(|\bIntl\.|\.localeCompare\s*\(/],
  ['browser state (window, document, navigator, storage)', /\b(window|document|navigator)\.|\b(localStorage|sessionStorage)\b/],
]
// Words that would show a call to a language model, in code (not comments).
const MODEL = /\b(anthropic|openai|gemini|gpt-?\d|claude|llm|chat\.completions|messages\.create|generateContent|createCompletion)\b|api\.(openai|anthropic)\.com/i

/** Source without comments; line breaks are kept so line counts stay honest. Strings and regex literals are copied as they are. */
function stripComments(src) {
  let out = ''
  let i = 0
  let prev = ''
  while (i < src.length) {
    const c = src[i]
    const n = src[i + 1]
    if (c === '/' && n === '/') { while (i < src.length && src[i] !== '\n') i++; continue }
    if (c === '/' && n === '*') { i += 2; while (i < src.length && !(src[i] === '*' && src[i + 1] === '/')) { if (src[i] === '\n') out += '\n'; i++ } i += 2; continue }
    if (c === '"' || c === "'" || c === '`') {
      const q = c
      out += c; i++
      while (i < src.length && src[i] !== q) {
        if (src[i] === '\\') { out += src[i++] }
        // Template literal substitutions are code, but comments inside them are not a concern here.
        out += src[i++]
      }
      out += src[i++] ?? ''
      prev = q
      continue
    }
    if (c === '/' && /[=(,:;!&|?{}[\n+\-*%<>~^]|^$/.test(prev || '\n') ) {
      // regex literal
      out += c; i++
      let inClass = false
      while (i < src.length && (src[i] !== '/' || inClass)) {
        if (src[i] === '\\') out += src[i++]
        else if (src[i] === '[') inClass = true
        else if (src[i] === ']') inClass = false
        out += src[i++]
      }
      out += src[i++] ?? ''
      prev = '/'
      continue
    }
    out += c
    if (!/\s/.test(c)) prev = c
    i++
  }
  return out
}

const rows = []
for (const d of DIRS) {
  for (const f of readdirSync(`${SIM}/${d}`).filter((x) => x.endsWith('.js') || x.endsWith('.mjs')).sort()) {
    const raw = readFileSync(`${SIM}/${d}/${f}`, 'utf8')
    const code = stripComments(raw)
    const loc = code.split('\n').filter((l) => l.trim()).length
    const hits = {}
    for (const [name, re] of HAZARDS) {
      const found = [...code.matchAll(new RegExp(re.source, `${re.flags.replace('g', '')}g`))]
      if (found.length) hits[name] = { count: found.length, lines: [...new Set(found.map((m) => code.slice(0, m.index).split('\n').length))].slice(0, 4) }
    }
    const model = [...code.matchAll(new RegExp(MODEL.source, 'gi'))].map((m) => m[0])
    const imports = [...code.matchAll(/from\s+['"]([^'"]+)['"]/g)].map((m) => m[1]).filter((p) => !p.startsWith('.'))
    const commentMentions = [...raw.matchAll(new RegExp(MODEL.source, 'gi'))].length - model.length
    rows.push({ file: `${d}/${f}`, loc, hits, model, imports, commentMentions })
  }
}

const pad = (s, n) => String(s).padEnd(n)
console.log(`${pad('file', 24)}${pad('lines', 7)}${pad('hazards', 9)}${pad('model call', 12)}detail`)
for (const r of rows) {
  const total = Object.values(r.hits).reduce((a, b) => a + b.count, 0)
  const detail = [...Object.entries(r.hits).map(([k, v]) => `${k} x${v.count} (line ${v.lines.join(', ')})`), ...(r.imports.length ? [`external imports: ${r.imports.join(', ')}`] : []), ...(r.commentMentions ? [`${r.commentMentions} model word(s) in comments only`] : [])].join('; ')
  console.log(`${pad(r.file, 24)}${pad(r.loc, 7)}${pad(total, 9)}${pad(r.model.length ? `YES (${r.model.join(', ')})` : 'no', 12)}${detail}`)
}
const sum = (f) => rows.reduce((s, r) => s + f(r), 0)
const byHazard = {}
for (const r of rows) for (const [k, v] of Object.entries(r.hits)) byHazard[k] = (byHazard[k] ?? 0) + v.count
console.log(`${pad('TOTAL', 24)}${pad(sum((r) => r.loc), 7)}${pad(sum((r) => Object.values(r.hits).reduce((a, b) => a + b.count, 0)), 9)}${pad(sum((r) => r.model.length) ? 'YES' : 'no', 12)}${rows.length} files`)
console.log(`by hazard: ${Object.keys(byHazard).length ? Object.entries(byHazard).map(([k, v]) => `${k} x${v}`).join('; ') : 'none'}`)
console.log(`files that call a language model: ${rows.filter((r) => r.model.length).map((r) => r.file).join(', ') || 'none'}`)
console.log(`external (non-relative) imports: ${[...new Set(rows.flatMap((r) => r.imports))].join(', ') || 'none'}`)
