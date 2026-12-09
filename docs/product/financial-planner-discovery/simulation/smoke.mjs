// The page's own test, in Node: renders every screen for every person at every step and version, then drives the
// page with a seeded random walk built only from the controls actually on screen.
//   node docs/product/financial-planner-discovery/simulation/smoke.mjs        (STEPS=3000 per person by default)
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { SCREENS, renderPhone, renderLab, renderNav, announce } from './view.js'
import { initialState, finishedState, reduce, actionFrom, tellOf, HANDLED, SCREEN_IDS, STATE_VIEWS, JOURNEY } from './state.js'
import { compute, manualPlan, queueOf, freshOf, fullPlan, leftOf, personaAnswer, rankOrder, personOf, fitsOf } from './model.js'
import { flowOf, isAmountScreen, opensSheet } from './screens/question.js'
import { estimateFor } from './engine/policy.js'
import { recordKindOf } from './screens/records.js'
import { topicsFor, explain } from './engine/explain.js'
import { fmt } from './engine/money.js'
import { dayY, STR, setLang, MISSING, headline, t as tr } from './copy.js'
import { questionForm, savesOnTap } from './screens/fields.js'
import { buildPlan } from './engine/plan.js'
import { SNAPSHOT } from './data/snapshot.js'
import { OTHER_CURRENCIES } from './places.js'
import { PEOPLE, APP_PEOPLE } from './demo-people.js'
import { SCENARIOS } from './engine/allocate.js'
import { realize } from './kit/real.js'

const T00 = Date.now()
const here = new URL('.', import.meta.url)
const read = (f) => readFileSync(new URL(f, here), 'utf8')
// Walk length per person. Kept short so the whole run stays well under a minute; the rare paths are scripted below.
const STEPS = Number(process.env.STEPS ?? 120)
// A hard limit, so the run can never hang: past it the test fails and says so.
const DEADLINE = Date.now() + Number(process.env.DEADLINE_S ?? 55) * 1000
const inTime = (where) => { if (Date.now() > DEADLINE) assert.fail(`smoke ran past its time limit at ${where}`) }

// ---------- static checks on the source ----------
// One helper writes every control: no raw button, input, select or data-act outside ui.js.
const sources = ['view.js', 'lab.js', 'places.js', 'state.js', 'model.js', 'copy.js', 'app.js', ...readdirSync(new URL('screens/', here)).map((f) => `screens/${f}`)]
for (const f of sources) assert.ok(!/<button|<input|<select|<textarea|data-act=/.test(read(f)), `${f}: writes a control without the ui.js helpers`)
// A11y 1 and 17: app.js keeps the page language and direction; a main landmark with a skip link; one live region outside the phone.
assert.ok(/document\.documentElement\.lang = state\.lang/.test(read('app.js')) && /document\.documentElement\.dir =/.test(read('app.js')), 'app.js sets the page language and direction')
assert.ok(/<a class="skip" href="#main"/.test(read('index.html')) && /<main [^>]*id="main"[^>]*>\s*<div id="phone">/.test(read('index.html')), 'a main landmark around the phone, with a skip link')
assert.ok(/<div id="live"[^>]*role="status" aria-live="polite"/.test(read('index.html')) && read('index.html').indexOf('id="live"') > read('index.html').indexOf('id="phone"'), 'one live region, outside the phone')
assert.ok(/<div class="wrap" lang="en" dir="ltr">/.test(read('index.html')), 'the reviewer parts are pinned to English')
// Tokens only: no colour literal in any rule outside the :root token blocks.
const css = read('styles.css').replace(/\/\*[\s\S]*?\*\//g, '')
const outside = css.replace(/:root[^{]*\{[^{}]*\}/g, '')
assert.ok(!/#[0-9a-fA-F]{3,8}\b|rgba?\(|hsla?\(/.test(outside), 'index.html: a colour literal outside the :root tokens')
// Right to left ready: logical properties only, no left or right in a rule.
assert.ok(!/(^|[;{\s])(left|right|margin-left|margin-right|padding-left|padding-right|border-left|border-right)\s*:|text-align:\s*(left|right)|float:\s*(left|right)/.test(css), 'index.html: a physical left or right in a rule')
// One catalogue: no English sentence written inline in the screens, the phone frame or the helpers.
for (const f of ['view.js', 'ui.js', ...readdirSync(new URL('screens/', here)).map((x) => `screens/${x}`)]) {
  const code = read(f).replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '').replace(/^import .*$/gm, '')
  const hit = code.match(/'[A-Z][a-z]+ [a-z][^']*'|>[A-Z][a-z]+ [a-z][^<$]*</)
  assert.ok(!hit, `${f}: English written inline instead of in copy.js: ${hit?.[0]}`)
}
for (const [k, v] of Object.entries(STR)) assert.ok(!/[<&]/.test(v), `copy.js ${k}: markup in a catalogue string`)

const preUsed = [] // actions driven directly in the checks before the walk

// Each person is run in these currencies and places: the sweep (in part), the walk (in turn) and the checks below.
const COMBOS = [{ cur: null, country: null }, { cur: 'USD', country: 'SA' }, { cur: 'KWD', country: 'DE' }, { cur: 'EGP', country: 'DE' }, { cur: 'USD', country: 'EG' }, { cur: 'KWD', country: 'SA' }]

// ---------- what every render must satisfy ----------
// The page is painted with the app's own classes (kit/real.js over the screens' hooks). No browser here, so every class a
// painted phone carries must have a rule in the app's compiled CSS, the onboarding kit or the frame glue: a class
// Tailwind never generated, or a hook with no entry, fails here instead of rendering unstyled.
const CSS_CLASSES = new Set([...['kit/app.css', 'kit/kit.css', 'styles.css'].map(read).join('').matchAll(/\.((?:\\[^\s]|[\w-])+)/g)].map((m) => m[1].replace(/\\(.)/g, '$1')))
const NO_RULE = new Set(['group/button', 'group/badge', 'appbar', 'known-sheet', 'test-sheet', 'pick-sheet', 'tell-sheet', 'answers-sheet', 'grip', 'goal-confetti', 'cheer']) // markers app.js finds, not styles
let painted = 0
function paintCheck(phone, tag) {
  painted++
  for (const [, cls] of realize(phone).matchAll(/ class="([^"]*)"/g)) for (const tk of cls.split(/\s+/)) if (tk && !CSS_CLASSES.has(tk) && !NO_RULE.has(tk)) assert.fail(`${tag}: class "${tk}" has no rule in kit/app.css, kit/kit.css or styles.css`)
}

const BANNED = /obligation|\btier|sinking|allocat|waterfall|amortis|liquidity|provenance|snapshot/i
const unescape = (s) => s.replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&')
const attrsOf = (s) => Object.fromEntries([...s.matchAll(/([\w-]+)="([^"]*)"/g)].map(([, k, v]) => [k, unescape(v)]))
const text = (html) => html.replace(/<[^>]*>/g, ' ')
let renders = 0
const seenActs = new Set()
const demoOff = new Map()

function controls(html, where) {
  const out = []
  // Three patterns, because an <input> has no closing tag: buttons with their content, selects with their options, inputs.
  const found = [
    ...[...html.matchAll(/<button\b([^>]*)>([\s\S]*?)<\/button>/g)].map((m) => ({ tag: 'button', raw: m[1], inner: m[2], at: m.index })),
    ...[...html.matchAll(/<select\b([^>]*)>([\s\S]*?)<\/select>/g)].map((m) => ({ tag: 'select', raw: m[1], inner: m[2], at: m.index })),
    ...[...html.matchAll(/<input\b([^>]*)>/g)].map((m) => ({ tag: 'input', raw: m[1], inner: '', at: m.index })),
    ...[...html.matchAll(/<textarea\b([^>]*)>/g)].map((m) => ({ tag: 'textarea', raw: m[1], inner: '', at: m.index })),
  ].sort((x, y) => x.at - y.at)
  for (const { tag, raw, inner } of found) {
    const a = attrsOf(raw)
    if (!a['data-act']) {
      assert.ok(tag === 'button' && /\sdisabled\b/.test(raw) && /not part of this demo/.test(inner), `${where}: a ${tag} with no action that is not tagged and disabled`)
      const label = text(inner).replace('not part of this demo', '').trim()
      demoOff.set(label, (demoOff.get(label) ?? 0) + 1)
      continue
    }
    seenActs.add(a['data-act'])
    assert.ok(HANDLED.has(a['data-act']), `${where}: data-act "${a['data-act']}" has no handler`)
    const data = {}
    for (const [k, v] of Object.entries(a)) if (k.startsWith('data-')) data[k.slice(5)] = v
    const options = tag === 'select' ? [...inner.matchAll(/<option value="([^"]*)"/g)].map((x) => unescape(x[1])) : null
    out.push({ tag, data, options, exempt: a['aria-pressed'] === 'true' || a['aria-expanded'] === 'true' || 'aria-current' in a, where })
  }
  return out
}

function checkPage(state, tag) {
  const phone = renderPhone(state)
  const lab = renderLab(state)
  const nav = renderNav(state)
  renders++
  for (const [part, html] of [['phone', phone], ['lab', lab], ['nav', nav]]) {
    // Messages are built only on failure: building them on every render was most of the run time.
    if (/undefined|NaN|\bnull\b|\[object Object\]/.test(html)) assert.fail(`${tag} ${part}: a broken value reached the page: ${html.match(/.{0,60}(undefined|NaN|\bnull\b|\[object Object\]).{0,40}/)?.[0]}`)
    assert.ok(!/<!--/.test(html), `${tag} ${part}: an HTML comment`)
  }
  { const raw = text(phone).match(/(?<![\w.])(housing|utilities|food|transport|family|health|education|household|leisure|subscriptions|giving|debts)\.[a-z_]+\b/); if (raw) assert.fail(`${tag}: a raw category key reached the page: ${text(phone).slice(Math.max(0, raw.index - 120), raw.index + 40).replace(/\s+/g, ' ')}`) }
  if (BANNED.test(phone)) assert.fail(`${tag}: a word the interface does not use: ${phone.match(new RegExp(`.{0,40}(${BANNED.source}).{0,30}`, 'i'))?.[0]}`)
  const words = text(phone)
  // D44: the word is never used in the app's text (say "debt" or name the thing).
  if (/\bloans?\b/i.test(words)) assert.fail(`${tag}: "loan" in the page: ${words.match(/.{0,40}\bloans?\b.{0,20}/i)?.[0]}`)
  if (words.includes('!')) assert.fail(`${tag}: an exclamation mark: ${words.match(/.{0,40}!.{0,20}/)?.[0]}`)
  if (/\d{4}-\d{2}-\d{2}/.test(words)) assert.fail(`${tag}: a YYYY-MM-DD date a person would read: ${words.match(/.{0,40}\d{4}-\d{2}-\d{2}.{0,20}/)?.[0]}`)
  // Where no local prices are held and the plan is not in pounds, Egyptian things appear only from the person's records.
  // The currency sheets list every currency there is, Egypt's included; they are not the plan speaking. Nor is the
  // tester's Test menu (its plan-currency chips): this check reached it only once the sheet split stopped cutting the
  // sheet at its first inner "sheet-" class.
  if ((compute(state).plan.n.market.pack !== 'approved' || compute(state).plan.n.market.noLocalPrices) && !(state.sheet === 'pick' && ['cur', 'plancur', 'country', 'provider'].includes(state.pick?.kind)) && state.sheet !== 'test') {
    if (compute(state).plan.cur !== 'EGP') {
      const own = JSON.stringify([compute(state).profile, compute(state).app]).toLowerCase() // the person's own records
      for (const w of ['EGP', "gam'eya", 'cheque', 'trust receipt']) if (words.toLowerCase().includes(w.toLowerCase()) && !own.includes(w.toLowerCase())) assert.fail(`${tag}: "${w}" shown for a place with no local prices: ${words.match(new RegExp(`.{0,50}${w}.{0,30}`, 'i'))?.[0]}`)
    }
  }
  const heads = [...phone.split(/<div class="sheet/)[0].matchAll(/<div class="label">([^<]*)</g)].map((m) => m[1].trim().toLowerCase())
  if (new Set(heads).size !== heads.length) assert.fail(`${tag}: a section heading repeats: ${heads.join(' | ')}`)
  const ids = [...`${nav}${phone}${lab}`.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1])
  if (new Set(ids).size !== ids.length) assert.fail(`${tag}: two elements share an id: ${ids.filter((x, i) => ids.indexOf(x) !== i).join(', ')} (sheet ${state.sheet})`)
  const [screen, sheet = ''] = phone.split(/<div class="sheet/)
  if (/Step \d+ of \d+/.test(words)) assert.fail(`${tag}: a step count shown to the person`)
  if (/\p{Extended_Pictographic}/u.test(words)) assert.fail(`${tag}: an emoji in the page: ${words.match(/.{0,20}\p{Extended_Pictographic}.{0,20}/u)?.[0]}`)
  // One primary action per screen; none only while the screen is waiting for a choice and says so. The question flow
  // (document 25) has at most one: a tile or a record's sheet answers by itself.
  if (state.screen === 'questions') questionRules(state, phone, tag)
  else assert.equal((screen.match(/class="btn primary"/g) ?? []).length, /class="fine wait"/.test(screen) ? 0 : 1, `${tag}: a screen needs exactly one primary button`)
  assert.ok((sheet.match(/class="btn primary"/g) ?? []).length <= 1, `${tag}: a sheet has more than one primary button`)
  assert.ok(SCREEN_IDS.has(state.screen), `${tag}: unknown screen ${state.screen}`)
  const a = compute(state).plan.alloc
  assert.equal(a.lines.reduce((s, l) => s + l.funded, 0) + a.undistributed + a.free, a.income, `${tag}: funded + held + not assigned is not the income`)
  if (state.screen === 'manual') { const m = manualPlan(state).plan.alloc; assert.equal(m.lines.reduce((s, l) => s + l.funded, 0) + m.undistributed + m.free, m.income, `${tag}: manual plan does not add up`) }
  if (phone.includes('data-drag=')) seenActs.add('rankMove') // a dragged row becomes rankMove in app.js
  if (renders % 20 === 1) paintCheck(phone, tag)
  a11y(phone, tag)
  return [...controls(nav, 'nav'), ...controls(phone, 'phone'), ...controls(lab, 'lab')]
}

/** Document 25 on every question-flow page: one primary at most, one quiet text action at most, every other control
 * an answer (tile, segment, picker, amount's currency) or an icon; the old meta-actions never as pills; the estimate only
 * on amount screens; no record-indirection text. Back and Skip live in the top bar, outside the screen. */
let qPages = 0
// The first page also holds the mic, the checklist's fold and rows, and the found cards' pickers and Ignore.
const OPENER_OK = /^(icon-tap mic|icon-tap mic on|tap fold-b|ledger-row|btn ghost tiny)$/
const QUIET_OK = /^(tile|tile on|tile none-tile|picker-row|icon-tap|icon-tap tell-b|seg-b|seg-b on|seg-b dense|seg-b dense on|btn ghost tiny unit-b|btn helper)$/
function questionRules(state, phone, tag) {
  qPages++
  const body = phone.split('<div class="screen"')[1].split(/<div class="test-fab"|<div class="sheet/)[0]
  const view = flowOf({ s: state, ...compute(state) }).view
  // The text box and its mic live on the first page only, never on a question page.
  if (view !== 'opener' && /data-act="(tellMic|tellText)"/.test(body)) assert.fail(`${tag}: the text box or the mic on a question page`)
  let primary = 0, quiet = 0
  for (const [, attrs, inner] of body.matchAll(/<button\b([^>]*)>([\s\S]*?)<\/button>/g)) {
    const cls = (attrs.match(/class="([^"]*)"/)?.[1] ?? '').replace(/\s+/g, ' ').trim()
    if (cls === 'btn primary') primary++
    else if (cls === 'btn quiet') quiet++
    else if (!QUIET_OK.test(cls) && !(view === 'opener' && OPENER_OK.test(cls))) assert.fail(`${tag}: a question-screen control that is neither an answer, the primary nor the quiet action: "${cls}" ${text(inner).trim()}`)
  }
  assert.ok(primary <= 1, `${tag}: ${primary} primary buttons on a question screen`)
  assert.ok(quiet <= 1, `${tag}: ${quiet} quiet text actions on a question screen`)
  for (const [, attrs, inner] of phone.matchAll(/<button\b([^>]*)>([\s\S]*?)<\/button>/g)) {
    if (/class="[^"]*\bpill\b/.test(attrs) && /^\s*(None|Not sure|Later)\s*$/.test(text(inner))) assert.fail(`${tag}: a ${text(inner).trim()} pill`)
    if (/data-act="qNone"/.test(attrs)) assert.ok(/class="tile/.test(attrs), `${tag}: None is not an answer tile`)
    if (/data-act="qUnsure"/.test(attrs)) assert.ok(/class="btn quiet"/.test(attrs) && (state.lang !== 'en' || /^Not sure\? I'll use about [A-Z]{3} [\d,.]+ for now$/.test(text(inner).trim())), `${tag}: Not sure is not the estimate link: ${text(inner).trim()}`)
  }
  if (/data-act="qLater"/.test(body)) assert.fail(`${tag}: Skip inside the screen, not the top bar`)
  if (/This belongs to a record/.test(phone)) assert.fail(`${tag}: the record-indirection text`)
  const c = { s: state, ...compute(state) }
  const f = flowOf(c)
  if (f.view === 'question') {
    const has = body.includes('data-act="qUnsure"')
    // Buddgy's estimate on every amount screen where policy has one (estimateFor), and nowhere else.
    if (isAmountScreen(f.q)) assert.equal(has, Boolean(estimateFor(f.q, c.profile, c.plan)), `${tag}: amount screen ${f.q.id}: the estimate link and the policy disagree`)
    if (f.q.fields.some((x) => x.kind === 'choice')) assert.ok(!has, `${tag}: choice screen ${f.q.id} offers an estimate`)
  }
  if (f.view !== 'enough' && f.view !== 'end' && f.q?.id !== 'debts.rank') assert.ok(!/data-act="go" data-to="(plan|rank)"/.test(body), `${tag}: Build my plan before the topic-end screen`)
}

/** The WCAG 2.1 AA audit's checks that can be read from the rendered phone (items 1, 4, 6, 8, 10, 12, 13 and 17). */
const norm = (x) => unescape(x).toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim()
let a11yPages = 0
let appPages = 0
function a11y(phone, tag) {
  a11yPages++
  // 4: one live region, outside the phone; nothing in the phone re-creates one. 8: groups of pressed buttons, no radiogroup.
  if (/role="(status|radiogroup|radio)"|aria-live/.test(phone)) assert.fail(`${tag}: a live node or a radiogroup inside the phone: ${phone.match(/.{0,60}(role="(status|radiogroup|radio)"|aria-live).{0,30}/)?.[0]}`)
  // 1: every run in the other language is marked (no marker left over).
  if (/[\uE000-\uE002]/.test(phone)) assert.fail(`${tag}: a language marker left in the page`)
  // 6: while a sheet is open, the top bar and the screen behind it are inert, and only then.
  const sheetOpen = phone.includes('<div class="sheet')
  assert.equal(/<div class="appbar" inert/.test(phone) && /class="screen" data-screen="[^"]*" inert/.test(phone), sheetOpen, `${tag}: inert behind a sheet`)
  if (!sheetOpen) assert.ok(!/ inert[ >]/.test(phone), `${tag}: inert with no sheet open`)
  // 10: hints and errors outside the label, tied by aria-describedby to ids that exist; a refused field is aria-invalid.
  if (/<label[^>]*>(?:(?!<\/label>)[\s\S])*<(small|input|select|textarea)/.test(phone)) assert.fail(`${tag}: a control, hint or error inside its label`)
  for (const m of phone.matchAll(/aria-describedby="([^"]+)"/g)) for (const id of m[1].split(' ')) if (!phone.includes(`id="${id}"`)) assert.fail(`${tag}: aria-describedby names a missing id ${id}`)
  for (const m of phone.matchAll(/<input[^>]*aria-invalid="true"[^>]*>/g)) assert.ok(/aria-describedby="[^"]*-err/.test(m[0]), `${tag}: a refused field is not tied to its error`)
  // 12: an aria-label starts with the visible text. 17: a control that opens a sheet says so.
  for (const m of phone.matchAll(/<button([^>]*)>([\s\S]*?)<\/button>/g)) {
    const lab = m[1].match(/aria-label="([^"]*)"/)?.[1]
    const seen = norm(text(m[2].replace(/<svg[\s\S]*?<\/svg>/g, '')))
    if (lab && seen && !norm(lab).startsWith(seen)) assert.fail(`${tag}: the name "${lab}" does not start with the visible "${seen}"`)
    if (/data-act="(pickOpen|sheet|askOpen|close)"/.test(m[1]) && !m[1].includes('aria-haspopup="dialog"')) assert.fail(`${tag}: a control opening a sheet has no aria-haspopup`)
  }
  // 13: the owed list is an ordered list.
  if (phone.includes('data-drag=')) assert.ok(/<ol class="rank-list"[^>]*>\s*<li class="card rank"/.test(phone), `${tag}: the owed list is not an ol`)
}

const used = new Set()
let scripted = 0
// ---------- 0. the onboarding is gone (document 24): no removed screen, action or string is reachable ----------
const REMOVED_SCREENS = ['you', 'how', 'income', 'accounts', 'fixed', 'words', 'understood', 'picture', 'reveal', 'keep']
const REMOVED_ACTS = ['pickHow', 'agree', 'askInstead', 'incAmt', 'incFreq', 'incAdd', 'accAdd', 'cardAdd', 'home', 'support', 'owe', 'wEdit', 'wUse', 'wRecorded', 'factKeep', 'save', 'reveal', 'smsOn', 'remind', 'setName']
for (const id of REMOVED_SCREENS) {
  assert.ok(!SCREEN_IDS.has(id), `removed screen ${id} still exists`)
  assert.equal(reduce(initialState('mohamed'), { type: 'go', to: id }).screen, 'budget', `removed screen ${id} can be reached`)
}
for (const a of REMOVED_ACTS) assert.ok(!HANDLED.has(a), `removed action ${a} still handled`)
for (const f of ['screens/onboard.js', 'screens/words.js']) assert.throws(() => read(f), `${f} still exists`)
for (const k of Object.keys(STR)) assert.ok(!/^(you|how|onboard|words|understood|reveal|keep)\./.test(k) && !/^after\.(track|sms|remind|pay_day|bank|two_things)/.test(k), `a removed screen's string is left: ${k}`)

// ---------- 1. every screen, every person, every step and version ----------
const t0 = Date.now()
for (const p of PEOPLE) {
  for (let k = 0; k <= p.answers.length; k++) {
    if (k % 3 === 1 && k !== p.answers.length) continue // every third step skipped: the neighbours cover it
    for (const scenario of SCENARIOS) {
      const base = { ...finishedState(p.id), log: p.answers.slice(0, k).map((a, i) => ({ q: a.q, by: 'persona', i })), scenario }
      // Every screen in the default version; the other two versions on the screens whose figures they change.
      for (const [screen] of SCREENS) if (scenario === 'chosen' || ['plan', 'trims', 'dates', 'rank', 'manual'].includes(screen)) checkPage({ ...base, screen }, `${p.id} k=${k} ${scenario} ${screen}`)
    }
  }
  const full = finishedState(p.id)
  for (const view of STATE_VIEWS) for (const saved of [false, true]) checkPage({ ...full, screen: 'states', view, saved }, `${p.id} states ${view}`)
  for (const l of compute(full).plan.alloc.lines) checkPage({ ...full, sheet: `line:${l.id}` }, `${p.id} sheet ${l.id}`)
  for (const t of ['needs', 'known', 'owed', 'living', 'starter', 'costly', 'reserve', 'goals', 'longterm']) checkPage({ ...full, sheet: `step:${t}` }, `${p.id} step ${t}`)
  for (const sheet of ['leave', 'known', 'answers', 'outside:template', 'outside:copy']) checkPage({ ...full, screen: 'questions', sheet }, `${p.id} ${sheet}`)
  for (const kind of ['paymentMethods', 'incomeSources', 'subscriptions', 'savingsAccounts', 'debts', 'goals']) for (const r of compute(full).app[kind] ?? []) checkPage({ ...full, sheet: `edit:${r.id}` }, `${p.id} edit ${r.id}`)
  const st0 = { ...initialState(p.id), screen: 'questions' }
  for (const q of compute(st0).plan.questions.filter((x) => opensSheet(x))) checkPage({ ...st0, sheet: `rec:${q.id}` }, `${p.id} record sheet ${q.id}`)
  for (const tab of ['engine', 'app', 'before', 'about']) checkPage({ ...full, tab }, `${p.id} tab ${tab}`)
  for (const snap of ['now', 'later']) checkPage({ ...full, snap, screen: 'prices' }, `${p.id} prices ${snap}`)
  for (const income of [-40000, -2000, 2000, 20000]) checkPage({ ...full, edits: { income, strategy: 'snowball', horizon: 12 } }, `${p.id} income ${income}`)
  for (const intent of ['save', 'goal', 'debt']) checkPage({ ...full, intent }, `${p.id} intent ${intent}`)
}
// A record the engine has to leave out ("something could not be used") cannot be typed on this page, because every
// field is checked as it is entered. It is built directly here so its question, and "Leave it out", are still tested.
{
  const broken = { ...finishedState('hassan'), screen: 'questions', log: [{ q: 'test.broken', by: 'fixed', facts: [{ domain: 'spend', data: { cat: 'housing.rent', value: { amt: -5, cur: 'EGP' }, cadence: { type: 'monthly' } } }] }] }
  const fix = compute(broken).plan.questions.find((q) => q.id.startsWith('fix:'))
  assert.ok(fix, 'a broken record raises a fix: question')
  const shown = checkPage({ ...broken, skip: Object.fromEntries(compute(broken).plan.questions.filter((q) => q.id !== fix.id).map((q) => [q.id, 'unsure'])) }, 'fix: question')
  assert.ok(shown.some((c) => c.data.act === 'qRemove'), 'the fix: question offers "Leave it out"')
  const after = reduce(broken, { type: 'qRemove', id: fix.id })
  assert.ok(!compute(after).plan.questions.some((q) => q.id === fix.id), '"Leave it out" closes the fix: question')
  checkPage(after, 'fix: removed')
}
// The other currencies and places: every screen at the start and at the end of each person's answers.
for (const p of PEOPLE) for (const combo of COMBOS.slice(1)) for (const base of [initialState(p.id), finishedState(p.id)]) {
  for (const [screen] of SCREENS) checkPage({ ...base, ...combo, screen }, `${p.id} ${combo.cur} ${combo.country} ${screen}`)
}

// Ask Buddgy: every topic for every person, in two currencies; every figure in the answer is the plan's own.
let topics = 0
for (const p of PEOPLE) for (const combo of [COMBOS[0], COMBOS[2]]) {
  const s0 = { ...finishedState(p.id), ...combo, sheet: 'ask' }
  const plan = fullPlan(s0)
  for (const tp of topicsFor(plan)) {
    const s1 = reduce(s0, { type: 'askTopic', id: tp.id })
    const html = renderPhone(s1)
    checkPage(s1, `${p.id} ask ${tp.id}`)
    const shown = unescape(text(html.split(/<div class="sheet/)[1] ?? ''))
    const ans = explain(plan, compute(s1).profile, tp.id)
    assert.ok(ans, `${p.id}: topic ${tp.id} has no answer`)
    assert.ok(!ans.paragraphs.some((x) => /\bnull\b/.test(x)) && !/\bnull\b/.test(ans.title), `${p.id} ${tp.id}: an engine sentence says null`)
    for (const n of ans.numbers.filter((x) => x.value !== null && x.value !== undefined)) {
      const want = String(n.text).replace(/\b\d{4}-\d{2}-\d{2}\b/g, (d) => dayY(d))
      assert.ok(shown.includes(want), `${p.id} ${tp.id}: "${want}" (from ${n.from}) is not in the answer shown`)
      if (typeof n.value === 'number' && /^[A-Z]{3} /.test(n.text)) assert.equal(n.text, fmt(n.value, plan.cur), `${p.id} ${tp.id}: ${n.from} printed differently from the plan`)
    }
    topics++
  }
  const miss = reduce(s0, { type: 'askText', value: 'zzz qqq' })
  assert.ok(miss.ask.miss && renderPhone(miss).includes('I can answer these about your plan'), `${p.id}: an unmatched question lists what can be answered`)
}

// The first page after an intent card (the owner, 2026-12-09): a text box with the mic, Continue and "Skip, ask me
// instead", and the checklist. Words are read deterministically; each number's part of life is pre-chosen where the
// reader can tell; only gaps are filled; a confirmed card answers its question.
{
  let s = reduce({ ...initialState('omar'), screen: 'budget' }, { type: 'intent', id: 'save' })
  assert.equal(flowOf({ s, ...compute(s) }).view, 'opener', 'an intent card opens the text page first')
  const before = JSON.stringify(compute(s).profile)
  s = press(s, 'tellMic'); assert.ok(s.tell.listening && renderPhone(s).includes('Listening'), 'Start empty: the mic shows it is listening')
  s = press(s, 'tellMic'); assert.ok(!s.tell.listening, 'a second tap stops')
  s = press(s, 'tellText', () => true, 'My rent is 4000 a month and food is about 3000 a month. I pay 500 for the phone and internet. Nothing else.')
  s = press(s, 'openerGo')
  checkPage(s, 'opener read')
  const r = tellOf(s)
  assert.equal(r.found.length, 3, 'each typed number is found')
  assert.equal(JSON.stringify(compute(s).profile), before, 'nothing is saved by reading')
  s = reduce(s, { type: 'tellPick', id: 'found:0', key: 'housing.rent' })
  s = press(s, 'pickOpen', (c) => c.data.id === 'category|tell|1'); s = press(s, 'pickSet', (c) => c.data.key === 'food.groceries'); s = press(s, 'pickDone')
  s = press(s, 'tellPick', (c) => c.data.id === 'found:2')
  s = press(s, 'openerGo')
  assert.deepEqual(compute(s).profile.spend.map((x) => [x.cat, x.value.amt]), [['housing.rent', 4000], ['food.groceries', 3000]], 'the numbers kept become lines; the ignored one does not')
  assert.ok(s.opened && flowOf({ s, ...compute(s) }).view !== 'opener', 'Continue goes on to the questions still open')
  // Only gaps: a number for a part already held is shown and left as it is.
  let g = { ...s, opened: false }
  g = reduce(reduce(g, { type: 'tellText', value: 'Rent is 9000.' }), { type: 'openerGo' })
  g = reduce(g, { type: 'tellPick', id: 'found:0', key: 'housing.rent' })
  assert.ok(tellOf(g).found[0].held && renderPhone(g).includes('Already in your plan'), 'a part already held is not overwritten')
  assert.deepEqual(compute(reduce(g, { type: 'openerGo' })).profile.spend.map((x) => [x.cat, x.value.amt]), compute(s).profile.spend.map((x) => [x.cat, x.value.amt]), 'and nothing is added')
  // Skip goes straight to the questions; with no words, Continue does too.
  const k = reduce({ ...initialState('omar'), screen: 'budget' }, { type: 'intent', id: 'debt' })
  assert.notEqual(flowOf({ s: press(k, 'openerSkip', (c) => c.where === 'phone'), ...compute(press(k, 'openerSkip', (c) => c.where === 'phone')) }).view, 'opener', 'Skip reaches the questions')
  assert.notEqual(flowOf({ s: reduce(k, { type: 'openerGo' }), ...compute(reduce(k, { type: 'openerGo' })) }).view, 'opener', 'Continue with no words reaches the questions')
  // A test person's recorded words: the mic fills the box; the cards confirmed answer their questions.
  for (const pid of ['mohamed', 'hassan']) {
    let m = reduce({ ...initialState(pid), screen: 'budget' }, { type: 'intent', id: 'save' })
    m = press(m, 'tellMic'); assert.ok(m.tell.text.length > 0, `${pid}: the mic fills the box with the recorded words`)
    m = press(m, 'openerGo'); const open0 = compute(m).plan.questions.map((q) => q.id)
    m = press(m, 'openerGo'); const open1 = compute(m).plan.questions.map((q) => q.id)
    assert.ok(open0.some((id) => !open1.includes(id)), `${pid}: a confirmed card from the text page removes its question`)
  }
  // Blank skips the text page; the checklist is on it, folded under "% known".
  assert.equal(reduce(initialState('omar'), { type: 'blank' }).screen, 'manual', 'Blank skips the text page')
  { const o = press(reduce(initialState('mohamed'), { type: 'intent', id: 'save' }), 'fold', (c) => c.data.id === 'checklist'); const h = renderPhone(o); assert.ok(h.includes('Already known') && h.includes('Still needed'), 'the checklist: known and still needed') }
  { const o = reduce(initialState('mohamed'), { type: 'appSet', id: 'r1', key: 'k', value: ' x ' }); assert.equal(o.appf.r1.k, 'x', 'appSet stores the trimmed value') }
  preUsed.push('appSet', 'tellText', 'askTopic', 'askText')
}
// "Check my answers": on every question page's top bar; Change takes an answer back and asks it again, first.
{
  let a = { ...finishedState('mohamed'), screen: 'questions' }
  a = press(a, 'sheet', (c) => c.data.id === 'answers'); assert.equal(a.sheet, 'answers', 'the answers sheet opens from the top bar')
  const q = a.log[0].q
  // The sheet lists every answered question with its answer (not just the question and Change).
  { const h = renderPhone(a); const rows = (h.match(/data-act="qChange"/g) ?? []).length
    assert.equal(rows, new Set(a.log.map((e) => e.q)).size, 'the answers sheet lists every answered question'); assert.equal((h.match(/class="ans-a[ "]/g) ?? []).length, rows, 'each listed question shows its answer')
    assert.ok(!/<span class="ans-a">\s*<\/span>/.test(h), 'no empty answer in the answers sheet') }
  a = press(a, 'qChange', (c) => c.data.id === q)
  assert.ok(a.log.some((e) => e.q === q) && a.sheet === null && flowOf({ s: a, ...compute(a) }).q?.id === q, 'Change asks that question again, first, and the old answer is kept until a new one is saved')
  const kept = press(a, 'qKeepOld'); assert.ok(kept.log.some((e) => e.q === q) && !kept.changing, 'Back from a Change keeps the old answer')
  assert.deepEqual(kept.log, a.log, 'Back from a Change loses nothing')
}
// Both pages, for every person, in both languages and in the app mockup.
for (const p of APP_PEOPLE) for (const lang of ['en', 'ar']) {
  const o = reduce({ ...initialState(p.id), lang, mode: 'app', screen: 'budget' }, { type: 'intent', id: 'save' })
  assert.ok(renderPhone(o).includes('data-opener="1"') && renderPhone(o).includes('data-act="tellMic"'), `${p.id} ${lang}: the text page with its mic`)
  checkPage(o, `${p.id} ${lang} opener`)
  const q = press(reduce(o, { type: 'openerSkip' }), 'sheet', (c) => c.data.id === 'answers')
  assert.equal(q.sheet, 'answers', `${p.id} ${lang}: Check my answers opens`)
  checkPage(q, `${p.id} ${lang} answers`)
}
const sweep = renders
const tSweep = Date.now() - t0

if (process.env.TIMES) console.error('1b.', ((Date.now() - T00) / 1000).toFixed(1))
// ---------- 1b. every open question answered through its fields, after one bad value ----------
const synth = (f, k) => f.kind === 'amount' ? String(1000 + 37 * k) : f.kind === 'day' ? '5' : f.kind === 'date' ? '2027-03-01' : f.kind === 'rate' ? '20' : f.kind === 'count' ? '3'
  : f.kind === 'text' ? `Test ${k}` : f.kind === 'choice' ? (f.multi ? (f.ordered ? f.options : [f.options[0]]) : f.options[0]) : undefined
const BAD = { amount: '12a0', day: '40', date: 'soon', rate: 'lots', count: 'two' }
let viaFields = 0
let refusedShown = 0
const answerAll = (s0, tag, onEach = () => {}) => {
  let s = s0
  for (let round = 0; round < 80; round++) {
    const q = queueOf(compute(s), s)[0]
    if (!q) break
    const form = {}
    for (const f of q.fields) form[f.key] = f.kind === 'list' ? [Object.fromEntries(f.rows.map((r) => [r.key, synth(r, round)]))] : synth(f, round)
    const next = reduce({ ...s, form: { ...s.form, [q.id]: form } }, { type: 'fSave', id: q.id })
    s = next.formErr[q.id] ? reduce(next, { type: 'qNone', id: q.id }) : next
    onEach(s, q, round)
  }
  return s
}
for (const p of PEOPLE) {
  let s = { ...initialState(p.id), screen: 'questions' }
  for (let round = 0; round < 80; round++) {
    const q = queueOf(compute(s), s)[0]
    if (!q) break
    const form = {}
    for (const f of q.fields) {
      if (f.kind === 'list') form[f.key] = [Object.fromEntries(f.rows.map((r) => [r.key, synth(r, round)]))]
      else form[f.key] = synth(f, round)
    }
    const bad = q.fields.find((f) => BAD[f.kind] && !f.optional)
    if (bad) {
      const tried = reduce({ ...s, form: { ...s.form, [q.id]: { ...form, [bad.key]: BAD[bad.kind] } } }, { type: 'fSave', id: q.id })
      assert.ok(tried.formErr[q.id], `${p.id}: ${q.id} took the bad value ${BAD[bad.kind]} for ${bad.label}`)
      assert.equal(tried.log.length, s.log.length, `${p.id}: a refused answer was logged`)
      assert.equal(tried.form[q.id][bad.key], BAD[bad.kind], `${p.id}: a refused answer lost what was typed`)
      // A record's list question is answered in that record's sheet: the refusal shows there; anything else on the card.
      const where = opensSheet(q) ? { ...tried, sheet: `rec:${q.id}` } : { ...tried, ends: ['home', 'everyday', 'debts', 'goals'] } // past the topic-end screen
      const html = checkPage(where, `${p.id} refused ${q.id}`) && renderPhone(where)
      assert.ok(/class="err"/.test(html), `${p.id}: ${q.id}: the refusal is not shown`)
      refusedShown++
    }
    const next = reduce({ ...s, form: { ...s.form, [q.id]: form } }, { type: 'fSave', id: q.id })
    assert.ok(!next.formErr[q.id], `${p.id}: ${q.id} refused a good answer: ${JSON.stringify(next.formErr[q.id])}`)
    assert.ok(!compute(next).plan.questions.some((x) => x.id === q.id), `${p.id}: ${q.id} is still open after a good answer`)
    checkPage(next, `${p.id} answered ${q.id}`)
    s = next
    viaFields++
  }
  assert.equal(queueOf(compute(s), s).length, 0, `${p.id}: questions never end`)
}

if (process.env.TIMES) console.error('2. a seeded', ((Date.now() - T00) / 1000).toFixed(1))
// ---------- 2. a seeded random walk per person, from the controls on screen ----------
function rng(seed) {
  let a = seed >>> 0
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
}
const TYPED = ['', 'abc', '-5', '1e12', '<b>x</b>', '١٥٠٠', '2500', '0', '999999999', '12.50', '3,200', ' 700 ']
const RARE = new Set(['persona', 'restart', 'finish', 'tab', 'theme', 'states', 'income', 'strategy', 'horizon', 'labReset'])
const RESETS = new Set(['restart', 'finish'])
const ADDS = new Set(['manAdd', 'openerGo'])
const visited = new Set()
for (const a of preUsed) used.add(a)
let walked = 0
const t1 = Date.now()
const WALKERS = PEOPLE.filter((p, i) => i < 4 || i % 2 === 0) // the four starts, and every other earlier person
for (const [n, p] of WALKERS.entries()) {
  const rand = rng(20261201 + n)
  let round = 0
  const restart = () => {
    const f = finishedState(p.id)
    const k = Math.floor(rand() * (p.answers.length + 1))
    const starts = [
      () => initialState(p.id),
      () => f,
      () => ({ ...f, screen: 'questions' }),
      () => ({ ...f, log: f.log.slice(0, k), screen: SCREENS[Math.floor(rand() * SCREENS.length)][0] }),
    ]
    const combo = COMBOS[round % COMBOS.length]
    return { ...starts[round++ % starts.length](), ...combo }
  }
  let state = restart()
  for (let step = 0; step < STEPS; step++) {
    if (step && step % 300 === 0) { state = restart(); inTime(`${p.id} step ${step}`) }
    const tag = `${p.id} walk ${step}`
    const all = checkPage(state, `${tag} on ${state.screen}`)
    visited.add(state.screen)
    checkPage(reduce(state, { type: 'back' }), `${tag} back from ${state.screen}`)
    const pool = all.filter((c) => c.data.act !== 'persona')
    const weight = (c) => (RARE.has(c.data.act) ? 0.02 : ADDS.has(c.data.act) ? 0.15 : c.where === 'nav' ? 0.15 : c.data.act === 'back' || c.data.act === 'close' ? 0.3 : 1)
    const total = pool.reduce((s, c) => s + weight(c), 0)
    let r = rand() * total
    const pick = pool.find((c) => (r -= weight(c)) <= 0) ?? pool[pool.length - 1]
    const value = pick.tag === 'input' || pick.tag === 'textarea' ? TYPED[Math.floor(rand() * TYPED.length)] : pick.tag === 'select' ? pick.options[Math.floor(rand() * pick.options.length)] : undefined
    const action = actionFrom(pick.data, value)
    const next = reduce(state, action)
    used.add(action.type)
    if (pick.tag === 'button' && !pick.exempt && !RESETS.has(action.type)) assert.ok(JSON.stringify(next) !== JSON.stringify(state) || (next.err && JSON.stringify(next.err) !== JSON.stringify(state.err)) || (action.type === 'fSave' && next.formErr[action.id]), `${tag}: "${action.type}" ${JSON.stringify(action)} on ${state.screen} changed nothing`)
    state = next
    walked++
  }
}
const tWalk = Date.now() - t1

if (process.env.TIMES) console.error('3. rare paths', ((Date.now() - T00) / 1000).toFixed(1))
// ---------- 3. rare paths, scripted from the controls on screen ----------
/** Opens a picker sheet by its id, picks a value in it, and taps Done: the way a person uses every picker. */
function choose(state, openId, value) {
  let s = press(state, 'pickOpen', (c) => c.data.id === openId || (openId.endsWith('*') && c.data.id.startsWith(openId.slice(0, -1))))
  assert.equal(s.sheet, 'pick', `scripted: ${openId} did not open its sheet`)
  if (value !== undefined) s = press(s, 'pickSet', (c) => c.data.key === String(value) || c.data.n === String(value))
  s = press(s, 'pickDone')
  assert.notEqual(s.sheet, 'pick', `scripted: ${openId} did not close on Done`)
  return s
}
/** Taps an option; a question that is one single choice saves on the tap, any other needs "Save my answer". */
function pickSave(state, pred) {
  const s = press(state, 'fPick', pred)
  return s.log.length > state.log.length ? s : press(s, 'fSave')
}
function press(state, act, pred = () => true, value) {
  const c = checkPage(state, `scripted ${act}`).find((x) => x.data.act === act && pred(x))
  assert.ok(c, `scripted: no "${act}" control on ${state.screen} (sheet ${state.sheet}) for ${state.pid}`)
  const next = reduce(state, actionFrom(c.data, value))
  checkPage(next, `scripted after ${act}`)
  used.add(act)
  scripted++
  return next
}
{
  // The entry: the Budget page's empty state. An intent card opens the builder; Blank is Build it yourself;
  // Template and Copy a plan open a sheet that says they are outside this builder, with a way back.
  let s = initialState('mohamed')
  assert.equal(s.screen, 'budget', 'the builder starts on the Budget page')
  for (const id of ['save', 'goal', 'debt']) assert.ok(renderPhone(s).includes(`data-act="intent" data-id="${id}"`), `intent card ${id}`)
  for (const w of ['template', 'copy']) { const o = press(s, 'sheet', (c) => c.data.id === `outside:${w}`); assert.ok(renderPhone(o).includes('not part of this builder'), `${w}: says it is outside the builder`); assert.equal(press(o, 'sheetClose').screen, 'budget', `${w}: back to the Budget page`) }
  assert.equal(press(press(s, 'sheet', (c) => c.data.id === 'outside:copy'), 'blank').screen, 'manual', 'the outside sheet also offers Blank')
  assert.equal(press(s, 'blank').screen, 'manual', 'Blank is Build it yourself'); assert.equal(press(s, 'blank').intent, null, 'Blank has no intent')
  s = press(s, 'intent', (c) => c.data.id === 'goal'); s = press(s, 'openerSkip', (c) => c.where === 'phone')
  assert.ok(s.screen === 'questions' && compute(s).plan.meta.intent === 'goal', 'an intent card opens the questions with its intent')
  // What I know: the tour's records, a correction in a record's own sheet, an added account, country and currency.
  s = press(s, 'sheet', (c) => c.data.id === 'known')
  assert.ok(renderPhone(s).includes('CIB Current') && renderPhone(s).includes('next payday 24 Dec 2026'), 'What I know lists the tour\'s records')
  s = press(s, 'sheet', (c) => c.data.id === 'edit:sub.netflix'); s = press(s, 'recAmt', () => true, '190')
  assert.ok(compute(s).profile.spend.some((x) => x.id === 'sub.netflix' && x.value.amt === 190), 'a correction in the record\'s sheet is the record')
  s = press(s, 'recAmt', () => true, 'abc'); assert.ok(s.err, 'a bad amount is refused'); s = press(s, 'recAmt', () => true, '190'); s = press(s, 'sheetClose')
  s = { ...s, sheet: 'known' }
  s = press(s, 'pickOpen', (c) => c.data.id === 'provider|known'); s = press(s, 'pickName', () => true, 'Post office'); s = press(s, 'pickDone')
  assert.ok(s.sheet.startsWith('edit:pm.added'), 'an added account opens its own sheet'); s = press(s, 'recAmt', () => true, '2,000')
  assert.ok(compute(s).profile.accounts.some((x) => x.label === 'Post office' && x.balance.amt === 2000), 'the added account is in the plan')
  s = { ...s, sheet: 'known' }
  s = choose(s, 'country|known', 'DE')
  assert.equal(s.sheet, 'known', 'a picker opened from What I know returns to it')
  assert.ok(renderPhone(s).includes('No local prices are held for Germany'), 'a country with no pack says so')
  assert.equal(compute(s).plan.cur, 'EGP', 'a country never sets the plan currency')
  s = press(s, 'pickOpen', (c) => c.data.id === 'plancur|known'); s = press(s, 'pickSearch', () => true, 'kuwait'); assert.ok(renderPhone(s).includes('KWD'), 'the currency list can be searched'); s = press(s, 'pickSet', (c) => c.data.key === 'KWD'); s = press(s, 'pickDone'); assert.equal(compute(s).plan.cur, 'KWD', 'any held currency can be the plan currency')
  assert.ok(text(renderPhone({ ...initialState('mohamed'), country: 'SA', sheet: 'known', screen: 'questions' })).includes('Inflation is held for Saudi Arabia; saving rates and gold are not, so those parts use your own numbers.'), 'the Saudi note')
  // A record's missing field is answered on the card (no indirection card); the answer is still written to the record.
  s = { ...initialState('mohamed'), screen: 'questions' }
  const valu = compute(s).plan.questions.find((q) => q.id === 'due:debt.valu')
  s = { ...s, skip: Object.fromEntries(compute(s).plan.questions.filter((q) => q.id !== valu.id).map((q) => [q.id, 'unsure'])) }
  assert.ok(!renderPhone(s).includes('data-act="sheet" data-id="rec:'), 'no "Open the Debt sheet" step')
  s = press(s, 'pickOpen', (c) => c.data.id.startsWith('day|q|')); s = press(s, 'pickSet', (c) => c.data.n === '5'); s = press(s, 'pickDone')
  assert.equal(s.sheet, null, 'the day picker returns to the card')
  s = press(s, 'fSave'); assert.ok(!compute(s).plan.questions.some((q) => q.id === valu.id), 'saved from the card with Continue')
  assert.equal(compute(s).app.debts.find((d) => d.id === 'debt.valu').paymentDueDay, 5, 'rule 6: the due day is on the app-shaped debt record')
  assert.ok(!(compute(s).app.profile.financialProfile.budgetProfile.answers ?? []).some((x) => x.q === valu.id), 'and not in budgetProfile')
  { let o = reduce({ ...initialState('omar'), screen: 'questions' }, { type: 'fRowAdd', id: 'income.any', key: compute(initialState('omar')).plan.questions[0].fields[0].key })
    const f = compute(o).plan.questions[0].fields[0]
    o = { ...o, form: { 'income.any': { [f.key]: [Object.fromEntries(f.rows.map((r) => [r.key, r.kind === 'amount' ? '12000' : r.kind === 'text' ? 'Salary' : r.kind === 'choice' ? r.options[0] : r.kind === 'day' ? '1' : undefined]).filter(([, v]) => v !== undefined))] } } }
    o = reduce(o, { type: 'fSave', id: 'income.any' })
    assert.ok(compute(o).app.incomeSources.length === 1 && !compute(o).app.profile.financialProfile.budgetProfile.answers.length, `rule 6: an income given in the Income sheet is an income source record (${JSON.stringify(o.formErr)})`) }
  // The question flow's ways out (document 25): the estimate link, Skip in the top bar, Back undoing either, None tiles.
  s = { ...initialState('karim'), screen: 'questions' }
  { const c0 = compute(s); const qs = freshOf(c0, s); const amt = qs.find((q) => isAmountScreen(q) && estimateFor(q, c0.profile, c0.plan) && personaAnswer(personOf('karim'), s, q.id)); const other = qs.slice(qs.indexOf(amt) + 1).find((q) => !opensSheet(q))
    s = { ...s, skip: Object.fromEntries(qs.filter((q) => q !== amt && q !== other).map((q) => [q.id, 'unsure'])) } }
  const k0 = freshOf(compute(s), s)[0].id
  s = press(s, 'qUnsure')
  { const est = compute(s).plan.alloc.lines.find((l) => l.prov?.basis?.family === k0.split(':')[0]); const held = s.trail[s.trail.length - 1].held ?? []
    assert.ok(est && est.prov.status === 'estimate' && !s.skip[k0] && freshOf(compute(s), s)[0].id !== k0, 'the estimate link writes the estimate into the plan and moves on')
    assert.ok(held.length === 1 && s.skip[held[0]] === 'unsure', 'its "what do you actually pay?" waits for the end of the pass') }
  const k1 = freshOf(compute(s), s)[0].id
  s = press(s, 'qLater'); assert.ok(String(s.skip[k1]).startsWith('later'), 'Skip keeps the question open')
  s = press(s, 'qUndo'); assert.ok(!s.skip[k1] && freshOf(compute(s), s)[0].id === k1, 'Back undoes the skip')
  s = press(s, 'qUndo'); assert.ok(freshOf(compute(s), s)[0].id === k0 && !compute(s).plan.alloc.lines.some((l) => l.prov?.basis) && !Object.keys(s.skip).some((x) => x.startsWith('estimate.confirm:')), 'Back undoes the estimate')
  s = press(s, 'qPersona'); s = press(s, 'qUndo'); assert.equal(freshOf(compute(s), s)[0].id, k0, 'Back undoes an answer')
  { let h = { ...initialState('hassan'), screen: 'questions' }
    const dq = compute(h).plan.questions.find((q) => q.id === 'debts.any')
    h = { ...h, skip: Object.fromEntries(compute(h).plan.questions.filter((q) => q.id !== dq.id).map((q) => [q.id, 'unsure'])) }
    h = press(h, 'qRecTile', (c) => c.data.id === 'debts.any' && c.data.n === '1')
    assert.ok(h.sheet === 'rec:debts.any' && renderPhone(h).includes('data-record="debt"'), 'a kind tile opens the Debt sheet')
    assert.equal(Object.values(h.form['debts.any'])[0][0].who, dq.fields[0].rows.find((r) => r.key === 'who').options[1], 'preset to the kind tapped')
    h = press(h, 'sheetClose'); h = press(h, 'qNone', (c) => c.data.id === 'debts.any')
    assert.ok(!compute(h).plan.questions.some((q) => q.id === 'debts.any'), '"No debts" is an answer') }
  s = { ...s, skip: Object.fromEntries(compute(s).plan.questions.map((q) => [q.id, 'unsure'])) }; s = press(s, 'qAgain')
  assert.equal(queueOf(compute(s), s).length, compute(s).plan.questions.length, '"ask me those again" brings them back')
  // Build it yourself: a line from the library, a custom line, removing them.
  s = { ...initialState('hassan'), screen: 'manual' }
  s = press(s, 'manGroup', (c) => c.data.id === 'food'); s = press(s, 'manAdd', (c) => c.data.id === 'food.groceries'); s = press(s, 'manAmt', () => true, '5000')
  assert.ok(manualPlan(s).plan.alloc.lines.some((l) => l.label === 'Groceries' && l.want === 500000), 'a manual line enters the manual plan')
  s = press(s, 'customName', () => true, 'Bus pass'); s = press(s, 'customGroup', (c) => c.data.id === 'transport'); s = press(s, 'customAdd')
  assert.ok(s.man.lines.some((l) => l.label === 'Bus pass' && l.cat.startsWith('transport.')), 'a custom line takes its parent group')
  s = press(s, 'manDel'); s = press(s, 'manDel'); assert.equal(s.man.lines.length, 0, 'manual lines can be removed')
  s = press(s, 'manAdd', (c) => c.data.id === 'food.groceries'); s = choose(s, 'cur|man|*', 'KWD'); s = press(s, 'manAmt', () => true, '٥٠')
  assert.ok(compute(s).plan.alloc.lines.some((l) => l.conv?.orig?.cur === 'KWD' && l.conv.orig.amt === 50), 'a manual line in dinars, typed in Arabic-Indic digits, is converted')
  s = choose(s, 'cur|man|*', OTHER_CURRENCIES[0]); assert.ok(compute(s).plan.warnings.some((w) => w.code === 'no_conversion'), 'money with no held rate is left out')
  // "This looks low" (Dina, through the invented range): "Yes, it is right" closes it.
  s = { ...finishedState('dina'), screen: 'questions' }
  assert.ok(compute(s).plan.questions.some((q) => q.id.startsWith('plausible:')), 'Dina raises "this looks low"')
  s = { ...s, skip: Object.fromEntries(compute(s).plan.questions.filter((q) => !q.id.startsWith('plausible:')).map((q) => [q.id, 'unsure'])) }
  s = press(s, 'qKeep'); assert.ok(!compute(s).plan.questions.some((q) => q.id.startsWith('plausible:')), '"Yes, it is right" closes it')
  // "Same as this one?" left open from the person's words comes back as a question; a choice closes it.
  s = { ...initialState('tamer'), screen: 'questions' }
  const card = compute(s).plan.questions.find((q) => q.id.startsWith('card:'))
  assert.ok(card?.critical, 'an undecided "same as" card comes back as a question that is needed')
  s = { ...s, skip: Object.fromEntries(compute(s).plan.questions.filter((q) => q.id !== card.id).map((q) => [q.id, 'unsure'])) }
  s = pickSave(s, (c) => c.data.n === '0'); assert.ok(!compute(s).plan.questions.some((q) => q.id.startsWith('card:')), 'choosing closes it')
  assert.equal(compute(s).profile.incomes.length, 1, '"same as Salary: update it" leaves one salary')
  // Ranking what is owed (Youssef): Buddgy's suggestion is pre-filled and applied only on "Use this order" (D44).
  s = finishedState('youssef'); s = { ...s, log: s.log.filter((e) => e.q !== 'debts.rank'), screen: 'rank' }
  assert.ok(compute(s).plan.alloc.rankNeeded && renderPhone(s).includes('data-suggested="1"'), 'the suggested order is offered')
  assert.deepEqual(rankOrder(compute(s), s), compute(s).plan.alloc.suggestedOrder.filter((id) => compute(s).plan.alloc.owed.some((o) => o.id === id)), 'pre-filled in the suggested order')
  assert.ok(compute(s).plan.alloc.undistributed > 0, 'and not applied before the tap')
  s = press(s, 'rankDown'); s = press(s, 'rankUp', () => true)
  assert.ok(!compute(s).plan.alloc.rankNeeded && compute(s).plan.alloc.undistributed === 0, 'a move ranks the list and shares out the money held')
  s = { ...s, debtOrder: null }; s = press(s, 'rankUse'); assert.ok(!compute(s).plan.alloc.rankNeeded, '"Use this order" ranks it')
  // A schedule asked as a choice (Salma's software, never said how often).
  s = { ...initialState('salma'), screen: 'questions' }
  const sch = compute(s).plan.questions.find((q) => q.id.startsWith('schedule'))
  assert.ok(sch, 'Salma is asked how often a cost is paid')
  s = { ...s, skip: Object.fromEntries(compute(s).plan.questions.filter((q) => q.id !== sch.id).map((q) => [q.id, 'unsure'])) }
  s = pickSave(s, (c) => c.data.id === sch.id && c.data.n === '0')
  assert.ok(!compute(s).plan.questions.some((q) => q.id === sch.id), '"Every month" closes the schedule question')
  // Life events: several at once, then each gets its own follow-up.
  s = { ...finishedState('karim'), screen: 'questions' }
  const ev = compute(s).plan.questions.find((q) => q.id === 'events.coming')
  if (ev) {
    s = { ...s, skip: Object.fromEntries(compute(s).plan.questions.filter((q) => q.id !== ev.id).map((q) => [q.id, 'unsure'])) }
    s = pickSave(s, (c) => c.data.n === '0')
    assert.ok(compute(s).plan.questions.some((q) => q.id.startsWith('event.details:')), 'a chosen event gets its own follow-up')
  }
  // The screen states: a failed save, then Try again. Prices: a new version, then back.
  s = { ...finishedState('karim'), screen: 'states' }
  s = press(s, 'statesShow', (c) => c.data.id === 'error'); s = press(s, 'retry'); assert.ok(s.saved, 'Try again saves')
  s = { ...finishedState('salma'), screen: 'prices' }
  s = press(s, 'pricesNew'); assert.equal(compute(s).plan.meta.snapshot, 'EG-2026-12-15-invented', 'a new version uses the later prices')
  s = { ...s, screen: 'prices' }; s = press(s, 'pricesOld'); assert.equal(compute(s).plan.meta.snapshot, 'EG-2026-12-01', 'and can go back')
  // Trims, the sheets, leaving and coming back, approving the plan, and the panel.
  s = { ...finishedState('karim'), screen: 'trims' }
  s = press(s, 'trimYes'); s = press(s, 'trimUndo'); s = press(s, 'trimNo'); s = press(s, 'trimUndo'); s = press(s, 'scenario', (c) => c.data.id === 'all_trims')
  s = { ...s, screen: 'plan' }; s = press(s, 'fold', (c) => c.data.id === 'lines'); s = press(s, 'sheet', (c) => c.data.id.startsWith('line:')); s = press(s, 'sheetClose'); s = press(s, 'close'); s = press(s, 'stay'); s = press(s, 'close'); s = press(s, 'leave')
  assert.ok(s.screen === 'questions' && s.welcome, 'leaving returns on the question card')
  s = { ...s, screen: 'plan' }; s = press(s, 'sheet', (c) => c.data.id === 'activate'); s = press(s, 'usePlan') // ActivateSheet's Make active
  assert.ok(s.approved && compute(s).app.profile.financialProfile.onboarding.tour.status.budget === 'done', '"Use this plan" marks the tour\'s Budget stop done')
  assert.ok(renderPhone(s).includes('data-approved="1"') && renderLab({ ...s, tab: 'app' }).includes('data-budget-status="done"'), 'shown on the plan and in the reviewer panel')
  assert.equal(compute(finishedState('karim')).app.profile.financialProfile.onboarding, undefined, 'an older user gets no tour status before approval')
  s = press(s, 'income', (c) => c.data.n === '-2000'); s = press(s, 'strategy', (c) => c.data.id === 'snowball'); s = press(s, 'horizon', (c) => c.data.n === '12'); s = press(s, 'labReset')
  s = press(s, 'tab', (c) => c.data.id === 'about'); s = press(s, 'theme', (c) => c.data.id === 'dark'); s = press(s, 'states'); s = press(s, 'restart'); s = press(s, 'finish')
  s = { ...finishedState('karim'), screen: 'plan' }; s = press(s, 'askOpen'); s = press(s, 'askTopic', (c) => c.data.id === 'status'); s = press(s, 'askBack'); s = press(s, 'sheetClose')
  s = { ...initialState('layla'), screen: 'questions' }
  const listQ = queueOf(compute(s), s).find((q) => q.fields.some((f) => f.kind === 'list') && !recordKindOf(q))
  s = { ...s, skip: Object.fromEntries(compute(s).plan.questions.filter((q) => q.id !== listQ.id).map((q) => [q.id, 'unsure'])) }
  s = press(s, 'fRowAdd', (c) => c.data.n === undefined); s = press(s, 'fRowDel'); assert.ok(!(s.form[listQ.id]?.[listQ.fields.find((f) => f.kind === 'list').key] ?? []).length, 'a row can be removed')
  s = press(finishedState('karim'), 'labCur', (c) => c.data.id === 'KWD'); s = press(s, 'labCountry', (c) => c.data.id === 'DE')
  assert.equal(compute(s).plan.cur, 'KWD', 'the panel switches the plan currency')
  s = press(finishedState('karim'), 'persona', (c) => c.data.id === 'salma'); assert.equal(s.pid, 'salma', 'the panel switches person')
}

if (process.env.TIMES) console.error('3b.', ((Date.now() - T00) / 1000).toFixed(1))
// ---------- 3b. the four starts (document 24, section 3) ----------
const START_IDS = ['mohamed', 'rana', 'omar', 'samir']
{
  // Each of the four starts reaches a plan, through the Budget page and the question card.
  for (const id of START_IDS) {
    let s = reduce(reduce(initialState(id), { type: 'intent', id: 'save' }), { type: 'openerSkip' })
    s = answerAll(s, `${id} start`, (x, q, round) => { if (round % 4 === 0) checkPage(x, `${id} start ${q.id}`) })
    assert.ok(compute(s).plan.status !== 'needs_info', `${id}: the start reaches a plan (${compute(s).plan.status}: ${compute(s).plan.questions.filter((q) => q.critical).map((q) => q.id)})`)
    checkPage({ ...s, screen: 'plan', cheered: true }, `${id} start plan`)
  }
  // Start A: no question asks about anything the tour recorded; only the fields its records left empty.
  const forbidden = /^(income\.any|income\.net|subs\.any|savings\.any|goals\.any|debts\.any|debts\.more|owed\.to\.you|goal\.earmark|goal\.details|account\.|card\.balance)/
  let a = { ...initialState('mohamed'), screen: 'questions' }
  answerAll(a, 'A', (x) => { const asked = compute(x).plan.questions.filter((q) => forbidden.test(q.id)); assert.deepEqual(asked.map((q) => q.id), [], 'start A asks again about a tour topic') })
  assert.ok(!compute(a).plan.questions.some((q) => forbidden.test(q.id)), 'start A at entry asks nothing the tour recorded')
  for (const q of compute(a).plan.questions.filter((x) => ['debt', 'goal', 'income', 'subscription', 'savings', 'account', 'card'].includes(recordKindOf(x)))) assert.ok(/^(due:debt\.valu|debt\.standing:debt\.valu|debt\.security:debt\.valu|debt\.apr:debt\.valu|goal\.indexed:goal\.dahab)$/.test(q.id), `start A: ${q.id} is not a missing field of a tour record`)
  // Start C: the first question is about income.
  assert.equal(queueOf(compute({ ...initialState('omar'), screen: 'questions' }), initialState('omar'))[0].id, 'income.any', 'start C asks income first')
  // Start B: skipped topics are asked, none topics without a record are not; start D: records known, the rest asked.
  const qB = compute(initialState('rana')).plan.questions.map((q) => q.id)
  assert.ok(qB.includes('goals.any') && qB.includes('subs.any') && !qB.includes('debts.any') && !qB.includes('savings.any') && qB.some((x) => x.startsWith('income.low:')), `start B: ${qB}`)
  const qD = compute(initialState('samir')).plan.questions.map((q) => q.id)
  assert.ok(!qD.includes('housing.status') && !qD.includes('subs.any') && qD.includes('goals.any') && qD.includes('savings.any'), `start D: ${qD}`)
  // The intent changes only what is shared: needs, owed, lifestyle, catch-ups and the starter safety net are the same.
  const before = (st) => compute(st).plan.alloc.parts.filter((x) => ['needs', 'known', 'owed', 'living', 'catchup', 'starter'].includes(x.tier)).map((x) => [x.id, x.want, x.funded])
  for (const id of START_IDS) for (const st of [initialState(id), finishedState(id)]) {
    const ref = JSON.stringify(before(st))
    for (const intent of ['save', 'goal', 'debt']) assert.equal(JSON.stringify(before({ ...st, intent })), ref, `${id} ${intent}: the intent changed more than the shared part`)
  }
  // "Plan a big goal": pick which goal comes first, or add a new goal in the goal sheet (a goal record).
  { let g = reduce(reduce({ ...finishedState('nour'), screen: 'budget' }, { type: 'intent', id: 'goal' }), { type: 'openerSkip' })
    assert.ok(renderPhone(g).includes('data-goal-pick="1"'), 'the goal picker is on the card')
    const second = compute(g).app.goals[1].id
    g = press(g, 'pickGoal', (c) => c.data.id === second)
    assert.equal(compute(g).plan.meta.intentGoal, second, 'the chosen goal is recorded in the plan')
    let n = reduce(reduce(initialState('omar'), { type: 'intent', id: 'goal' }), { type: 'openerSkip' })
    n = press(n, 'sheet', (c) => c.data.id === 'goal:new'); n = press(n, 'goalSave'); assert.ok(n.err, 'a goal needs a name, an amount and a date')
    n = press(n, 'goalName', () => true, 'A car'); n = press(n, 'goalTarget', () => true, '90000'); press(press(n, 'pickOpen', (c) => c.data.id === 'date|goal|deadline'), 'pickNav'); n = choose(n, 'date|goal|deadline', '2027-12-15')
    assert.equal(n.sheet, 'goal:new', 'the date picker returns to the goal sheet')
    n = press(n, 'goalSave')
    assert.ok(compute(n).app.goals.length === 1 && compute(n).plan.meta.intentGoal === compute(n).app.goals[0].id, 'a new goal is a goal record, planned first')
    let gs = press(reduce(reduce(initialState('omar'), { type: 'intent', id: 'goal' }), { type: 'openerSkip' }), 'goalSkip')
    assert.equal(flowOf({ s: gs, ...compute(gs) }).view, 'question', 'Skip on the goal choice goes on to the questions') }
  // D44: on the plan, which debt gets the extra and why.
  { const d = { ...finishedState('samir'), intent: 'debt', cheered: true }; const l = compute(d).plan.alloc.lines.find((x) => x.kind === 'debt_extra' && x.funded > 0)
    assert.ok(l && renderPhone(d).includes(`data-extra="${l.ref}"`) && text(renderPhone(d)).includes('Extra this month goes to QNB Visa'), 'the plan says which debt gets the extra, and why')
    checkPage({ ...d, lang: 'ar' }, 'extra note in Arabic') }
  // "% known" on the card: a number, or the sentence when there is nothing to measure.
  assert.ok(renderPhone({ ...initialState('omar'), screen: 'questions' }).includes('Nothing to measure yet. Start with what you earn.'), 'start C: nothing to measure yet')
  assert.ok(/data-known="\d+"/.test(renderPhone({ ...initialState('mohamed'), screen: 'questions' })), 'start A: "% known" shown')
  { let m = { ...initialState('mohamed'), screen: 'questions' }; m = reduce(m, { type: 'qPersona', id: 'housing.status' })
    if (compute(m).plan.quality.known.percent < compute(initialState('mohamed')).plan.quality.known.percent) assert.ok(renderPhone(m).includes('data-known-down="1"') && /I added an estimate for .+, so what I know went from \d+% to \d+%\./.test(text(renderPhone(m))), 'a drop says why, with both numbers') }
  // D45: "Charged to cards, not paid yet" beside the month's spending.
  { const k = { ...finishedState('karim'), cheered: true }; assert.ok(compute(k).plan.charged.notPaid > 0 && renderPhone(k).includes(`data-charged="${compute(k).plan.charged.notPaid}"`), 'charged to cards, not paid yet, on the plan') }
  // Buddgy speaks in the onboarding kit's bubble, one speaker on the card.
  { const h = renderPhone({ ...initialState('mohamed'), screen: 'questions' }); assert.ok(h.includes('class="ob-say-bub"') && h.includes('class="ob-say-av"') && !h.includes('bhead-tile'), 'the kit bubble, and no second Buddgy') }
}

if (process.env.TIMES) console.error('3c.', ((Date.now() - T00) / 1000).toFixed(1))
// ---------- 3c. document 25: one question, one answer; every person walks to the plan with tiles, amounts, Continue, Skip ----------
let tileSteps = 0
let tileWalks = 0
let estChecks = 0
const estSeen = new Set()
const outgoOf = (plan) => plan.alloc.lines.filter((l) => ['spend', 'known', 'debt_min', 'commitment'].includes(l.kind)).reduce((n, l) => n + l.want, 0)
/** Accepting Buddgy's estimate on an amount screen changes the plan's outgo by exactly the amount the screen showed. */
function estimateCheck(s, q, pid) {
  const c = compute(s)
  const est = estimateFor(q, c.profile, c.plan)
  if (!est || estSeen.has(`${pid} ${q.id}`)) return
  estSeen.add(`${pid} ${q.id}`)
  const shown = renderPhone(s).match(/data-act="qUnsure"[^>]*>([^<]*)</)?.[1] ?? ''
  assert.ok(text(shown).includes(fmt(est.minor, est.value.cur)), `${pid} ${q.id}: the estimate shown (${shown}) is not the one written (${fmt(est.minor, est.value.cur)})`)
  const after = compute(reduce(s, { type: 'qUnsure', id: q.id })).plan
  assert.equal(outgoOf(after) - outgoOf(c.plan), est.minor, `${pid} ${q.id}: accepting the estimate moved the outgo by ${outgoOf(after) - outgoOf(c.plan)}, not ${est.minor}`)
  assert.ok(after.quality.knownPercent === null || c.plan.quality.knownPercent === null || after.quality.knownPercent <= c.plan.quality.knownPercent, `${pid} ${q.id}: % known rose from an estimate`)
  estChecks++
}
const shapes = { tile: 0, amount: 0, list: 0, record: 0, none: 0, skip: 0 }
const inputsIn = (html) => [...html.matchAll(/<input\b([^>]*)>/g)].map((m) => attrsOf(m[1])).filter((a) => a['data-act'] === 'fSet' && !a.value)
const fillIn = (s, html) => { for (const a of inputsIn(html)) s = press(s, 'fSet', (x) => x.data.id === a['data-id'] && x.data.key === a['data-key'], a.inputmode === 'decimal' ? '1500' : 'Test'); return s }
const offered = (s, act, pred = () => true) => checkPage(s, `offered ${act}`).some((x) => x.data.act === act && pred(x))
const buildBtn = (x) => x.where === 'phone' && ['plan', 'rank'].includes(x.data.to)
/** A person from the Budget page to the plan, pressing only what is on screen: tiles, amounts, Continue, Skip (and a
 * record's sheet, which a tile opens). `onStep` sees every state (the Arabic scan). */
function tileWalk(pid, lang, mode, onStep = () => {}) {
  let s = reduce({ ...initialState(pid), lang, mode }, { type: 'intent', id: 'save' })
  let kept = false
  let skippedNeeded = false
  const skip = (q) => { if (q.critical) skippedNeeded = true; shapes.skip++; return press(s, 'qLater') }
  for (let i = 0; i < 200 && s.screen === 'questions'; i++) {
    inTime(`tile walk ${pid} ${lang}`)
    tileSteps++
    onStep(s)
    const f = flowOf({ s, ...compute(s) })
    if (s.sheet?.startsWith('rec:')) {
      const qid = s.sheet.slice(4)
      const before = s.log.length
      { const h = renderPhone(s); s = fillIn(s, h.slice(h.indexOf('<div class="sheet'))) }
      s = press(s, 'fSave')
      if (s.log.length > before) shapes.record++
      if (s.sheet) {
        s = press(s, 'sheetClose')
        if (offered(s, 'qNone', (x) => x.data.id === qid)) { s = press(s, 'qNone', (x) => x.data.id === qid); shapes.none++ } else s = skip(compute(s).plan.questions.find((x) => x.id === qid) ?? {})
      }
      continue
    }
    if (f.view === 'opener') { s = press(s, tileWalks % 2 ? 'openerSkip' : 'openerGo', (c) => c.where === 'phone'); continue }
    if (f.view === 'goal') { s = press(s, 'goalSkip'); continue }
    if (f.view === 'end') { s = press(s, 'go', buildBtn); break }
    if (f.view === 'enough') { s = kept ? press(s, 'go', buildBtn) : press(s, 'keepGoing'); kept = true; continue }
    const q = f.q
    if (q.id === 'debts.rank') { s = skip(q); continue }
    if (savesOnTap(q)) {
      s = press(s, 'fPick', (x) => x.data.id === q.id)
      assert.ok(s.formErr[q.id] || !freshOf(compute(s), s).some((x) => x.id === q.id), `${pid}: a single-choice tap on ${q.id} did not move on`)
      if (s.formErr[q.id]) s = skip(q); else shapes.tile++
      continue
    }
    if (opensSheet(q)) { s = press(s, 'qRecTile', (x) => x.data.id === q.id); continue }
    const lf = q.fields.find((x) => x.kind === 'list')
    if (lf && !(s.form[q.id]?.[lf.key] ?? []).length) { s = offered(s, 'fRowAdd', (x) => x.data.id === q.id) ? press(s, 'fRowAdd', (x) => x.data.id === q.id) : skip(q); continue }
    if (isAmountScreen(q)) estimateCheck(s, q, pid)
    const screen = renderPhone(s).split('<div class="screen"')[1].split(/<div class="test-fab"|<div class="sheet/)[0]
    s = fillIn(s, screen)
    if (q.fields.some((x) => x.kind === 'choice' && !x.optional && (x.multi || !savesOnTap(q))) && !q.fields.some((x) => x.kind === 'choice' && s.form[q.id]?.[x.key] !== undefined)) s = press(s, 'fPick', (x) => x.data.id === q.id && x.data.key === q.fields.find((y) => y.kind === 'choice').key)
    const before = s.log.length
    s = offered(s, 'fSave', (x) => x.data.id === q.id) ? press(s, 'fSave', (x) => x.data.id === q.id) : skip(q)
    if (s.formErr[q.id]) s = skip(q)
    else if (s.log.length > before) shapes[lf ? 'list' : isAmountScreen(q) ? 'amount' : 'tile']++
  }
  // When money is short: Buddgy's order, then on to the plan.
  for (let i = 0; i < 4 && ['rank', 'trims'].includes(s.screen); i++) {
    onStep(s)
    s = s.screen === 'rank' && offered(s, 'rankUse') ? press(s, 'rankUse') : press(s, 'go', (x) => x.where === 'phone' && ['trims', 'plan'].includes(x.data.to))
  }
  assert.equal(s.screen, 'plan', `${pid} ${lang} ${mode}: the walk with tiles, amounts, Continue and Skip did not reach the plan`)
  if (!skippedNeeded) assert.notEqual(compute(s).plan.status, 'needs_info', `${pid} ${lang}: every needed question answered, yet the plan still needs information`)
  onStep({ ...s, cheered: true })
  checkPage({ ...s, cheered: true }, `${pid} ${lang} tile walk end`)
  tileWalks++
}
{
  // The four starts are walked again in the app below; the other people every second one, to keep the run short.
  for (const [n, p] of APP_PEOPLE.entries()) if (n % 2 === 0) tileWalk(p.id, 'en', 'lab')
  for (const id of START_IDS) tileWalk(id, 'en', 'app')
  for (const [k, n] of Object.entries(shapes)) if (k !== 'skip') assert.ok(n > 0, `the walks never answered with a ${k}`)
  // Back from the plan into the questions and Back again returns to the plan, with every answer kept.
  { const f = { ...finishedState('karim'), cheered: true }
    const inq = press(f, 'go', (c) => c.data.to === 'questions' && c.where === 'phone')
    const out = press(inq, 'back')
    assert.ok(out.screen === 'plan' && compute(out).plan.meta.inputHash === compute(f).plan.meta.inputHash, 'Back from the questions returns to the plan and deletes no answer') }
  // The topic-end screen: once every needed question is answered, at the next topic boundary, with Build and Keep going.
  let m = reduce(reduce(initialState('mohamed'), { type: 'intent', id: 'save' }), { type: 'openerSkip' })
  assert.ok(!renderPhone(m).includes('data-enough'), 'no topic-end screen while a needed question is open')
  m = press(m, 'fPick', (c) => c.data.id === 'housing.status' && c.data.n === '0')
  m = press(m, 'fSet', (c) => c.data.id === 'housing.cost' && c.data.key === 'amount', '7500'); m = choose(m, 'day|q|housing.cost|day', 1); m = press(m, 'fSave')
  assert.equal(compute(m).plan.questionSummary.needed, 0, 'Mohamed: nothing needed after his rent')
  assert.ok(text(renderPhone(m)).includes('EGP 7,500 a month: 23% of what comes in.'), 'one insight from his own numbers after the rent')
  assert.ok(!renderPhone(m).includes('data-enough'), 'no topic-end screen inside a topic')
  m = press(m, 'qLater')
  assert.ok(renderPhone(m).includes('data-enough="1"') && text(renderPhone(m)).includes("That's enough for a solid plan"), 'the topic-end screen appears when the needed questions are done')
  assert.ok(checkPage(m, 'enough').some((c) => c.data.act === 'go' && c.data.to === 'plan'), 'with Build my plan')
  m = press(m, 'keepGoing')
  assert.equal(flowOf({ s: m, ...compute(m) }).view, 'question', 'Keep going returns to the questions')
  // Buddgy's estimate: shown before it is accepted, one tap puts it in the plan with its basis, % known counts it as
  // unknown (and does not rise); "Enter the real amount" on the plan opens its amount question, and the typed amount
  // replaces it on the same line.
  const fq = freshOf(compute(m), m).find((q) => q.id === 'food.groceries')
  assert.equal(flowOf({ s: m, ...compute(m) }).q.id, fq.id, 'food comes next')
  const est = estimateFor(fq, compute(m).profile, compute(m).plan)
  assert.ok(text(renderPhone(m)).includes(`Not sure? I'll use about ${fmt(est.minor, 'EGP')} for now`), 'the estimate is shown before it is accepted')
  const k0 = compute(m).plan.quality.knownPercent
  m = press(m, 'qUnsure', (c) => c.data.id === 'food.groceries')
  assert.ok(text(renderPhone(m)).includes(`Added my estimate: about ${fmt(est.minor, 'EGP')} a month, about 14% of what comes in, for a household of 1.`), 'the estimate is labelled with its basis')
  assert.ok(compute(m).plan.quality.knownPercent <= k0, '% known does not rise from an estimate')
  m = { ...reduce(m, { type: 'go', to: 'plan' }), cheered: true, fold: [...m.fold, 'lines'] }
  const fl = compute(m).plan.alloc.lines.find((l) => l.cat === 'food.groceries')
  assert.ok(fl.want === est.minor && fl.prov.status === 'estimate', 'the plan carries the estimate')
  assert.ok(text(renderPhone(m)).includes("Buddgy's estimate") && renderPhone(m).includes('data-est-basis="1"'), 'the plan line says it is Buddgy\'s estimate, with its basis')
  m = press(m, 'sheet', (c) => c.data.id === `line:${fl.id}`)
  assert.ok(text(renderPhone(m)).includes('about 14% of what comes in, for a household of 1'), 'the line sheet gives the basis')
  m = press(m, 'qReal', (c) => c.data.id === fl.id && c.where === 'phone')
  assert.equal(flowOf({ s: m, ...compute(m) }).q.id, `estimate.confirm:${fl.id}`, '"Enter the real amount" opens its amount question')
  assert.ok(!renderPhone(m).includes('data-act="qUnsure"'), 'no estimate of an estimate')
  m = press(m, 'fSet', (c) => c.data.id === `estimate.confirm:${fl.id}`, '3,600'); m = press(m, 'fSave')
  const real = compute(m).plan.alloc.lines.filter((l) => l.cat === 'food.groceries')
  assert.ok(real.length === 1 && real[0].want === 360000 && real[0].prov.status !== 'estimate', 'the typed amount replaces the estimate: one line')
  setLang('ar'); { const a = reduce({ ...initialState('mohamed'), lang: 'ar', screen: 'questions', skip: Object.fromEntries(compute(initialState('mohamed')).plan.questions.filter((q) => q.id !== 'food.groceries').map((q) => [q.id, 'later:0'])) }, { type: 'qUnsure', id: 'food.groceries' }); renderPhone(a); renderPhone({ ...a, screen: 'plan', cheered: true, fold: ['lines'], sheet: `line:${fl.id}` }); renderPhone(reduce({ ...a, screen: 'plan' }, { type: 'qReal', id: fl.id })) } setLang('en')
}

if (process.env.TIMES) console.error('4. the design', ((Date.now() - T00) / 1000).toFixed(1))
// ---------- 4. the design pass (document 22) ----------
let pickers = 0
let notes = 0
{
  const attr = (html, name) => [...html.matchAll(new RegExp(`${name}="([^"]*)"`, 'g'))].map((m) => m[1])
  for (const p of PEOPLE) {
    const f0 = finishedState(p.id)
    const planHtml = renderPhone({ ...f0, cheered: true })
    assert.ok(planHtml.includes('data-reveal="1"'), `${p.id}: the plan opens with its reveal`)
    const mood = attr(planHtml, 'data-mood')[0]
    const fp = compute(f0).plan
    const st = fp.status
    const leanOnly = st === 'timing_gap' && fp.verdict.lean?.shortOnNeeds > 0 && !fp.cashflow.firstGapDate
    const living = st === 'ok' && fp.verdict.livingShort > 0
    assert.equal(mood, fitsOf(fp) ? 'happy' : st === 'needs_info' || leanOnly || living ? 'thinking' : 'worried', `${p.id}: Buddgy's mood on the plan`)
    if (leanOnly) {
      assert.ok(text(planHtml).includes('Covered in a usual month. In a slow month you would be short by'), `${p.id}: the lean headline`)
      assert.ok(/banner warn[^>]*><b>Covered in a usual month/.test(planHtml), `${p.id}: the lean headline is amber`)
      if (fp.verdict.lean.holdBackPossible) assert.ok(text(planHtml).includes('from usual months would cover it'), `${p.id}: the hold-back line`)
      assert.ok(!planHtml.includes('data-confetti') && !planHtml.includes('cheer-title'), `${p.id}: no cheer when short in a slow month`)
    }
    for (const k of COMBOS) { const x = { ...f0, ...k, cheered: true }; if (compute(x).plan.status === 'shortfall') assert.notEqual(attr(renderPhone(x), 'data-mood')[0], 'happy', `${p.id}: happy on a shortfall`) }
    const plan = compute(f0).plan
    const segs = checkPage({ ...f0, cheered: true }, `${p.id} bar`).filter((c) => c.data.act === 'sheet' && c.data.id.startsWith('step:'))
    if (plan.verdict?.empty) { assert.ok(!planHtml.includes('data-act="sheet" data-id="activate"') && !/Everything you must pay is covered|first safety net/.test(planHtml), `${p.id}: an empty plan offers no Use this plan and no verdict`); assert.ok(planHtml.includes('data-act="go" data-to="questions"'), `${p.id}: an empty plan offers Add an income`) } else {
      const amounts = attr(planHtml.split('class="stack"')[1].split('</div>')[0], 'data-amount').map(Number)
      assert.equal(amounts.reduce((x, y) => x + y, 0), plan.alloc.income, `${p.id}: the bar's segments add up to the income`)
      for (const g of segs) { const o = reduce({ ...f0, cheered: true }, actionFrom(g.data)); assert.ok(/<div class="sheet/.test(renderPhone(o)), `${p.id}: segment ${g.data.id} opens no sheet`) }
      const moves = [...planHtml.matchAll(/data-move-date="([^"]*)" data-move-amount="([^"]*)"/g)].map((m) => ({ date: m[1], amount: Number(m[2]) }))
      assert.ok(moves.length > 0 || plan.cashflow.periods.every((q) => !q.due.length && !q.transfer && !q.holdForNext), `${p.id}: no next moves`)
      for (const m of moves) assert.ok(plan.cashflow.periods.some((q) => q.due.some((d) => d.date === m.date && d.amount === m.amount) || (q.start === m.date && (q.transfer === m.amount || q.holdForNext === m.amount))), `${p.id}: a next move not in the ledger`)
    }
    // The capsule's "was, now" equals the plan's figures before and after an answer.
    let q0 = { ...initialState(p.id), screen: 'questions' }
    for (let i = 0; i < 6; i++) {
      const mine = queueOf(compute(q0), q0).find((q) => personaAnswer(p, q0, q.id))
      if (!mine) break
      const before = leftOf(compute(q0).plan)
      const after = reduce(q0, { type: 'qPersona', id: mine.id })
      const now = leftOf(compute(after).plan)
      if (before !== now) {
        assert.deepEqual(after.move, { was: before, now }, `${p.id}: the capsule's was and now`)
        if (queueOf(compute(after), after).length && compute(after).plan.alloc.income) assert.ok(renderPhone({ ...after, screen: 'questions' }).includes(`data-was="${before}" data-now="${now}"`), `${p.id}: the capsule shows the move`)
      }
      q0 = after
    }
    const qs = compute(initialState(p.id)).plan.questions
    for (const [re, id] of [[/^(debt\.apr|debt\.rate|debt\.flat|savings\.rate)/, 'costly'], [/^gameya\.payout/, 'circle']]) {
      const q = qs.find((x) => re.test(x.id))
      if (!q) continue
      const only = { ...initialState(p.id), screen: 'questions', skip: Object.fromEntries(qs.filter((x) => x.id !== q.id).map((x) => [x.id, 'unsure'])) }
      assert.ok(renderPhone(only).includes(`data-learn="${id}"`), `${p.id}: no "${id}" note on ${q.id}`); notes++
    }
    if (plan.sinking.length) { assert.ok(renderPhone({ ...f0, cheered: true, fold: ['bills'] }).includes('data-learn="bills"'), `${p.id}: no note on bills with a date`); notes++ }
    if (plan.alloc.parts.some((x) => x.tier === 'starter' && x.funded > 0)) { assert.ok(renderPhone({ ...f0, cheered: true, sheet: 'step:starter' }).includes('data-learn="net"'), `${p.id}: no safety-net note`); notes++ }
    if (plan.suggestions.length) { assert.ok(renderPhone({ ...f0, screen: 'trims' }).includes('data-learn="trims"'), `${p.id}: no note on trims`); notes++ }
    assert.ok(renderPhone({ ...f0, screen: 'dates' }).includes('data-learn="paydates"') && renderPhone({ ...f0, screen: 'prices' }).includes('data-learn="prices"'), `${p.id}: pay dates and prices notes`); notes += 2
    // Confetti only after "Use this plan" on a plan that fits, never on a shortfall.
    assert.ok(!renderPhone({ ...f0, cheered: true }).includes('data-confetti'), `${p.id}: confetti before the plan is used`)
    for (const k of [COMBOS[0], COMBOS[2]]) {
      const used0 = reduce({ ...f0, ...k, cheered: true }, { type: 'usePlan' })
      assert.equal(renderPhone(used0).includes('data-confetti'), fitsOf(compute(used0).plan), `${p.id} ${k.cur}: confetti only on a plan that fits`)
    }
    // Every picker sheet opens, selects and closes: What I know, the question card, Build it yourself.
    const starts = [{ ...initialState(p.id), screen: 'questions', sheet: 'known' }, { ...initialState(p.id), screen: 'questions' }, { ...f0, screen: 'manual' }]
    for (const st3 of starts) for (const c of checkPage(st3, `${p.id} pickers ${st3.screen}`).filter((x) => x.data.act === 'pickOpen')) {
      let o = reduce(st3, actionFrom(c.data))
      assert.equal(o.sheet, 'pick', `${p.id}: ${c.data.id} opens no sheet`)
      const inSheet = checkPage(o, `${p.id} sheet ${c.data.id}`).filter((x) => x.data.act === 'pickSet' || x.data.act === 'pickName')
      const pick = inSheet[inSheet.length - 1]
      o = reduce(o, actionFrom(pick.data, pick.data.act === 'pickName' ? 'Test bank' : undefined))
      o = reduce(o, { type: 'pickDone' })
      assert.notEqual(o.sheet, 'pick', `${p.id}: ${c.data.id} does not close on Done`)
      checkPage(o, `${p.id} after ${c.data.id}`)
      pickers++
    }
  }
  let y = finishedState('youssef'); y = { ...y, log: y.log.filter((e) => e.q !== 'debts.rank'), screen: 'rank' }
  assert.ok(renderPhone(y).includes('data-drag='), 'the owed list can be dragged')
  const order = rankOrder(compute(y), y)
  y = reduce(y, { type: 'rankMove', id: order[0], n: '2' })
  assert.equal(rankOrder(compute(y), y)[2], order[0], 'a drop moves the item'); used.add('rankMove')
  // A topic that closes checks its segment (no toast) and is announced.
  let k = { ...initialState('karim'), screen: 'questions' }
  let kPrev = k
  for (let i = 0; i < 40 && !k.cleared; i++) { const q = freshOf(compute(k), k)[0]; if (!q) break; kPrev = k; k = reduce(k, personaAnswer(personOf('karim'), k, q.id) ? { type: 'qPersona', id: q.id } : { type: 'qLater', id: q.id }) }
  assert.ok(k.cleared && renderPhone(k).includes(`class="seg done just" data-topic="${k.cleared}"`) && !renderPhone(k).includes('class="toast'), 'a finished topic checks its segment, with no toast')
  assert.ok(announce(kPrev, k).includes(`${tr(`topic.${k.cleared}`)}: done`), 'a finished topic is announced')
  const ok = PEOPLE.map((p) => finishedState(p.id)).find((x) => compute(x).plan.status === 'ok' && fitsOf(compute(x).plan))
  const ch = press(ok, 'cheer'); assert.ok(ch.cheered && !renderPhone(ch).includes('cheer-title'), 'the first plan is cheered once')
  assert.ok(/class="screen"[^>]*inert/.test(renderPhone(ok)) && renderPhone(ok).includes('cheer-title'), 'the cheer is a sheet over an inert screen')
  const bk = reduce(ok, { type: 'back' }); assert.ok(bk.cheered && bk.screen === 'plan' && !renderPhone(bk).includes('cheer-title'), 'Back closes the cheer and stays on the plan')
  assert.ok(/was .* now /i.test(announce({ ...k, move: null }, { ...k, move: { was: 100000, now: 50000 } })), 'the capsule move is announced')
  { const y0 = { ...finishedState('youssef'), screen: 'rank' }; const id = rankOrder(compute(y0), y0)[1]; const y1 = reduce(y0, { type: 'rankUp', id })
    assert.equal(announce(y0, y1, { type: 'rankUp', id }), 'Moved to position 1.', 'a reorder is announced') }
  { const q = compute(k).plan.questions.find((x) => x.fields.some((f) => f.kind === 'amount' && !f.optional))
    if (q) { const f0 = q.fields.find((f) => f.kind === 'amount' && !f.optional); const bad = reduce({ ...k, form: { ...k.form, [q.id]: { [f0.key]: '-5' } } }, { type: 'fSave', id: q.id })
      if (bad.formErr[q.id]) assert.ok(announce(k, bad).length > 0, 'a refused answer is announced') } }
  for (const a of [{ type: 'finish' }, { type: 'restart' }, { type: 'persona', id: 'salma' }]) {
    const r = reduce({ ...initialState('karim'), lang: 'ar', theme: 'dark' }, a); assert.ok(r.lang === 'ar' && r.theme === 'dark', `${a.type} keeps the language and theme`)
  }
  { const yy = finishedState('youssef'); const g = compute(yy).plan.alloc.lines.find((l) => l.conv?.via?.kind === 'gold')
    assert.ok(g && (renderPhone({ ...yy, sheet: `line:${g.id}` }).includes("Valued at one market price; a dealer&#39;s buying price is lower.") || renderPhone({ ...yy, sheet: `line:${g.id}` }).includes("Valued at one market price; a dealer's buying price is lower.")), 'a gold line says it is valued at one market price') }
  { const { profile } = compute(finishedState('mona')); const v = profile.incomes[0]
    const two = { ...profile, incomes: [{ ...v, stability: 'variable', byMonth: undefined }, { ...v, id: `${v.id}x`, label: 'Second job', stability: 'variable', byMonth: undefined }] }
    const q = buildPlan(two, SNAPSHOT).questions.find((x) => x.id === 'income.slowTogether')
    assert.ok(q && q.ask === 'Do your slow months usually come at the same time?', 'the slow-months question is asked for two varying incomes')
    assert.ok(text(questionForm(q, {}, [], null)).includes('Not sure') && questionForm(q, {}, [], null).includes('role="group"'), 'it renders from its fields')
    setLang('ar'); const before = MISSING.size; const ar = questionForm(q, {}, [], null); setLang('en')
    assert.equal(MISSING.size, before, 'the slow-months question is drafted in Arabic'); assert.ok(!/[A-Za-z]{3}/.test(text(ar).replace(/⁦[^⁩]*⁩/g, '')), 'and shows no English') }
  let m = { ...finishedState('karim'), screen: 'manual' }
  m = press(m, 'manEdit', () => true, '7600'); assert.ok(compute(m).profile.spend.some((x) => x.value?.amt === 7600), 'a held line changed in Build it yourself is the same record')
}

if (process.env.TIMES) console.error('5. Arabic', ((Date.now() - T00) / 1000).toFixed(1))
// ---------- 5. Arabic (decision D37): the draft, the held texts, the same plan ----------
let arRenders = 0
{
  const C = await import('./copy.js')
  const A = await import('./copy.ar.js')
  const { REFERENCE } = await import('./engine/reference.js')
  const { DEMO_REFERENCE } = await import('./demo-people.js')
  for (const k of A.HELD) assert.ok(!(k in A.STR_AR), `held key ${k} has an Arabic string`)
  assert.equal(A.HELD.size, 16, 'the held list: 13 keys left after the onboarding (consent, bank-message and reminder texts went with it) plus the three legal-risk sentences of the proposed order')
  // Every string in both languages: each interface key has a draft or is held, and the draft has no stray key.
  for (const k of Object.keys(C.STR)) assert.ok(k in A.STR_AR || A.HELD.has(k), `no Arabic draft for ${k}`)
  for (const k of Object.keys(A.STR_AR)) assert.ok(k in C.STR, `an Arabic string for a key that no longer exists: ${k}`)
  for (const [k, v] of [...Object.entries(A.STR_AR), ...Object.entries(A.ENGINE_AR)]) assert.ok(!/قرض|قروض/.test(v), `Arabic copy uses the word for loan: ${k}`)
  for (const [k, v] of Object.entries(C.STR)) assert.ok(!/\bloans?\b/i.test(v), `copy uses the word "loan": ${k}`)
  { const y = { ...finishedState('youssef'), log: finishedState('youssef').log.filter((e) => e.q !== 'debts.rank'), screen: 'rank', lang: 'ar' }
    assert.ok(/<span lang="en" dir="ltr">[^<]+<\/span> \(هذا النص ينتظر/.test(renderPhone(y)), 'a held text is marked lang="en" in Arabic') }
  assert.ok(renderPhone({ ...initialState(), mode: 'app', screen: 'start' }).includes('<span lang="ar" dir="rtl">العربية</span>'), 'the Arabic word is marked lang="ar" in English')
  for (const tpl of Object.keys(A.ENGINE_AR)) assert.ok(!A.HELD_TEXT.test(tpl), `held engine text drafted: ${tpl}`)
  const sources = [...Object.values(SNAPSHOT.fx).map((v) => v.src), ...[...REFERENCE, ...DEMO_REFERENCE].map((r) => r.src.split(':')[0]), SNAPSHOT.gold?.src, SNAPSHOT.gold?.local21k?.src, SNAPSHOT.safeReturn?.src, SNAPSHOT.liquidRate?.src].filter(Boolean)
  C.MISSING.clear()
  const ownAll = new Set()
  const arScan = (s, p, html, tag) => {
    // No Latin letters except the person's own records, words and names, currency codes, held texts, sources and notes.
    const c = compute(s)
    const own = []
    const walk = (x) => { if (Array.isArray(x)) x.forEach(walk); else if (x && typeof x === 'object') for (const [k, v] of Object.entries(x)) { if (k === 'options') continue; if (['label', 'creditor', 'quote', 'name', 'personName', 'installmentProviderName'].includes(k) && typeof v === 'string' && v) own.push(v); else walk(v) } }
    walk([c.profile, c.start, c.app]); own.push(p.name)
    own.forEach((o) => ownAll.add(o))
    let w = unescape(text(html.replace(/<span lang="en" dir="ltr">[\s\S]*?<\/span>/g, ' ').replace(/<(p|span|small|div) class="[^"]*(reviewer|initial|lang-toggle)[^"]*"[^>]*>[\s\S]*?<\/\1>/g, ' '))).replace(/⁦[^⁩]*⁩/g, ' ')
    for (const o of [...own, ...sources].filter(Boolean).sort((a, b) => b.length - a.length)) w = w.split(o).join(' ')
    w = w.replace(/\b[A-Z]{3}\b/g, ' ')
    const latin = w.match(/[A-Za-z][A-Za-z'’ ,.-]*/)
    if (latin) assert.fail(`${tag}: English left in the Arabic page: "${latin[0].trim()}" in …${w.slice(Math.max(0, latin.index - 40), latin.index + 40).replace(/\s+/g, ' ')}…`)
  }
  // The question flow in Arabic: each of the four starts walked to the plan, every step scanned (sheets included).
  for (const id of START_IDS) tileWalk(id, 'ar', 'lab', (st) => { arScan(st, personOf(id), renderPhone(st), `${id} ar walk ${st.screen} ${st.sheet ?? ''}`); arRenders++ })
  for (const p of PEOPLE) {
    const stages = [initialState(p.id), finishedState(p.id)]
    for (const st of stages) {
      const en = compute(st).plan
      assert.equal(compute({ ...st, lang: 'ar' }).plan.meta.inputHash, en.meta.inputHash, `${p.id}: the input hash changes with the language`)
      C.setLang('ar'); const again = buildPlan(compute(st).profile, SNAPSHOT, { sensitivity: false, reference: p.reference }); C.setLang('en')
      assert.equal(again.meta.inputHash, buildPlan(compute(st).profile, SNAPSHOT, { sensitivity: false, reference: p.reference }).meta.inputHash, `${p.id}: the engine reads the language`)
    }
    for (const st of [...stages, { ...stages[1], cur: 'KWD', country: 'DE' }]) for (const [screen] of SCREENS) {
      const s = { ...st, lang: 'ar', screen, cheered: true }
      checkPage(s, `${p.id} ar ${screen}`)
      arRenders++
      const html = renderPhone(s)
      if (screen !== 'start') assert.ok(html.includes('data-draft="1"'), `${p.id} ar ${screen}: no draft mark`)
      assert.ok(html.startsWith('<div class="frame" dir="rtl" lang="ar">'), `${p.id} ar ${screen}: the frame is not right to left`)
      arScan(s, p, html, `${p.id} ar ${screen}`)
    }
  }
  for (const p of PEOPLE) {
    const f = { ...finishedState(p.id), lang: 'ar', cheered: true }
    const plan = compute(f).plan
    const sheets = [...plan.alloc.lines.map((l) => `line:${l.id}`), ...['needs', 'known', 'owed', 'living', 'starter', 'reserve', 'goals', 'free', 'held'].map((x) => `step:${x}`), 'whatif:0', 'whatif:1', 'leave', 'known', 'outside:template', 'outside:copy', ...(compute(f).app.goals ?? []).map((g) => `edit:${g.id}`)]
    for (const sh of sheets) { const st = { ...f, sheet: sh }; checkPage(st, `${p.id} ar sheet ${sh}`); arScan(st, p, renderPhone(st), `${p.id} ar sheet ${sh}`); arRenders++ }
    const q0 = { ...initialState(p.id), screen: 'questions', lang: 'ar' }
    for (const q of compute(q0).plan.questions.filter((x) => opensSheet(x)).slice(0, 3)) { const st = { ...q0, sheet: `rec:${q.id}` }; checkPage(st, `${p.id} ar record ${q.id}`); arScan(st, p, renderPhone(st), `${p.id} ar record ${q.id}`); arRenders++ }
    for (const tp of topicsFor(fullPlan(f))) { checkPage({ ...f, sheet: 'ask', ask: { topic: tp.id, text: '', miss: false } }, `${p.id} ar ask ${tp.id}`); arRenders++ }
    checkPage({ ...f, sheet: 'ask' }, `${p.id} ar ask list`); arRenders++
    for (const st of [{ ...f, screen: 'questions', sheet: 'known' }, { ...q0 }]) for (const c of checkPage(st, `${p.id} ar pickers`).filter((x) => x.data.act === 'pickOpen')) { checkPage(reduce(st, actionFrom(c.data)), `${p.id} ar sheet ${c.data.id}`); arRenders++ }
    { let t = { ...q0, intent: 'save', opened: false }; t = reduce(reduce(t, { type: 'tellText', value: 'الإيجار ٤٠٠٠ في الشهر' }), { type: 'openerGo' }); checkPage(t, `${p.id} ar tell`); arScan(t, p, renderPhone(t), `${p.id} ar tell`); arRenders++ }
  }
  // ---------- 6. The app mockup (mockup.html, state.mode 'app') ----------
  const REVIEWER = /For the reviewer|Under the hood|SIMULATION:|Simulation:|class="[^"]*reviewer|data-draft-gloss/i
  const LAB_ONLY = new Set(['persona', 'finish', 'restart', 'labCur', 'labCountry', 'income', 'theme', 'chooser', 'jump', 'strategy', 'horizon', 'labReset', 'states', 'tab'])
  const app0 = { ...initialState(), mode: 'app', screen: 'start' }
  const appPage = (st, p, tag) => {
    const ctls = checkPage(st, tag)
    const html = renderPhone(st)
    appPages++
    if (REVIEWER.test(html)) assert.fail(`${tag}: reviewer-only text in the app: ${html.match(new RegExp(`.{0,40}(${REVIEWER.source}).{0,40}`, 'i'))?.[0]}`)
    const screen = html.split('<div class="screen"')[1]?.split(/<div class="test-fab"|<div class="sheet/)[0] ?? ''
    for (const m of screen.matchAll(/<button([^>]*)>/g)) {
      const act = m[1].match(/data-act="([^"]+)"/)?.[1]
      if (/class="btn helper"/.test(m[1])) assert.ok(act === 'qPersona', `${tag}: a helper chip that is not a test helper`)
      else if (LAB_ONLY.has(act) && st.screen !== 'start') assert.fail(`${tag}: a tester control (${act}) inside the journey`)
    }
    if (p && !p.answers.length) assert.ok(!html.includes('btn helper'), `${tag}: a test helper for a person with no recorded answers`)
    // The Test menu is a button in the top bar (never floating over the page, so it cannot cover a primary button).
    if (st.screen === 'start') assert.ok(!html.includes('data-id="test"'), `${tag}: a Test menu on the person chooser`)
    else { const at = html.indexOf('data-act="sheet" data-id="test"'); assert.ok(at > 0 && at < html.indexOf('<div class="screen"'), `${tag}: the Test menu is not in the top bar`) }
    assert.ok(!html.includes('test-fab'), `${tag}: a floating Test menu`)
    if (st.lang === 'ar' && p) { arScan(st, p, html, tag); arRenders++ }
    return ctls
  }
  for (const lang of ['en', 'ar']) {
    const st = { ...app0, lang }
    appPage(st, null, `app chooser ${lang}`)
    const html = renderPhone(st)
    for (const p of APP_PEOPLE) assert.ok(html.includes(`data-act="persona" data-id="${p.id}"`), `the chooser offers ${p.id}`)
    for (const id of START_IDS) assert.ok(text(html).includes(tr(`people.${id}.tag`)) || lang === 'ar', `the chooser tags start ${id}`)
    assert.ok(!html.includes('class="appbar"'), 'the chooser has no journey top bar')
    if (lang === 'ar') { const w = unescape(text(html.replace(/<span lang="en" dir="ltr">[\s\S]*?<\/span>/g, ' '))).replace(/\b[A-Z]{3}\b/g, ' '); assert.ok(!/[A-Za-z]{2}/.test(w), `the chooser in Arabic shows English: ${w.match(/.{0,30}[A-Za-z]{2}.{0,30}/)?.[0]}`) }
  }
  for (const p of APP_PEOPLE) for (const lang of ['en', 'ar']) {
    const st = reduce({ ...app0, lang }, { type: 'persona', id: p.id })
    assert.ok(st.mode === 'app' && st.screen === 'budget' && st.lang === lang, `${p.id}: choosing a person starts on the Budget page in app mode`)
    for (const [id] of JOURNEY) appPage({ ...st, screen: id }, p, `app ${p.id} ${lang} ${id}`)
    const late = reduce(st, { type: 'jump', to: 'plan' })
    for (const id of ['plan', 'dates', 'prices', 'manual']) appPage({ ...late, screen: id }, p, `app ${p.id} ${lang} late ${id}`)
  }
  used.add('persona'); used.add('jump')
  { let k = reduce(app0, { type: 'persona', id: 'mohamed' }); k = { ...k, screen: 'questions' }
    assert.ok(!renderPhone(k).includes('btn helper'), 'no test helper on the question card in the app')
    k = press(k, 'sheet', (c) => c.data.id === 'test')
    const before = k.log.length; k = press(k, 'qPersona'); assert.ok(k.log.length > before && k.sheet === null, 'the Test menu fills the recorded answer') }
  for (const lang of ['en', 'ar']) {
    let m = reduce(reduce({ ...app0, lang }, { type: 'persona', id: 'youssef' }), { type: 'jump', to: 'plan' })
    m = press(m, 'sheet', (c) => c.data.id === 'test'); assert.equal(m.sheet, 'test', 'the Test menu opens')
    const open = (x) => (x.sheet === 'test' ? x : { ...x, sheet: 'test' })
    const acts = checkPage(m, `app menu ${lang}`).filter((c) => renderPhone(m).split('<div class="sheet')[1]?.includes(`data-act="${c.data.act}"`))
    for (const c of acts) {
      const next = reduce(m, actionFrom(c.data))
      if (c.data.act === 'persona') assert.ok(next.pid === c.data.id && next.mode === 'app' && next.lang === lang, 'switch person keeps app mode and language')
      else if (c.data.act === 'jump') assert.equal(next.screen, c.data.to, `jump to ${c.data.to}`)
      else if (c.data.act === 'restart') assert.ok(next.screen === 'budget' && next.mode === 'app', 'restart this person')
      else if (c.data.act === 'chooser') assert.equal(next.screen, 'start', 'back to the people')
      else if (c.data.act === 'labCur' && c.data.id !== compute(m).plan.cur) assert.equal(compute(next).plan.cur, c.data.id, `plan currency ${c.data.id}`)
      else if (c.data.act === 'labCountry' && c.data.id !== compute(m).start.country) assert.equal(compute(next).start.country, c.data.id, `country ${c.data.id}`)
      else if (c.data.act === 'income') assert.notEqual(compute(next).plan.alloc.income, compute(m).plan.alloc.income, 'income up or down')
      else if (c.data.act === 'theme' || c.data.act === 'setLang') assert.ok(next.theme === (c.data.act === 'theme' ? c.data.id : m.theme) && next.lang === (c.data.act === 'setLang' ? c.data.id : lang), `${c.data.act} ${c.data.id}`)
      else if (c.data.act === 'sheetClose') assert.equal(next.sheet, null, 'the menu closes')
      if (next !== m) appPage(open(next).screen === 'start' ? next : open(next), null, `app menu ${lang} after ${c.data.act}`)
      used.add(c.data.act)
    }
  }
  // Start empty (start C): the Budget page, an intent, every question answered through its fields, the plan, leaving
  // and coming back on the question card with everything kept.
  { let e = reduce(app0, { type: 'persona', id: 'omar' })
    e = press(e, 'intent', (c) => c.data.id === 'save'); e = press(e, 'openerSkip', (c) => c.where === 'phone')
    e = answerAll(e, 'app omar', (x, q, round) => appPage(x, personOf('omar'), `app omar question ${round}`))
    assert.ok(compute(e).plan.status !== 'needs_info', `Start empty reaches a plan (${compute(e).plan.status})`)
    for (const id of ['rank', 'trims', 'plan', 'dates', 'prices', 'manual']) appPage({ ...e, screen: id, cheered: true }, personOf('omar'), `app omar ${id}`)
    const away = reduce(reduce({ ...e, screen: 'plan', cheered: true }, { type: 'close' }), { type: 'leave' })
    assert.ok(away.screen === 'questions' && away.welcome && compute(away).plan.meta.inputHash === compute(e).plan.meta.inputHash, 'leaving and coming back keeps everything')
    for (const [id] of JOURNEY) { const w = text(renderPhone({ ...reduce(app0, { type: 'persona', id: 'omar' }), screen: id })); const bad = w.match(/0 so far|Another income|: 0 accounts|already filled in|Here is what you wrote/); if (bad) assert.fail(`Start empty ${id}: "${bad[0]}"`) } }
  used.add('chooser')
  // ---------- 7. Credit cards (D40), what could not be placed, living short ----------
  const pageIn = (st, p, tag) => (st.mode === 'app' ? appPage(st, p, tag) : (checkPage(st, tag), st.lang === 'ar' && arScan(st, p, renderPhone(st), tag)))
  for (const [pid, mode] of [['nour', 'full'], ['karim', 'carry']]) for (const lang of ['en', 'ar']) for (const m of ['lab', 'app']) {
    const f = { ...finishedState(pid), lang, mode: m, cheered: true }
    const plan = compute(f).plan
    const k = plan.cards.find((x) => x.mode === mode && x.lineIds.length >= 2)
    assert.ok(k && !k.assumed, `${pid}: a card ${mode === 'full' ? 'paid in full' : 'carrying a balance'} with two costs on it`)
    const tag = `${pid} card ${lang} ${m}`
    const pages = { plan: { ...f, screen: 'plan', fold: ['cards', 'lines'] }, sheet: { ...f, screen: 'plan', sheet: `line:${k.lineIds[0]}` }, manual: { ...f, screen: 'manual' }, dates: { ...f, screen: 'dates' }, known: { ...f, screen: 'questions', sheet: 'known' } }
    for (const [n, st] of Object.entries(pages)) pageIn(st, personOf(pid), `${tag} ${n}`)
    const h = Object.fromEntries(Object.entries(pages).map(([n, st]) => [n, renderPhone(st)]))
    assert.ok(h.plan.includes(`data-card="${k.id}"`) && h.plan.includes(`data-card-mode="${mode}"`), `${tag}: Your cards shows the card and how it is paid`)
    assert.ok(h.plan.includes('data-learn="cards"'), `${tag}: the card teaching note`)
    if (k.growthText) assert.ok(new RegExp(`banner ${plan.status === 'shortfall' ? 'bad' : 'warn'}" data-card-warn`).test(h.plan), `${tag}: a growing balance is amber`)
    if (lang === 'en') {
      assert.ok(text(h.plan).includes(`on ${k.label}`), `${tag}: a line on the card carries the tag`)
      for (const x of ['Limit', 'Owed', 'Available', 'Charged to cards, not paid yet']) assert.ok(text(h.plan).includes(x), `${tag}: ${x}`)
      assert.ok(text(h.sheet).includes("Counted as this month's spending. The money leaves your account when the card is paid"), `${tag}: the line sheet says when the money leaves`)
    }
    assert.ok(h.sheet.includes(`data-on-card="${k.id}"`) && h.manual.includes('paidwith|man|'), `${tag}: the line sheet and Build it yourself`)
    const due = plan.cashflow.periods.flatMap((p) => p.due)
    for (const id of k.lineIds) { const l = plan.alloc.lines.find((x) => x.id === id); assert.ok(!due.some((d) => d.label === l.label), `${tag}: ${l.label} shown as cash on its own day`) }
    assert.ok(due.some((d) => d.label.startsWith(k.label) && (!k.dueDay || Number(d.date.slice(8)) === k.dueDay)), `${tag}: the card payment on its due day`)
  }
  { let w = { ...finishedState('nour'), screen: 'manual', cheered: true }
    const id = 'spend.lifestyle.1'
    w = press(w, 'pickOpen', (c) => c.data.id === `paidwith|man|${id}`); w = press(w, 'pickSet', (c) => c.data.key === 'card.cc'); w = press(w, 'pickDone')
    assert.ok(compute(w).plan.cards[0].lineIds.includes(id), 'paid with the card in Build it yourself')
    w = press(w, 'pickOpen', (c) => c.data.id === `paidwith|man|${id}`); w = press(w, 'pickSet', (c) => c.data.key === 'cash'); w = press(w, 'pickDone')
    assert.ok(!compute(w).plan.cards[0].lineIds.includes(id), 'and back to cash or account') }
  { let q = { ...finishedState('youssef'), screen: 'questions', cheered: true }
    const ids = compute(q).plan.questions.filter((x) => /^card\.(inFull|costs|due):/.test(x.id)).map((x) => x.id)
    assert.equal(ids.length, 3, 'Youssef has the three card questions')
    assert.ok(ids.every((x) => recordKindOf(compute(q).plan.questions.find((y) => y.id === x)) === 'card'), 'answered in the Card sheet')
    q = reduce({ ...q, form: { ...q.form, [ids.find((x) => x.startsWith('card.inFull'))]: { choice: 'No', payment: '1500' } } }, { type: 'fSave', id: ids.find((x) => x.startsWith('card.inFull')) })
    const costs = compute(q).plan.questions.find((x) => x.id.startsWith('card.costs'))
    pageIn({ ...q, skip: Object.fromEntries(compute(q).plan.questions.filter((x) => x.id !== costs.id).map((x) => [x.id, 'unsure'])) }, personOf('youssef'), 'card costs on the card')
    q = reduce({ ...q, form: { ...q.form, [costs.id]: { choice: [costs.fields[0].options[0]] } } }, { type: 'fSave', id: costs.id })
    q = reduce({ ...q, form: { ...q.form, [ids.find((x) => x.startsWith('card.due'))]: { day: '12' } } }, { type: 'fSave', id: ids.find((x) => x.startsWith('card.due')) })
    const k = compute(q).plan.cards[0]
    assert.ok(k.mode === 'carry' && !k.assumed && k.lineIds.length === 1 && k.dueDay === 12, `the card questions are applied: ${JSON.stringify([k.mode, k.assumed, k.lineIds, k.dueDay])}`) }
  for (const lang of ['en', 'ar']) {
    const f = finishedState('karim'); let r = { ...f, lang, log: [...f.log, { q: 'card.balance:card.credit', by: 'remove' }], cheered: true }
    const q = compute(r).plan.questions.find((x) => x.id.startsWith('card:removed.'))
    assert.ok(q && compute(r).plan.warnings.some((w) => w.code === 'paid_by_cleared'), 'a removed card asks about what it carried and says its costs are cash now')
    for (const st of [{ ...r, screen: 'plan' }, { ...r, screen: 'questions', sheet: 'known' }]) { pageIn(st, personOf('karim'), `removed card ${lang} ${st.screen}`); assert.ok(renderPhone(st).includes('data-not-placed'), `removed card ${st.screen}: shown, never hidden`) }
    pageIn({ ...r, screen: 'questions', skip: Object.fromEntries(compute(r).plan.questions.filter((x) => x.id !== q.id).map((x) => [x.id, 'unsure'])) }, personOf('karim'), `removed card question ${lang}`)
    r = reduce({ ...r, form: { ...r.form, [q.id]: { choice: q.fields[0].options[0] } } }, { type: 'fSave', id: q.id })
    assert.ok(!compute(r).plan.questions.some((x) => x.id === q.id), 'the removed card question can be answered')
  }
  for (const lang of ['en', 'ar']) for (const m of ['lab', 'app']) for (const st of [{ screen: 'plan' }, { screen: 'questions', sheet: 'known' }]) {
    const s = { ...finishedState('lena'), lang, mode: m, ...st, cheered: true }
    pageIn(s, personOf('lena'), `not placed ${lang} ${m} ${st.screen}`)
    assert.ok(renderPhone(s).includes('data-not-placed="1"'), `lena ${st.screen}: what could not be placed is shown`)
    if (lang === 'en') assert.ok(text(renderPhone(s)).includes('I could not place this yet: Fuel'), 'with what the person said')
  }
  { const opts = ['Keep what I have', 'The new one is already inside "Internet bundle"', 'Replace "Internet bundle" with separate amounts', 'None of these: I will add it myself']
    const q = { id: 'card:demo', fields: [{ key: 'choice', kind: 'choice', label: 'Which is right?', options: opts }, { key: 'amount', kind: 'amount', label: 'Amount', cur: 'EGP', optional: true, when: { key: 'choice', is: [opts[2]] } }] }
    assert.ok(!questionForm(q, { choice: opts[0] }, [], null).includes('<input') && questionForm(q, { choice: opts[2] }, [], null).includes('<input'), 'an option that needs an amount shows its field inline')
    for (const o of opts) assert.ok(text(questionForm(q, {}, [], null)).includes(o.replace(/"/g, '&quot;')) || unescape(text(questionForm(q, {}, [], null))).includes(o), `option shown: ${o}`)
    setLang('ar'); const before = MISSING.size; const ar = unescape(text(questionForm(q, { choice: opts[2] }, [], null))); setLang('en')
    assert.equal(MISSING.size, before, 'the card options are drafted in Arabic'); assert.ok(!/[A-Za-z]{3}/.test(ar.replace(/"[^"]*"|\b[A-Z]{3}\b/g, '')), `and show no English: ${ar}`) }
  { const f = finishedState('salma'); const pl = compute(f).plan
    const stub = { ...pl, status: 'ok', verdict: { ...pl.verdict, fits: false, livingShort: 123400 } }
    const h = headline(stub)
    assert.ok(h.tone === 'warn' && h.living && h.title.startsWith('What you must pay is covered. Your everyday spending as you live now is') && h.next === 'trims', 'the living-short headline')
    assert.ok(!fitsOf(stub) && fitsOf({ ...stub, verdict: { ...stub.verdict, fits: true } }), 'fits decides the happy state') }
  const missing = [...C.MISSING].filter((m) => !(m.startsWith('plain: ') && ownAll.has(m.slice(7))))
  if (missing.length) assert.fail(`strings with no Arabic draft (${missing.length}):\n${missing.join('\n')}`)
  const wide = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].filter(([, sel, body]) => !/table|\.bench|\.wrap|\.device|#lab|\.persona/.test(sel) && /(?:^|;)\s*(?:min-)?(?:width|inline-size)\s*:\s*(\d+)px/.test(body) && Number(body.match(/(?:min-)?(?:width|inline-size)\s*:\s*(\d+)px/)[1]) > 288)
  assert.deepEqual(wide.map((x) => x[1].trim()), [], 'a rule fixes a width wider than a 320 px phone')
}
used.add('qRemove')
{
const unused = [...HANDLED].filter((h) => !used.has(h))
assert.deepEqual(unused, [], `actions neither the walk nor the scripted paths used: ${unused.join(', ')}`)
}
assert.equal(demoOff.size, 0, `controls tagged "not part of this demo": ${[...demoOff.keys()].join('; ')}`)
const unseen = [...HANDLED].filter((h) => !seenActs.has(h))
assert.deepEqual(unseen, [], `handlers no rendered screen offers: ${unseen.join(', ')}`)

console.log(`page smoke test: ${painted} pages painted with the app's own classes, every class defined; ${tileWalks} walks to the plan with only tiles, amounts, Continue and Skip (${tileSteps} screens); document 25 rules on ${qPages} question-flow pages; ${sweep} renders in the sweep (${(tSweep / 1000).toFixed(1)}s); random walk ${walked} steps over ${WALKERS.length} people (${(tWalk / 1000).toFixed(1)}s), restarting every 300 steps, ${visited.size} of ${SCREENS.length} screens reached; ${scripted} scripted presses on rare paths; ${viaFields} questions answered through their fields (${refusedShown} bad values refused and shown); the four starts each reach a plan; ${renders} renders in all, Back checked from every walk step; all ${HANDLED.size} actions offered and used; ${topics} Ask Buddgy answers checked figure by figure; ${pickers} picker sheets opened, chosen and closed; ${notes} teaching notes found where they apply; ${arRenders} Arabic renders, every interface string drafted or held, the same plan in both languages; accessibility checks on ${a11yPages} rendered pages; app mockup: ${appPages} pages; ${estChecks} estimates accepted, each moving the outgo by exactly the amount shown; no removed onboarding screen, action or string reachable; no "loan" in any text; no control tagged "not part of this demo"; no crash, no broken value, no dead control`)
