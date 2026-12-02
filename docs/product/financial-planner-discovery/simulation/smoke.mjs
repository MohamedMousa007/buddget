// The page's own test, in Node: renders every screen for every person at every step and version, then drives the
// page with a seeded random walk built only from the controls actually on screen.
//   node docs/product/financial-planner-discovery/simulation/smoke.mjs        (STEPS=3000 per person by default)
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { SCREENS, renderPhone, renderLab, renderNav, announce } from './view.js'
import { initialState, finishedState, reduce, actionFrom, rereadOf, HANDLED, SCREEN_IDS, STATE_VIEWS, JOURNEY } from './state.js'
import { compute, manualPlan, queueOf, fullPlan, mustOf, leftOf, personaAnswer, rankOrder, personOf, fitsOf } from './model.js'
import { topicsFor, explain } from './engine/explain.js'
import { fmt } from './engine/money.js'
import { dayY, STR, setLang, MISSING, headline, t as tr } from './copy.js'
import { questionForm } from './screens/fields.js'
import { buildPlan } from './engine/plan.js'
import { SNAPSHOT } from './data/snapshot.js'
import { OTHER_CURRENCIES } from './places.js'
import { PEOPLE, APP_PEOPLE, EMPTY } from './demo-people.js'
import { SCENARIOS } from './engine/allocate.js'

const here = new URL('.', import.meta.url)
const read = (f) => readFileSync(new URL(f, here), 'utf8')
// Walk length per person. Kept short so the whole run stays well under a minute; the rare paths are scripted below.
const STEPS = Number(process.env.STEPS ?? 700)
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
  if (words.includes('!')) assert.fail(`${tag}: an exclamation mark: ${words.match(/.{0,40}!.{0,20}/)?.[0]}`)
  if (/\d{4}-\d{2}-\d{2}/.test(words)) assert.fail(`${tag}: a YYYY-MM-DD date a person would read: ${words.match(/.{0,40}\d{4}-\d{2}-\d{2}.{0,20}/)?.[0]}`)
  // Where no local prices are held and the plan is not in pounds, Egyptian things appear only from the person's records.
  if (compute(state).plan.n.market.pack !== 'approved' || compute(state).plan.n.market.noLocalPrices) {
    if (compute(state).plan.cur !== 'EGP') {
      const own = JSON.stringify([compute(state).profile, compute(state).proposals]).toLowerCase() // the records and the cards from the person's own words
      for (const w of ['EGP', "gam'eya", 'cheque', 'trust receipt']) if (words.toLowerCase().includes(w.toLowerCase()) && !own.includes(w.toLowerCase())) assert.fail(`${tag}: "${w}" shown for a place with no local prices: ${words.match(new RegExp(`.{0,50}${w}.{0,30}`, 'i'))?.[0]}`)
    }
  }
  const heads = [...phone.split(/<div class="sheet/)[0].matchAll(/<div class="label">([^<]*)</g)].map((m) => m[1].trim().toLowerCase())
  if (new Set(heads).size !== heads.length) assert.fail(`${tag}: a section heading repeats: ${heads.join(' | ')}`)
  const ids = [...`${nav}${phone}${lab}`.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1])
  assert.equal(new Set(ids).size, ids.length, `${tag}: two elements share an id`)
  const [screen, sheet = ''] = phone.split(/<div class="sheet/)
  if (/Step \d+ of \d+/.test(words)) assert.fail(`${tag}: a step count shown to the person`)
  if (/\p{Extended_Pictographic}/u.test(words)) assert.fail(`${tag}: an emoji in the page: ${words.match(/.{0,20}\p{Extended_Pictographic}.{0,20}/u)?.[0]}`)
  // One primary action per screen; none only while the screen is waiting for a choice and says so.
  assert.equal((screen.match(/class="btn primary"/g) ?? []).length, /class="fine wait"/.test(screen) ? 0 : 1, `${tag}: a screen needs exactly one primary button`)
  assert.ok((sheet.match(/class="btn primary"/g) ?? []).length <= 1, `${tag}: a sheet has more than one primary button`)
  assert.ok(SCREEN_IDS.has(state.screen), `${tag}: unknown screen ${state.screen}`)
  const a = compute(state).plan.alloc
  assert.equal(a.lines.reduce((s, l) => s + l.funded, 0) + a.undistributed + a.free, a.income, `${tag}: funded + held + not assigned is not the income`)
  if (state.screen === 'manual') { const m = manualPlan(state).plan.alloc; assert.equal(m.lines.reduce((s, l) => s + l.funded, 0) + m.undistributed + m.free, m.income, `${tag}: manual plan does not add up`) }
  if (phone.includes('data-drag=')) seenActs.add('rankMove') // a dragged row becomes rankMove in app.js
  a11y(phone, tag)
  return [...controls(nav, 'nav'), ...controls(phone, 'phone'), ...controls(lab, 'lab')]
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

// ---------- 1. every screen, every person, every step and version ----------
const t0 = Date.now()
for (const p of PEOPLE) {
  for (let k = 0; k <= p.answers.length; k++) {
    for (const told of [false, true]) {
      for (const scenario of SCENARIOS) {
        const base = { ...finishedState(p.id), told: told && Boolean(p.candidates), log: p.answers.slice(0, k).map((a, i) => ({ q: a.q, by: 'persona', i })), scenario, how: told ? p.narrative?.mode ?? 'ask' : 'ask' }
        // Every screen in the default version; the other two versions on the screens whose figures they change.
        for (const [screen] of SCREENS) if (scenario === 'chosen' || ['plan', 'trims', 'dates', 'picture', 'rank', 'manual'].includes(screen)) checkPage({ ...base, screen }, `${p.id} k=${k} told=${told} ${scenario} ${screen}`)
      }
    }
  }
  const full = finishedState(p.id)
  for (const view of STATE_VIEWS) for (const saved of [false, true]) checkPage({ ...full, screen: 'states', view, saved }, `${p.id} states ${view}`)
  for (const l of compute(full).plan.alloc.lines) checkPage({ ...full, sheet: `line:${l.id}` }, `${p.id} sheet ${l.id}`)
  for (const t of ['needs', 'known', 'owed', 'living', 'starter', 'costly', 'reserve', 'goals', 'longterm']) checkPage({ ...full, sheet: `step:${t}` }, `${p.id} step ${t}`)
  checkPage({ ...full, sheet: 'leave' }, `${p.id} leave`)
  for (const tab of ['engine', 'before', 'about']) checkPage({ ...full, tab }, `${p.id} tab ${tab}`)
  for (const snap of ['now', 'later']) checkPage({ ...full, snap, screen: 'prices' }, `${p.id} prices ${snap}`)
  for (const income of [-40000, -2000, 2000, 20000]) checkPage({ ...full, edits: { income, strategy: 'snowball', horizon: 12 } }, `${p.id} income ${income}`)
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
for (const p of PEOPLE) for (const combo of COMBOS.slice(1)) for (const base of [{ ...initialState(p.id), how: p.narrative?.mode ?? 'ask', told: Boolean(p.candidates) }, finishedState(p.id)]) {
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
    // The final engine prints no missing value: no sentence says "null" (the page no longer hides any paragraph).
    assert.ok(!ans.paragraphs.some((x) => /\bnull\b/.test(x)) && !/\bnull\b/.test(ans.title), `${p.id} ${tp.id}: an engine sentence says null`)
    for (const n of ans.numbers.filter((x) => x.value !== null && x.value !== undefined)) {
      // The page writes dates as "1 Aug 2027", inside a sentence too; the same figure must still be there.
      const want = String(n.text).replace(/\b\d{4}-\d{2}-\d{2}\b/g, (d) => dayY(d))
      assert.ok(shown.includes(want), `${p.id} ${tp.id}: "${want}" (from ${n.from}) is not in the answer shown`)
      if (typeof n.value === 'number' && /^[A-Z]{3} /.test(n.text)) assert.equal(n.text, fmt(n.value, plan.cur), `${p.id} ${tp.id}: ${n.from} printed differently from the plan`)
    }
    topics++
  }
  const miss = reduce(s0, { type: 'askText', value: 'zzz qqq' })
  assert.ok(miss.ask.miss && renderPhone(miss).includes('I can answer these about your plan'), `${p.id}: an unmatched question lists what can be answered`)
}

// Editing the words (Karim, Arabic): a changed number, a deleted sentence, a new one with an Arabic-Indic number, and one
// with no number. Nothing is saved until a tap; each tapped offer goes through the cards.
{
  // Before any question is answered, so a later answer does not replace the card's amount.
  let s = { ...initialState('karim'), how: 'voice', told: true, screen: 'words' }
  const before = JSON.stringify(compute(s).profile)
  s = reduce(s, { type: 'wEdit' })
  const text = s.wedit.text.replace('٧٥٠٠', '٨٥٠٠').replace('مفيش تحويشة خالص.', '') + ' دفعت ٢٥٠ للدكتور. وكمان حاجات تانية.'
  s = reduce(reduce(s, { type: 'wText', value: text }), { type: 'wCheck' })
  checkPage(s, 'words checked')
  const r = rereadOf(s)
  const rent = r.cards.find((x) => x.status === 'amountChanged')
  assert.ok(rent && rent.from === 7500 && rent.to === 8500, 'a changed number is offered as an update')
  const gone = r.cards.find((x) => x.status === 'quoteGone')
  assert.ok(gone, 'a deleted sentence is offered as gone')
  assert.ok(r.found.some((x) => x.amount === 250), 'a new number in Arabic-Indic digits is found')
  assert.ok(r.unread.length >= 1, 'a sentence with no number is listed as not read')
  assert.equal(JSON.stringify(compute(s).profile), before, 'nothing is saved by checking')
  const untouched = reduce(s, { type: 'wUse' })
  assert.equal(JSON.stringify(compute({ ...untouched, words: s.words }).profile), before, 'using the new text with no offer tapped changes no card')
  s = reduce(s, { type: 'wPick', id: `card:${rent.id}`, key: 'update' })
  s = reduce(s, { type: 'wPick', id: `card:${gone.id}`, key: 'remove' })
  const fi = r.found.findIndex((x) => x.amount === 250)
  s = reduce(s, { type: 'wPick', id: `found:${fi}`, value: 'health.medical' })
  s = reduce(s, { type: 'wUse' })
  checkPage(s, 'words used')
  const prof = compute(s).profile
  assert.ok(prof.spend.some((x) => x.cat === 'housing.rent' && x.value.amt === 8500), 'the updated amount is saved')
  assert.ok(prof.spend.some((x) => x.cat === 'health.medical' && x.value.amt === 250), 'the new number becomes a card')
  assert.ok(prof.rejected.some((x) => x.id === gone.id), 'the removed card is left out')
  preUsed.push('wEdit', 'wText', 'wCheck', 'wPick', 'wUse', 'askTopic', 'askText')
}
const sweep = renders
const tSweep = Date.now() - t0

// ---------- 1b. every open question answered through its fields, after one bad value ----------
// As check.mjs does for the engine, but through the page: values typed into the form, then "Save my answer".
const synth = (f, k) => f.kind === 'amount' ? String(1000 + 37 * k) : f.kind === 'day' ? '5' : f.kind === 'date' ? '2027-03-01' : f.kind === 'rate' ? '20' : f.kind === 'count' ? '3'
  : f.kind === 'text' ? `Test ${k}` : f.kind === 'choice' ? (f.multi ? (f.ordered ? f.options : [f.options[0]]) : f.options[0]) : undefined
const BAD = { amount: '12a0', day: '40', date: 'soon', rate: 'lots', count: 'two' }
let viaFields = 0
let refusedShown = 0
for (const p of PEOPLE) {
  let s = { ...initialState(p.id), how: p.narrative?.mode ?? 'ask', told: Boolean(p.candidates), decisions: { ...(p.decisions ?? {}) }, screen: 'questions' }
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
      const html = checkPage(tried, `${p.id} refused ${q.id}`) && renderPhone(tried)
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

// ---------- 2. a seeded random walk per person, from the controls on screen ----------
function rng(seed) {
  let a = seed >>> 0
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
}
const TYPED = ['', 'abc', '-5', '1e12', '<b>x</b>', '١٥٠٠', '2500', '0', '999999999', '12.50', '3,200', ' 700 ']
const RARE = new Set(['persona', 'restart', 'finish', 'tab', 'theme', 'states', 'income', 'strategy', 'horizon', 'labReset'])
const RESETS = new Set(['restart', 'finish'])
// Adding records is tested, but a walk that adds hundreds of them measures nothing new and slows every later step.
const ADDS = new Set(['incAdd', 'cardAdd', 'manAdd'])
const visited = new Set()
const used = new Set(preUsed)
let walked = 0
const t1 = Date.now()
for (const [n, p] of PEOPLE.entries()) {
  const rand = rng(20261201 + n)
  // Every 300 steps the walk starts again from another point of the same person's journey, in turn: the start, the
  // finished plan, its questions, and part way (some answers given, the cards not decided) on a random screen.
  let round = 0
  const restart = () => {
    const f = finishedState(p.id)
    const k = Math.floor(rand() * (p.answers.length + 1))
    const starts = [
      () => initialState(p.id),
      () => f,
      () => ({ ...f, screen: 'questions' }),
      () => ({ ...f, decisions: {}, draft: {}, log: f.log.slice(0, k), screen: SCREENS[Math.floor(rand() * SCREENS.length)][0] }),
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
    // Back from here must render too.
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
    if (pick.tag === 'button' && !pick.exempt && !RESETS.has(action.type))  assert.ok(JSON.stringify(next) !== JSON.stringify(state) || (next.err && JSON.stringify(next.err) !== JSON.stringify(state.err)) || (action.type === 'fSave' && next.formErr[action.id]), `${tag}: "${action.type}" ${JSON.stringify(action)} on ${state.screen} changed nothing`)
    state = next
    walked++
  }
  if (process.env.VERBOSE) console.log(`  ${p.id}: ${STEPS} steps, ${((Date.now() - t1) / 1000).toFixed(0)}s so far`)
}
const tWalk = Date.now() - t1


// ---------- 3. rare paths, scripted from the controls on screen ----------
// A random walk reaches these only by luck, so each is driven here by picking the control out of the rendered page.
let scripted = 0
/** Opens a picker sheet by its id, picks a value in it, and taps Done: the way a person uses every picker. */
function choose(state, openId, value) {
  let s = press(state, 'pickOpen', (c) => c.data.id === openId || (openId.endsWith('*') && c.data.id.startsWith(openId.slice(0, -1))))
  assert.equal(s.sheet, 'pick', `scripted: ${openId} did not open its sheet`)
  if (value !== undefined) s = press(s, 'pickSet', (c) => c.data.key === String(value) || c.data.n === String(value))
  s = press(s, 'pickDone')
  assert.equal(s.sheet, null, `scripted: ${openId} did not close on Done`)
  return s
}
function press(state, act, pred = () => true, value) {
  const c = checkPage(state, `scripted ${act}`).find((x) => x.data.act === act && pred(x))
  assert.ok(c, `scripted: no "${act}" control on ${state.screen} for ${state.pid}`)
  const next = reduce(state, actionFrom(c.data, value))
  checkPage(next, `scripted after ${act}`)
  used.add(act)
  scripted++
  return next
}
{
  // Adding and removing: an income, an account, a card and a manual line.
  let s = { ...initialState('hassan'), screen: 'income' }
  s = press(s, 'incAdd'); s = press(s, 'incLabel', () => true, 'Side job'); s = press(s, 'incAmt', (c) => c.data.id.startsWith('inc.added'), '1500')
  assert.equal(compute(s).profile.incomes.length, 2, 'an added income with an amount enters the plan')
  s = press(s, 'incRemove'); assert.equal(compute(s).profile.incomes.length, 1, 'removing it takes it out')
  s = { ...s, screen: 'accounts' }
  s = press(s, 'pickOpen', (c) => c.data.id === 'provider|acc'); s = press(s, 'pickName', () => true, 'Post office'); s = press(s, 'pickDone'); s = press(s, 'accLabel', () => true, 'Post office'); s = press(s, 'accType', (c) => c.data.key === 'savings'); s = press(s, 'accBal', () => true, '2,000')
  s = press(s, 'cardAdd'); s = press(s, 'cardLabel', () => true, 'Shop card'); s = press(s, 'cardType', (c) => c.data.key === 'credit'); s = choose(s, 'account|card|*', 'acc.cash')
  assert.equal(compute(s).profile.cards.find((k) => k.id.startsWith('card.added')).accountId, 'acc.cash', 'the card sits under the account chosen')
  s = press(s, 'cardRemove'); s = press(s, 'accRemove')
  assert.equal(compute(s).profile.accounts.length, 2, 'removing the account takes it out')
  s = { ...s, screen: 'manual' }
  s = press(s, 'manGroup', (c) => c.data.id === 'food'); s = press(s, 'manAdd', (c) => c.data.id === 'food.groceries'); s = press(s, 'manAmt', () => true, '5000')
  assert.ok(manualPlan(s).plan.alloc.lines.some((l) => l.label === 'Groceries' && l.want === 500000), 'a manual line enters the manual plan')
  s = press(s, 'customName', () => true, 'Bus pass'); s = press(s, 'customGroup', (c) => c.data.id === 'transport'); s = press(s, 'customAdd')
  assert.ok(s.man.lines.some((l) => l.label === 'Bus pass' && l.cat.startsWith('transport.')), 'a custom line takes its parent group')
  s = press(s, 'manDel'); s = press(s, 'manDel')
  assert.equal(s.man.lines.length, 0, 'manual lines can be removed')
  // "This looks low" (Dina, through the invented range): "Yes, it is right" closes it.
  s = { ...finishedState('dina'), screen: 'questions' }
  assert.ok(compute(s).plan.questions.some((q) => q.id.startsWith('plausible:')), 'Dina raises "this looks low"')
  s = press(s, 'qKeep'); assert.ok(!compute(s).plan.questions.some((q) => q.id.startsWith('plausible:')), '"Yes, it is right" closes it')
  // "Same as this one?" left open on the cards comes back as a question; a choice closes it.
  s = { ...initialState('tamer'), how: 'typed', told: true, screen: 'questions' }
  const card = compute(s).plan.questions.find((q) => q.id.startsWith('card:'))
  assert.ok(card?.critical, 'an undecided "same as" card comes back as a question that is needed')
  s = { ...s, skip: Object.fromEntries(compute(s).plan.questions.filter((q) => q.id !== card.id).map((q) => [q.id, 'unsure'])) }
  assert.equal(queueOf(compute(s), s)[0].id, card.id, 'and is offered')
  s = press(s, 'fPick', (c) => c.data.n === '0'); s = press(s, 'fSave'); assert.ok(!compute(s).plan.questions.some((q) => q.id.startsWith('card:')), 'choosing closes it')
  assert.equal(compute(s).profile.incomes.length, 1, '"same as Salary: update it" leaves one salary')
  // Ranking what is owed (Youssef, before he ranks): move, then use the order.
  s = finishedState('youssef'); s = { ...s, log: s.log.filter((e) => e.q !== 'debts.rank'), screen: 'rank' }
  assert.ok(compute(s).plan.alloc.rankNeeded, 'Youssef has to rank what he owes')
  s = press(s, 'rankDown'); s = press(s, 'rankUp', (c) => true)
  assert.ok(!compute(s).plan.alloc.rankNeeded && compute(s).plan.alloc.undistributed === 0, 'a move ranks the list and shares out the money held')
  s = { ...s, debtOrder: null }; s = press(s, 'rankUse'); assert.ok(!compute(s).plan.alloc.rankNeeded, '"Use this order" ranks it')
  // A schedule asked as a choice (Salma's software, never said how often).
  s = { ...initialState('salma'), how: 'typed', told: true, decisions: { s6: { answer: 'separate' } }, screen: 'questions' }
  const sch = compute(s).plan.questions.find((q) => q.id.startsWith('schedule'))
  assert.ok(sch, 'Salma is asked how often a cost is paid')
  s = { ...s, skip: Object.fromEntries(compute(s).plan.questions.filter((q) => q.id !== sch.id).map((q) => [q.id, 'unsure'])) }
  s = press(s, 'fPick', (c) => c.data.id === sch.id && c.data.n === '0'); s = press(s, 'fSave')
  assert.ok(!compute(s).plan.questions.some((q) => q.id === sch.id), '"Every month" closes the schedule question')
  // The screen states: a failed save, then Try again.
  s = { ...finishedState('karim'), screen: 'states' }
  s = press(s, 'statesShow', (c) => c.data.id === 'error'); s = press(s, 'retry'); assert.ok(s.saved, 'Try again saves')
  // Prices: a new version, then back to the earlier prices.
  s = { ...finishedState('salma'), screen: 'prices' }
  s = press(s, 'pricesNew'); assert.equal(compute(s).plan.meta.snapshot, 'EG-2026-12-15-invented', 'a new version uses the later prices')
  s = { ...s, screen: 'prices' }; s = press(s, 'pricesOld'); assert.equal(compute(s).plan.meta.snapshot, 'EG-2026-12-01', 'and can go back')
  // The journey itself, start to end, pressing what the walk may not reach.
  s = initialState('karim')
  s = choose(s, 'country|you', 'DE')
  assert.ok(renderPhone(s).includes('No local prices are held for Germany'), 'a country with no pack says so')
  assert.equal(compute(s).plan.cur, 'EGP', 'a country suggests its currency but never sets it')
  s = choose(s, 'plancur|you', 'EUR'); assert.equal(compute(s).plan.cur, 'EUR', 'the suggested currency can be chosen')
  s = press(s, 'pickOpen', (c) => c.data.id === 'plancur|you'); s = press(s, 'pickSearch', () => true, 'kuwait'); assert.ok(renderPhone(s).includes('KWD'), 'the currency list can be searched'); s = press(s, 'pickSet', (c) => c.data.key === 'KWD'); s = press(s, 'pickDone'); assert.equal(compute(s).plan.cur, 'KWD', 'any held currency can be the plan currency')
  s = choose(s, 'country|you', 'EG')
  s = press(s, 'setName', () => true, 'Kareem'); s = { ...s, screen: 'how', history: [...s.history, s.screen] }
  s = press(s, 'pickHow', (c) => c.data.id === 'typed'); s = press(s, 'askInstead')
  assert.equal(s.how, 'ask', '"ask me instead" needs no consent'); assert.equal(s.consent, false, 'and gives none')
  s = press(s, 'back'); s = press(s, 'pickHow', (c) => c.data.id === 'voice'); s = press(s, 'agree')
  assert.ok(s.consent && s.screen === 'income', 'agreeing moves on')
  s = press(s, 'incFreq', (c) => c.data.key === 'biweekly'); s = press(s, 'pickOpen', (c) => c.data.id.startsWith('date|inc')); s = press(s, 'pickNav', (c) => c.data.n === '1'); s = press(s, 'pickNav', (c) => c.data.n === '-1'); s = press(s, 'pickSet', (c) => c.data.key === '2026-12-08'); s = press(s, 'pickDone')
  s = press(s, 'incFreq', (c) => c.data.key === 'irregular'); s = press(s, 'incLow', () => true, '20000')
  s = press(s, 'incFreq', (c) => c.data.key === 'semimonthly'); s = choose(s, 'day|semi|inc.salary|1', 20)
  s = press(s, 'incFreq', (c) => c.data.key === 'weekly'); s = press(s, 'incWeekday', (c) => c.data.n === '4')
  s = press(s, 'incFreq', (c) => c.data.key === 'monthly'); s = choose(s, 'day|inc|inc.salary', 27)
  s = { ...s, screen: 'fixed' }; s = press(s, 'home', (c) => c.data.id === 'rent'); s = choose(s, 'number|kids', 2); s = press(s, 'support', (c) => c.data.id === 'no'); s = press(s, 'owe', (c) => c.data.id === 'yes')
  s = { ...s, screen: 'words' }; s = press(s, 'go', (c) => c.data.to === 'understood')
  s = press(s, 'factRemove', (c) => c.data.id === 'k12'); s = press(s, 'factPut', (c) => c.data.id === 'k12'); s = press(s, 'factEdit', (c) => c.data.id === 'k5'); s = press(s, 'factAmt', (c) => c.data.id === 'k5', '7600'); s = press(s, 'save')
  assert.ok(s.told && compute(s).profile.spend.some((x) => x.value?.amt === 7600), 'the changed amount is what is saved')
  s = { ...s, screen: 'questions' }
  const first = queueOf(compute(s), s)[0].id
  s = press(s, 'qUnsure'); s = press(s, 'qLater'); s = press(s, 'qNone'); s = press(s, 'qUndo'); s = press(s, 'qPersona')
  s = { ...s, skip: Object.fromEntries(compute(s).plan.questions.map((q) => [q.id, 'unsure'])) }; s = press(s, 'qAgain')
  assert.equal(queueOf(compute(s), s).length, compute(s).plan.questions.length, '"ask me those again" brings them back'); void first
  // Life events: several at once, then each gets its own follow-up.
  s = finishedState('karim'); s = { ...s, screen: 'questions' }
  const ev = compute(s).plan.questions.find((q) => q.id === 'events.coming')
  if (ev) {
    s = { ...s, skip: Object.fromEntries(compute(s).plan.questions.filter((q) => q.id !== ev.id).map((q) => [q.id, 'unsure'])) }
    s = press(s, 'fPick', (c) => c.data.n === '0'); s = press(s, 'fSave')
    assert.ok(compute(s).plan.questions.some((q) => q.id.startsWith('event.details:')), 'a chosen event gets its own follow-up')
  }
  s = { ...finishedState('dina'), screen: 'understood', how: 'voice', draft: {} }; s = press(s, 'factKeep', (c) => c.data.id === 'd3'); s = press(s, 'factChoose', (c) => c.data.id === 'd1' && c.data.key === 'update')
  // Trims, the sheet, the last screen, and the panel.
  s = { ...finishedState('karim'), screen: 'trims' }
  s = press(s, 'trimYes'); s = press(s, 'trimUndo'); s = press(s, 'trimNo'); s = press(s, 'trimUndo'); s = press(s, 'scenario', (c) => c.data.id === 'all_trims')
  s = { ...s, screen: 'plan' }; s = press(s, 'fold', (c) => c.data.id === 'lines'); s = press(s, 'sheet', (c) => c.data.id.startsWith('line:')); s = press(s, 'sheetClose'); s = press(s, 'close'); s = press(s, 'stay'); s = press(s, 'close'); s = press(s, 'leave')
  assert.ok(s.screen === 'picture' && s.welcome, 'leaving returns on What Buddgy knows')
  s = { ...s, screen: 'plan' }; s = press(s, 'usePlan'); s = press(s, 'smsOff'); s = press(s, 'smsAgain'); s = press(s, 'smsOn'); s = press(s, 'remind', (c) => c.data.id === 'over'); s = press(s, 'remindDone')
  s = press(s, 'income', (c) => c.data.n === '-2000'); s = press(s, 'strategy', (c) => c.data.id === 'snowball'); s = press(s, 'horizon', (c) => c.data.n === '12'); s = press(s, 'labReset')
  s = press(s, 'tab', (c) => c.data.id === 'about'); s = press(s, 'theme', (c) => c.data.id === 'dark'); s = press(s, 'states'); s = press(s, 'restart'); s = press(s, 'finish')
  // A currency for one amount, including one with no held rate: that money is left out and said so.
  s = { ...initialState('hassan'), screen: 'income' }
  s = choose(s, 'cur|inc|inc.wage', 'USD')
  assert.equal(compute(s).profile.incomes[0].value.cur, 'USD', 'an income can be in its own currency')
  s = choose(s, 'cur|inc|inc.wage', OTHER_CURRENCIES[0])
  assert.ok(compute(s).plan.warnings.some((w) => w.code === 'no_conversion'), 'money with no held rate is left out')
  assert.ok(text(renderPhone(s)).includes('Left out: no exchange rate held'), 'and the page says so')
  s = { ...s, screen: 'accounts' }; s = choose(s, 'provider|acc', 'Banque Misr'); s = choose(s, 'cur|acc|*', 'SAR'); assert.ok(compute(s).profile.accounts.some((x) => x.label === 'Banque Misr' && x.balance.cur === 'SAR'), 'a bank from the list, its balance in its own currency')
  s = { ...s, screen: 'manual' }; s = press(s, 'manGroup', (c) => c.data.id === 'food'); s = press(s, 'manAdd', (c) => c.data.id === 'food.groceries'); s = choose(s, 'cur|man|*', 'KWD'); s = press(s, 'manAmt', () => true, '٥٠')
  assert.ok(compute(s).plan.alloc.lines.some((l) => l.conv?.orig?.cur === 'KWD' && l.conv.orig.amt === 50), 'a manual line in dinars, typed in Arabic-Indic digits, is converted')
  s = { ...finishedState('karim'), screen: 'plan' }; s = press(s, 'askOpen'); s = press(s, 'askTopic', (c) => c.data.id === 'status'); s = press(s, 'askBack'); s = press(s, 'sheetClose')
  s = { ...s, screen: 'words' }; s = press(s, 'wEdit'); s = press(s, 'wCancel')
  s = { ...initialState('layla'), screen: 'questions' }
  const listQ = queueOf(compute(s), s).find((q) => q.fields.some((f) => f.kind === 'list'))
  s = { ...s, skip: Object.fromEntries(compute(s).plan.questions.filter((q) => q.id !== listQ.id).map((q) => [q.id, 'unsure'])) }
  s = press(s, 'fRowAdd', (c) => c.data.n === undefined); s = press(s, 'fRowDel'); assert.ok(!(s.form[listQ.id]?.[listQ.fields.find((f) => f.kind === 'list').key] ?? []).length, 'a row can be removed')
  s = press(finishedState('karim'), 'labCur', (c) => c.data.id === 'KWD'); s = press(s, 'labCountry', (c) => c.data.id === 'DE')
  assert.equal(compute(s).plan.cur, 'KWD', 'the panel switches the plan currency')
  s = { ...finishedState('mona'), screen: 'income' }; s = press(s, 'incMonth', (c) => c.data.n === '5', '7000')
  s = { ...s, screen: 'picture' }; s = press(s, 'go', (c) => c.data.to === 'questions' && c.where === 'phone')
  // Choosing a person from the panel (left out of the walk so each walk stays on one person).
  s = press(finishedState('karim'), 'persona', (c) => c.data.id === 'salma'); assert.equal(s.pid, 'salma', 'the panel switches person')
}

// ---------- 4. the design pass (document 22) ----------
let pickers = 0
let notes = 0
{
  const attr = (html, name) => [...html.matchAll(new RegExp(`${name}="([^"]*)"`, 'g'))].map((m) => m[1])
  for (const p of PEOPLE) {
    const f0 = finishedState(p.id)
    // Reveals: each one is reached and shows a number taken from the plan.
    let r = press({ ...initialState(p.id), screen: 'income' }, 'reveal')
    assert.equal(r.screen, 'reveal', `${p.id}: Money in leads to the reveal`)
    assert.equal(attr(renderPhone(r), 'data-big')[0], unescape(fmt(compute(r).plan.alloc.income, compute(r).plan.cur)), `${p.id}: the reveal shows the plan's income`)
    assert.ok(renderPhone(r).includes('data-learn="days"'), `${p.id}: the per-day moment is taught`)
    if (p.candidates) {
      r = press({ ...initialState(p.id), how: p.narrative.mode, screen: 'understood' }, 'save')
      assert.equal(r.screen, 'reveal', `${p.id}: saving the cards leads to the first picture`)
      assert.equal(attr(renderPhone(r), 'data-big')[0], unescape(fmt(mustOf(compute(r).plan), compute(r).plan.cur)), `${p.id}: the first picture shows what must be paid`)
      r = press(r, 'go', (c) => c.data.to === 'picture' && c.where === 'phone')
      assert.ok(renderPhone(r).includes('data-learn="first"'), `${p.id}: the first picture teaches what comes first`)
    }
    const planHtml = renderPhone({ ...f0, cheered: true })
    assert.ok(planHtml.includes('data-reveal="1"'), `${p.id}: the plan opens with its reveal`)
    // Buddgy's mood follows the status, never happy when short.
    const mood = attr(planHtml, 'data-mood')[0]
    const fp = compute(f0).plan
    const st = fp.status
    const leanOnly = st === 'timing_gap' && fp.verdict.lean?.shortOnNeeds > 0 && !fp.cashflow.firstGapDate
    const living = st === 'ok' && fp.verdict.livingShort > 0
    assert.equal(mood, fitsOf(fp) ? 'happy' : st === 'needs_info' || leanOnly || living ? 'thinking' : 'worried', `${p.id}: Buddgy's mood on the plan`)
    // D39: short only in a slow month: the lean headline in amber, the hold-back line when possible, no cheer or confetti.
    if (leanOnly) {
      assert.ok(text(planHtml).includes('Covered in a usual month. In a slow month you would be short by'), `${p.id}: the lean headline`)
      assert.ok(/banner warn[^>]*><b>Covered in a usual month/.test(planHtml), `${p.id}: the lean headline is amber`)
      if (fp.verdict.lean.holdBackPossible) assert.ok(text(planHtml).includes('from usual months would cover it'), `${p.id}: the hold-back line`)
      assert.ok(!planHtml.includes('data-confetti') && !planHtml.includes('cheer-title'), `${p.id}: no cheer when short in a slow month`)
    }
    for (const k of COMBOS) { const x = { ...f0, ...k, cheered: true }; if (compute(x).plan.status === 'shortfall') assert.notEqual(attr(renderPhone(x), 'data-mood')[0], 'happy', `${p.id}: happy on a shortfall`) }
    // The stacked bar adds up to the income, and every segment opens its sheet.
    const plan = compute(f0).plan
    const segs = checkPage({ ...f0, cheered: true }, `${p.id} bar`).filter((c) => c.data.act === 'sheet' && c.data.id.startsWith('step:'))
    const amounts = attr(planHtml.split('class="stack"')[1].split('</div>')[0], 'data-amount').map(Number)
    assert.equal(amounts.reduce((x, y) => x + y, 0), plan.alloc.income, `${p.id}: the bar's segments add up to the income`)
    for (const g of segs) { const o = reduce({ ...f0, cheered: true }, actionFrom(g.data)); assert.ok(/<div class="sheet/.test(renderPhone(o)), `${p.id}: segment ${g.data.id} opens no sheet`) }
    // Your next three moves: dated items that are in the ledger.
    const moves = [...planHtml.matchAll(/data-move-date="([^"]*)" data-move-amount="([^"]*)"/g)].map((m) => ({ date: m[1], amount: Number(m[2]) }))
    assert.ok(moves.length === Math.min(3, moves.length) && moves.length > 0 || plan.cashflow.periods.every((q) => !q.due.length && !q.transfer && !q.holdForNext), `${p.id}: no next moves`)
    for (const m of moves) assert.ok(plan.cashflow.periods.some((q) => q.due.some((d) => d.date === m.date && d.amount === m.amount) || (q.start === m.date && (q.transfer === m.amount || q.holdForNext === m.amount))), `${p.id}: a next move not in the ledger`)
    // The capsule's "was, now" equals the plan's figures before and after an answer.
    let q0 = { ...initialState(p.id), how: p.narrative?.mode ?? 'ask', told: Boolean(p.candidates), decisions: { ...(p.decisions ?? {}) }, screen: 'questions' }
    for (let i = 0; i < 6; i++) {
      const mine = queueOf(compute(q0), q0).find((q) => personaAnswer(p, q0, q.id))
      if (!mine) break
      const before = leftOf(compute(q0).plan)
      const after = reduce(q0, { type: 'qPersona', id: mine.id })
      const now = leftOf(compute(after).plan)
      if (before !== now) {
        assert.deepEqual(after.move, { was: before, now }, `${p.id}: the capsule's was and now`)
        const h = renderPhone({ ...after, screen: 'questions' })
        if (queueOf(compute(after), after).length) assert.ok(h.includes(`data-was="${before}" data-now="${now}"`), `${p.id}: the capsule shows the move`)
      }
      q0 = after
    }
    // Learning notes where their condition holds.
    const qs = compute({ ...initialState(p.id), how: p.narrative?.mode ?? 'ask', told: Boolean(p.candidates), decisions: { ...(p.decisions ?? {}) } }).plan.questions
    for (const [re, id] of [[/^(debt\.apr|debt\.rate|debt\.flat|savings\.rate)/, 'costly'], [/^gameya\.payout/, 'circle']]) {
      const q = qs.find((x) => re.test(x.id))
      if (!q) continue
      const st2 = { ...initialState(p.id), how: p.narrative?.mode ?? 'ask', told: Boolean(p.candidates), decisions: { ...(p.decisions ?? {}) }, screen: 'questions' }
      const only = { ...st2, skip: Object.fromEntries(qs.filter((x) => x.id !== q.id).map((x) => [x.id, 'unsure'])) }
      assert.ok(renderPhone(only).includes(`data-learn="${id}"`), `${p.id}: no "${id}" note on ${q.id}`); notes++
    }
    if (plan.sinking.length) { assert.ok(renderPhone({ ...f0, cheered: true, fold: ['bills'] }).includes('data-learn="bills"'), `${p.id}: no note on bills with a date`); notes++ }
    if (plan.alloc.parts.some((x) => x.tier === 'starter' && x.funded > 0)) { assert.ok(renderPhone({ ...f0, cheered: true, sheet: 'step:starter' }).includes('data-learn="net"'), `${p.id}: no safety-net note`); notes++ }
    if (plan.suggestions.length) { assert.ok(renderPhone({ ...f0, screen: 'trims' }).includes('data-learn="trims"'), `${p.id}: no note on trims`); notes++ }
    assert.ok(renderPhone({ ...f0, screen: 'dates' }).includes('data-learn="paydates"') && renderPhone({ ...f0, screen: 'prices' }).includes('data-learn="prices"'), `${p.id}: pay dates and prices notes`); notes += 2
    // Confetti only after "Use this plan" on a covered plan (status ok), never on a shortfall.
    assert.ok(!renderPhone({ ...f0, screen: 'keep' }).includes('data-confetti'), `${p.id}: confetti before the plan is used`)
    for (const k of [COMBOS[0], COMBOS[2]]) {
      const used0 = reduce({ ...f0, ...k, cheered: true }, { type: 'usePlan' })
      assert.equal(renderPhone(used0).includes('data-confetti'), fitsOf(compute(used0).plan), `${p.id} ${k.cur}: confetti only on a plan that fits`)
    }
    // Every picker sheet opens, selects and closes, for every person.
    const starts = [{ ...initialState(p.id), screen: 'you' }, { ...f0, screen: 'income' }, { ...f0, screen: 'accounts', extraCards: [{ id: 'card.added.9', label: '', type: 'debit', on: null }] }, { ...f0, screen: 'fixed' }]
    for (const st3 of starts) for (const c of checkPage(st3, `${p.id} pickers ${st3.screen}`).filter((x) => x.data.act === 'pickOpen')) {
      let o = reduce(st3, actionFrom(c.data))
      assert.equal(o.sheet, 'pick', `${p.id}: ${c.data.id} opens no sheet`)
      const inSheet = checkPage(o, `${p.id} sheet ${c.data.id}`).filter((x) => x.data.act === 'pickSet' || x.data.act === 'pickName')
      const pick = inSheet[inSheet.length - 1]
      o = reduce(o, actionFrom(pick.data, pick.data.act === 'pickName' ? 'Test bank' : undefined))
      o = reduce(o, { type: 'pickDone' })
      assert.equal(o.sheet, null, `${p.id}: ${c.data.id} does not close on Done`)
      checkPage(o, `${p.id} after ${c.data.id}`)
      pickers++
    }
  }
  // The remaining new actions: drag to reorder, the toast, the cheer, a held line's amount in Build it yourself.
  let y = finishedState('youssef'); y = { ...y, log: y.log.filter((e) => e.q !== 'debts.rank'), screen: 'rank' }
  assert.ok(renderPhone(y).includes('data-drag='), 'the owed list can be dragged')
  const order = rankOrder(compute(y), y)
  y = reduce(y, { type: 'rankMove', id: order[0], n: '2' })
  assert.equal(rankOrder(compute(y), y)[2], order[0], 'a drop moves the item'); used.add('rankMove')
  let k = { ...initialState('karim'), how: 'voice', told: true, screen: 'questions' }
  for (let i = 0; i < 25 && !k.toast; i++) { const q = queueOf(compute(k), k).find((x) => personaAnswer(PEOPLE[0], k, x.id)); if (!q) break; k = reduce(k, { type: 'qPersona', id: q.id }) }
  assert.ok(k.toast, 'a part that closes shows a toast'); k = press(k, 'toastClose'); assert.equal(k.toast, null, 'and it can be dismissed')
  const ok = PEOPLE.map((p) => finishedState(p.id)).find((x) => compute(x).plan.status === 'ok')
  let ch = press(ok, 'cheer'); assert.ok(ch.cheered && !renderPhone(ch).includes('cheer-title'), 'the first plan is cheered once')
  // A11y 5: the cheer is a sheet: Back closes it (Escape does the same in app.js), and the screen behind is inert.
  assert.ok(/class="screen"[^>]*inert/.test(renderPhone(ok)) && renderPhone(ok).includes('cheer-title'), 'the cheer is a sheet over an inert screen')
  const bk = reduce(ok, { type: 'back' }); assert.ok(bk.cheered && bk.screen === 'plan' && !renderPhone(bk).includes('cheer-title'), 'Back closes the cheer and stays on the plan')
  // A11y 4: the live region's words: a toast, the capsule's was and now, a reorder, a refused answer's first error.
  assert.ok(announce({ ...k, toast: null }, { ...k, toast: { part: 'Money in' } }).includes('Money in'), 'a toast is announced')
  assert.ok(/was .* now /i.test(announce({ ...k, move: null }, { ...k, move: { was: 100000, now: 50000 } })), 'the capsule move is announced')
  { const y0 = { ...finishedState('youssef'), screen: 'rank' }; const id = rankOrder(compute(y0), y0)[1]; const y1 = reduce(y0, { type: 'rankUp', id })
    assert.equal(announce(y0, y1, { type: 'rankUp', id }), 'Moved to position 1.', 'a reorder is announced') }
  { const q = compute(k).plan.questions.find((x) => x.fields.some((f) => f.kind === 'amount' && !f.optional))
    if (q) { const f0 = q.fields.find((f) => f.kind === 'amount' && !f.optional); const bad = reduce({ ...k, form: { ...k.form, [q.id]: { [f0.key]: '-5' } } }, { type: 'fSave', id: q.id })
      if (bad.formErr[q.id]) assert.ok(announce(k, bad).length > 0, 'a refused answer is announced') } }
  // D: the reviewer's jump and restart keep the chosen language and theme.
  for (const a of [{ type: 'finish' }, { type: 'restart' }, { type: 'persona', id: 'salma' }]) {
    const r = reduce({ ...initialState('karim'), lang: 'ar', theme: 'dark' }, a); assert.ok(r.lang === 'ar' && r.theme === 'dark', `${a.type} keeps the language and theme`)
  }
  // C: Saudi Arabia says which parts use the person's own numbers; gold lines carry the one-price note.
  assert.ok(text(renderPhone({ ...initialState('karim'), country: 'SA' })).includes('Inflation is held for Saudi Arabia; saving rates and gold are not, so those parts use your own numbers.'), 'the Saudi note on the first screen')
  { const y = finishedState('youssef'); const g = compute(y).plan.alloc.lines.find((l) => l.conv?.via?.kind === 'gold')
    assert.ok(g && renderPhone({ ...y, sheet: `line:${g.id}` }).includes("Valued at one market price; a dealer&#39;s buying price is lower.") || renderPhone({ ...y, sheet: `line:${g.id}` }).includes("Valued at one market price; a dealer's buying price is lower."), 'a gold line says it is valued at one market price') }
  // C: the slow-months question renders from its fields, in both languages, with nothing undrafted.
  { const { profile } = compute(finishedState('mona')); const v = profile.incomes[0]
    const two = { ...profile, incomes: [{ ...v, stability: 'variable', byMonth: undefined }, { ...v, id: `${v.id}x`, label: 'Second job', stability: 'variable', byMonth: undefined }] }
    const q = buildPlan(two, SNAPSHOT).questions.find((x) => x.id === 'income.slowTogether')
    assert.ok(q && q.ask === 'Do your slow months usually come at the same time?', 'the slow-months question is asked for two varying incomes')
    assert.ok(text(questionForm(q, {}, [], null)).includes('Not sure') && questionForm(q, {}, [], null).includes('role="group"'), 'it renders from its fields')
    setLang('ar'); const before = MISSING.size; const ar = questionForm(q, {}, [], null); setLang('en')
    assert.equal(MISSING.size, before, 'the slow-months question is drafted in Arabic'); assert.ok(!/[A-Za-z]{3}/.test(text(ar).replace(/\u2066[^\u2069]*\u2069/g, '')), 'and shows no English') }
  let m = { ...finishedState('karim'), screen: 'manual' }
  m = press(m, 'manEdit', () => true, '7600'); assert.ok(compute(m).profile.spend.some((x) => x.value?.amt === 7600), 'a held line changed in Build it yourself is the same record')
}

// ---------- 5. Arabic (decision D37): the draft, the held texts, the same plan ----------
let arRenders = 0
{
  const C = await import('./copy.js')
  const A = await import('./copy.ar.js')
  const { buildPlan } = await import('./engine/plan.js')
  const { SNAPSHOT } = await import('./data/snapshot.js')
  const { REFERENCE } = await import('./engine/reference.js')
  const { DEMO_REFERENCE } = await import('./demo-people.js')
  // Held texts are never drafted.
  for (const k of A.HELD) assert.ok(!(k in A.STR_AR), `held key ${k} has an Arabic string`)
  assert.equal(A.HELD.size, 34, 'the held list: 13 keys plus the 21 of document 23, Part B3')
  // A11y 1: a held text in an Arabic page is marked English; the Arabic word in the English language row is marked Arabic.
  { const y = { ...finishedState('youssef'), log: finishedState('youssef').log.filter((e) => e.q !== 'debts.rank'), screen: 'rank', lang: 'ar' }
    assert.ok(/<span lang="en" dir="ltr">[^<]+<\/span> \(هذا النص ينتظر/.test(renderPhone(y)), 'a held text is marked lang="en" in Arabic') }
  assert.ok(renderPhone(initialState('karim')).includes('<span lang="ar" dir="rtl">العربية</span>'), 'the Arabic word is marked lang="ar" in English')
  for (const tpl of Object.keys(A.ENGINE_AR)) assert.ok(!A.HELD_TEXT.test(tpl), `held engine text drafted: ${tpl}`)
  const sources = [...Object.values(SNAPSHOT.fx).map((v) => v.src), ...[...REFERENCE, ...DEMO_REFERENCE].map((r) => r.src.split(':')[0]), SNAPSHOT.gold?.src, SNAPSHOT.gold?.local21k?.src].filter(Boolean)
  C.MISSING.clear()
  const ownAll = new Set()
  const arScan = (s, p, html, tag) => {
  // No Latin letters except the person's own words and names, currency codes, held texts (isolated), sources, and reviewer notes.
    const c = compute(s)
    const own = []
    const walk = (x) => { if (Array.isArray(x)) x.forEach(walk); else if (x && typeof x === 'object') for (const [k, v] of Object.entries(x)) { if (k === 'options') continue; if (['label', 'creditor', 'quote', 'name'].includes(k) && typeof v === 'string' && v) own.push(v); else walk(v) } }
    walk([c.profile, c.start, c.proposals]); own.push(p.name, s.name); if (p.narrative?.text) own.push(p.narrative.text)
    own.forEach((o) => ownAll.add(o))
    let w = unescape(text(html.replace(/<span lang="en" dir="ltr">[\s\S]*?<\/span>/g, ' ').replace(/<(p|span|small|div) class="[^"]*(reviewer|initial|lang-toggle)[^"]*"[^>]*>[\s\S]*?<\/\1>/g, ' '))).replace(/⁦[^⁩]*⁩/g, ' ')
    for (const o of [...own, ...sources].filter(Boolean).sort((a, b) => b.length - a.length)) w = w.split(o).join(' ')
    w = w.replace(/\b[A-Z]{3}\b/g, ' ')
    const latin = w.match(/[A-Za-z][A-Za-z'’ ,.-]*/)
    if (latin) assert.fail(`${tag}: English left in the Arabic page: "${latin[0].trim()}" in …${w.slice(Math.max(0, latin.index - 40), latin.index + 40).replace(/\s+/g, ' ')}…`)
  }
  for (const p of PEOPLE) {
    const stages = [{ ...initialState(p.id), how: 'ask' }, { ...initialState(p.id), how: p.narrative?.mode ?? 'ask', told: Boolean(p.candidates), decisions: { ...(p.decisions ?? {}) } }, finishedState(p.id)]
    for (const st of stages) {
      // The language never reaches the engine: the same state gives the same plan and input hash in both languages.
      const en = compute(st).plan
      assert.equal(compute({ ...st, lang: 'ar' }).plan.meta.inputHash, en.meta.inputHash, `${p.id}: the input hash changes with the language`)
      C.setLang('ar'); const again = buildPlan(compute(st).profile, SNAPSHOT, { sensitivity: false, reference: p.reference }); C.setLang('en')
      assert.equal(again.meta.inputHash, buildPlan(compute(st).profile, SNAPSHOT, { sensitivity: false, reference: p.reference }).meta.inputHash, `${p.id}: the engine reads the language`)
    }
    for (const st of [stages[1], stages[2], { ...stages[2], cur: 'KWD', country: 'DE' }]) for (const [screen] of SCREENS) {
      const s = { ...st, lang: 'ar', screen, cheered: true, revealKind: 'day', revealNext: 'accounts' }
      checkPage(s, `${p.id} ar ${screen}`)
      arRenders++
      const html = renderPhone(s)
      assert.ok(html.includes('data-draft="1"'), `${p.id} ar ${screen}: no draft mark`)
      assert.ok(html.startsWith('<div class="frame" dir="rtl" lang="ar">'), `${p.id} ar ${screen}: the frame is not right to left`)
      arScan(s, p, html, `${p.id} ar ${screen}`)
    }
  }
  // Sheets in Arabic: every line and step, every Ask Buddgy topic, every picker on the first screens, the what-ifs.
  for (const p of PEOPLE) {
    const f = { ...finishedState(p.id), lang: 'ar', cheered: true }
    const plan = compute(f).plan
    const sheets = [...plan.alloc.lines.map((l) => `line:${l.id}`), ...['needs', 'known', 'owed', 'living', 'starter', 'reserve', 'goals', 'free', 'held'].map((x) => `step:${x}`), 'whatif:0', 'whatif:1', 'leave']
    for (const sh of sheets) { checkPage({ ...f, sheet: sh }, `${p.id} ar sheet ${sh}`); arRenders++ }
    for (const tp of topicsFor(fullPlan(f))) { checkPage({ ...f, sheet: 'ask', ask: { topic: tp.id, text: '', miss: false } }, `${p.id} ar ask ${tp.id}`); arRenders++ }
    checkPage({ ...f, sheet: 'ask' }, `${p.id} ar ask list`); arRenders++
    for (const st of [{ ...f, screen: 'you' }, { ...f, screen: 'income' }, { ...f, screen: 'accounts' }, { ...f, screen: 'fixed' }]) for (const c of checkPage(st, `${p.id} ar pickers`).filter((x) => x.data.act === 'pickOpen')) { checkPage(reduce(st, actionFrom(c.data)), `${p.id} ar sheet ${c.data.id}`); arRenders++ }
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
    // Inside the journey the only non-product control is the dashed test helper; the Test menu sits outside the screen.
    const screen = html.split('<div class="screen"')[1]?.split(/<div class="test-fab"|<div class="sheet/)[0] ?? ''
    for (const m of screen.matchAll(/<button([^>]*)>/g)) {
      const act = m[1].match(/data-act="([^"]+)"/)?.[1]
      if (/class="btn helper"/.test(m[1])) assert.ok(['qPersona', 'wRecorded'].includes(act), `${tag}: a helper chip that is not a test helper`)
      else if (LAB_ONLY.has(act) && st.screen !== 'start') assert.fail(`${tag}: a tester control (${act}) inside the journey`)
    }
    if (p?.empty) assert.ok(!html.includes('btn helper'), `${tag}: a test helper for Start empty`)
    assert.ok(html.includes('data-act="sheet" data-id="test"'), `${tag}: no Test menu`)
    if (st.lang === 'ar' && p) { arScan(st, p, html, tag); arRenders++ }
    return ctls
  }
  for (const lang of ['en', 'ar']) {
    const st = { ...app0, lang }
    appPage(st, null, `app chooser ${lang}`)
    const html = renderPhone(st)
    for (const p of [...APP_PEOPLE, EMPTY]) assert.ok(html.includes(`data-act="persona" data-id="${p.id}"`), `the chooser offers ${p.id}`)
    assert.ok(!html.includes('class="appbar"'), 'the chooser has no journey top bar')
    if (lang === 'ar') { const w = unescape(text(html.replace(/<span lang="en" dir="ltr">[\s\S]*?<\/span>/g, ' '))).replace(/\b[A-Z]{3}\b/g, ' '); assert.ok(!/[A-Za-z]{2}/.test(w), `the chooser in Arabic shows English: ${w.match(/.{0,30}[A-Za-z]{2}.{0,30}/)?.[0]}`) }
  }
  // Every person, both languages: every journey screen, and the later stages from the Test menu's jump.
  for (const p of [...APP_PEOPLE, EMPTY]) for (const lang of ['en', 'ar']) {
    const st = reduce({ ...app0, lang }, { type: 'persona', id: p.id })
    assert.ok(st.mode === 'app' && st.screen === 'you' && st.lang === lang, `${p.id}: choosing a person starts the journey in app mode`)
    for (const [id] of JOURNEY) appPage({ ...st, screen: id, how: p.narrative?.mode ?? 'ask', revealKind: 'day', revealNext: 'accounts' }, p, `app ${p.id} ${lang} ${id}`)
    const late = reduce(st, { type: 'jump', to: 'plan' })
    for (const id of ['plan', 'dates', 'prices', 'keep', 'manual']) appPage({ ...late, screen: id }, p, `app ${p.id} ${lang} late ${id}`)
  }
  used.add('persona'); used.add('jump')
  // The test helpers: a recorded answer and the recorded words, each one tap.
  { let k = reduce(app0, { type: 'persona', id: 'karim' }); k = { ...k, how: 'voice', screen: 'words' }
    assert.ok(renderPhone(k).includes('btn helper') && !renderPhone(k).includes('class="note"'), 'the words screen starts on the person\'s own words, with the helper')
    k = press(k, 'wRecorded'); assert.ok(renderPhone(k).includes('class="note"'), 'the helper fills the recorded words')
    k = { ...k, told: true, decisions: { ...personOf('karim').decisions }, screen: 'questions' }
    const before = k.log.length; k = press(k, 'qPersona'); assert.ok(k.log.length > before, 'the helper fills the recorded answer') }
  // The Test menu opens and each control acts, in both languages.
  for (const lang of ['en', 'ar']) {
    let m = reduce(reduce({ ...app0, lang }, { type: 'persona', id: 'youssef' }), { type: 'jump', to: 'plan' })
    m = press(m, 'sheet', (c) => c.data.id === 'test'); assert.equal(m.sheet, 'test', 'the Test menu opens')
    const open = (x) => (x.sheet === 'test' ? x : { ...x, sheet: 'test' })
    const acts = checkPage(m, `app menu ${lang}`).filter((c) => renderPhone(m).split('<div class="sheet')[1]?.includes(`data-act="${c.data.act}"`))
    for (const c of acts) {
      const next = reduce(m, actionFrom(c.data))
      if (c.data.act === 'persona') assert.ok(next.pid === c.data.id && next.mode === 'app' && next.lang === lang, 'switch person keeps app mode and language')
      else if (c.data.act === 'jump') assert.equal(next.screen, c.data.to, `jump to ${c.data.to}`)
      else if (c.data.act === 'restart') assert.ok(next.screen === 'you' && next.mode === 'app', 'restart this person')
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
  // Start empty, start to finish with typed values: name, an income, the big things, typed words named into cards,
  // the first picture, every question answered through its fields, the plan and the screens after it, leaving and back.
  { let e = reduce(app0, { type: 'persona', id: 'empty' })
    e = press(e, 'setName', () => true, 'Sam'); e = press(e, 'pickHow', (c) => c.data.id === 'typed'); e = press(e, 'agree')
    e = press(e, 'incAdd'); e = press(e, 'incLabel', () => true, 'Salary'); e = press(e, 'incAmt', () => true, '15000'); e = press(e, 'incFreq', (c) => c.data.key === 'monthly')
    e = press(e, 'pickOpen', (c) => c.data.id.startsWith('day|inc')); e = press(e, 'pickSet', (c) => c.data.n === '25'); e = press(e, 'pickDone')
    e = press(e, 'reveal'); e = press(e, 'go', (c) => c.data.to === 'accounts'); e = press(e, 'go', (c) => c.data.to === 'fixed')
    e = press(e, 'home', (c) => c.data.id === 'rent'); e = press(e, 'support', (c) => c.data.id === 'no'); e = press(e, 'owe', (c) => c.data.id === 'no')
    e = press(e, 'go', (c) => c.data.to === 'words'); assert.ok(e.wedit && e.wedit.text === '', 'Start empty opens the words on an empty box')
    e = press(e, 'wText', () => true, 'My rent is 4000 a month and food is about 3000 a month. I pay 500 for the phone and internet.'); e = press(e, 'wCheck')
    assert.equal(rereadOf(e).found.length, 3, 'each typed number becomes a card to name')
    e = press(e, 'wPick', (c) => c.data.id === 'found:0' && c.data.key === 'housing.rent'); e = press(e, 'pickOpen', (c) => c.data.id === 'category|found|1')
    e = press(e, 'pickSet', (c) => c.data.key === 'food.groceries'); if (e.sheet) e = press(e, 'pickDone'); e = press(e, 'wPick', (c) => c.data.id === 'found:2' && c.data.key === 'utilities.internet')
    e = press(e, 'wUse'); e = press(e, 'go', (c) => c.data.to === 'understood'); e = press(e, 'save')
    assert.deepEqual(compute(e).profile.spend.map((x) => [x.cat, x.value.amt]), [['housing.rent', 4000], ['food.groceries', 3000], ['utilities.internet', 500]], 'the named cards are the typed amounts')
    e = { ...e, screen: 'questions' }
    for (let round = 0; round < 60; round++) {
      const q = queueOf(compute(e), e)[0]
      if (!q) break
      const form = {}
      for (const f of q.fields) form[f.key] = f.kind === 'list' ? [Object.fromEntries(f.rows.map((r) => [r.key, synth(r, round)]))] : synth(f, round)
      e = reduce({ ...e, form: { ...e.form, [q.id]: form } }, { type: 'fSave', id: q.id })
      if (e.formErr[q.id]) e = reduce(e, { type: 'qNone', id: q.id })
      appPage(e, EMPTY, `app empty question ${round}`)
    }
    assert.ok(compute(e).plan.status !== 'needs_info', `Start empty reaches a plan (${compute(e).plan.status})`)
    for (const id of ['rank', 'trims', 'plan', 'dates', 'prices', 'keep', 'manual']) appPage({ ...e, screen: id, cheered: true }, EMPTY, `app empty ${id}`)
    const away = reduce(reduce({ ...e, screen: 'plan', cheered: true }, { type: 'close' }), { type: 'leave' })
    assert.ok(away.screen === 'picture' && away.welcome && compute(away).plan.meta.inputHash === compute(e).plan.meta.inputHash, 'leaving and coming back keeps everything') }
  used.add('chooser'); used.add('wRecorded')
  // ---------- 7. Credit cards (D40), what could not be placed, Start empty wording, living short ----------
  const pageIn = (st, p, tag) => (st.mode === 'app' ? appPage(st, p, tag) : (checkPage(st, tag), st.lang === 'ar' && arScan(st, p, renderPhone(st), tag)))
  for (const [pid, mode] of [['nour', 'full'], ['karim', 'carry']]) for (const lang of ['en', 'ar']) for (const m of ['lab', 'app']) {
    const f = { ...finishedState(pid), lang, mode: m, cheered: true }
    const plan = compute(f).plan
    const k = plan.cards.find((x) => x.mode === mode && x.lineIds.length >= 2)
    assert.ok(k && !k.assumed, `${pid}: a card ${mode === 'full' ? 'paid in full' : 'carrying a balance'} with two costs on it`)
    const tag = `${pid} card ${lang} ${m}`
    const pages = { plan: { ...f, screen: 'plan', fold: ['cards', 'lines'] }, sheet: { ...f, screen: 'plan', sheet: `line:${k.lineIds[0]}` }, manual: { ...f, screen: 'manual' }, dates: { ...f, screen: 'dates' }, accounts: { ...f, screen: 'accounts' } }
    for (const [n, st] of Object.entries(pages)) pageIn(st, personOf(pid), `${tag} ${n}`)
    const h = Object.fromEntries(Object.entries(pages).map(([n, st]) => [n, renderPhone(st)]))
    assert.ok(h.plan.includes(`data-card="${k.id}"`) && h.plan.includes(`data-card-mode="${mode}"`), `${tag}: Your cards shows the card and how it is paid`)
    assert.ok(h.plan.includes('data-learn="cards"'), `${tag}: the card teaching note`)
    if (k.growthText) assert.ok(new RegExp(`banner ${plan.status === 'shortfall' ? 'bad' : 'warn'}" data-card-warn`).test(h.plan), `${tag}: a growing balance is amber`)
    if (lang === 'en') {
      assert.ok(text(h.plan).includes(`on ${k.label}`), `${tag}: a line on the card carries the tag`)
      for (const x of ['Limit', 'Owed', 'Available']) assert.ok(text(h.plan).includes(x), `${tag}: ${x}`)
      assert.ok(text(h.sheet).includes("Counted as this month's spending. The money leaves your account when the card is paid"), `${tag}: the line sheet says when the money leaves`)
    }
    assert.ok(h.sheet.includes(`data-on-card="${k.id}"`) && h.manual.includes('paidwith|man|'), `${tag}: the line sheet and Build it yourself`)
    // Pay dates: a cost on the card never leaves cash on its own day; the card payment is on its due day.
    const due = plan.cashflow.periods.flatMap((p) => p.due)
    for (const id of k.lineIds) { const l = plan.alloc.lines.find((x) => x.id === id); assert.ok(!due.some((d) => d.label === l.label), `${tag}: ${l.label} shown as cash on its own day`) }
    assert.ok(due.some((d) => d.label.startsWith(k.label) && (!k.dueDay || Number(d.date.slice(8)) === k.dueDay)), `${tag}: the card payment on its due day`)
  }
  // Build it yourself: "paid with" a card, and back to cash or account.
  { let w = { ...finishedState('nour'), screen: 'manual', cheered: true }
    const id = 'spend.lifestyle.1'
    w = press(w, 'pickOpen', (c) => c.data.id === `paidwith|man|${id}`); w = press(w, 'pickSet', (c) => c.data.key === 'card.cc'); w = press(w, 'pickDone')
    assert.ok(compute(w).plan.cards[0].lineIds.includes(id), 'paid with the card in Build it yourself')
    w = press(w, 'pickOpen', (c) => c.data.id === `paidwith|man|${id}`); w = press(w, 'pickSet', (c) => c.data.key === 'cash'); w = press(w, 'pickDone')
    assert.ok(!compute(w).plan.cards[0].lineIds.includes(id), 'and back to cash or account') }
  // Card questions answered tapped and typed: in full or not, the costs on it (category names, never keys), the due day.
  { let q = { ...finishedState('youssef'), screen: 'questions', cheered: true }
    const ids = compute(q).plan.questions.filter((x) => /^card\.(inFull|costs|due):/.test(x.id)).map((x) => x.id)
    assert.equal(ids.length, 3, 'Youssef has the three card questions')
    q = reduce({ ...q, form: { ...q.form, [ids.find((x) => x.startsWith('card.inFull'))]: { choice: 'No', payment: '1500' } } }, { type: 'fSave', id: ids.find((x) => x.startsWith('card.inFull')) })
    const costs = compute(q).plan.questions.find((x) => x.id.startsWith('card.costs'))
    pageIn({ ...q, log: q.log, skip: {} }, personOf('youssef'), 'card costs question')
    q = reduce({ ...q, form: { ...q.form, [costs.id]: { choice: [costs.fields[0].options[0]] } } }, { type: 'fSave', id: costs.id })
    q = reduce({ ...q, form: { ...q.form, [ids.find((x) => x.startsWith('card.due'))]: { day: '12' } } }, { type: 'fSave', id: ids.find((x) => x.startsWith('card.due')) })
    const k = compute(q).plan.cards[0]
    assert.ok(k.mode === 'carry' && !k.assumed && k.lineIds.length === 1 && k.dueDay === 12, `the card questions are applied: ${JSON.stringify([k.mode, k.assumed, k.lineIds, k.dueDay])}`) }
  // A removed card: its costs go back to cash (paid_by_cleared, shown), and what it carried is asked, worded by the page.
  for (const lang of ['en', 'ar']) {
    const f = finishedState('karim'); let r = { ...f, lang, log: [...f.log, { q: 'card.balance:card.credit', by: 'remove' }], cheered: true }
    const q = compute(r).plan.questions.find((x) => x.id.startsWith('card:removed.'))
    assert.ok(q && compute(r).plan.warnings.some((w) => w.code === 'paid_by_cleared'), 'a removed card asks about what it carried and says its costs are cash now')
    for (const scr of ['picture', 'plan']) { pageIn({ ...r, screen: scr }, personOf('karim'), `removed card ${lang} ${scr}`); assert.ok(renderPhone({ ...r, screen: scr }).includes('data-not-placed'), `removed card ${scr}: shown, never hidden`) }
    const qs = { ...r, screen: 'questions' }; pageIn(qs, personOf('karim'), `removed card question ${lang}`)
    r = reduce({ ...r, form: { ...r.form, [q.id]: { choice: q.fields[0].options[0] } } }, { type: 'fSave', id: q.id })
    assert.ok(!compute(r).plan.questions.some((x) => x.id === q.id), 'the removed card question can be answered')
  }
  // What could not be placed (plan.notApplied): on What Buddgy knows and the plan, both languages, both pages.
  for (const lang of ['en', 'ar']) for (const m of ['lab', 'app']) for (const scr of ['picture', 'plan']) {
    const st = { ...finishedState('lena'), lang, mode: m, screen: scr, cheered: true }
    pageIn(st, personOf('lena'), `not placed ${lang} ${m} ${scr}`)
    assert.ok(renderPhone(st).includes('data-not-placed="1"'), `lena ${scr}: what could not be placed is shown`)
    if (lang === 'en') assert.ok(text(renderPhone(st)).includes('I could not place this yet: Fuel'), 'with what the person said')
  }
  // Start empty: no wording that assumes something already exists.
  { const e0 = reduce(app0, { type: 'persona', id: 'empty' })
    for (const [id] of JOURNEY) { const w = text(renderPhone({ ...e0, screen: id, how: 'typed' })); const bad = w.match(/0 so far|Another income|Add another account|: 0 accounts|Thanks, \.|already filled in|Here is what you wrote/); if (bad) assert.fail(`Start empty ${id}: "${bad[0]}"`) }
    assert.ok(text(renderPhone(reduce({ ...e0, screen: 'income' }, { type: 'incAdd' }))).includes('Your income'), 'the first income is "Your income"') }
  // Round 10 card options on screen: keep, already inside, replace with separate amounts, none; the amount shows inline.
  { const opts = ['Keep what I have', 'The new one is already inside "Internet bundle"', 'Replace "Internet bundle" with separate amounts', 'None of these: I will add it myself']
    const q = { id: 'card:demo', fields: [{ key: 'choice', kind: 'choice', label: 'Which is right?', options: opts }, { key: 'amount', kind: 'amount', label: 'Amount', cur: 'EGP', optional: true, when: { key: 'choice', is: [opts[2]] } }] }
    assert.ok(!questionForm(q, { choice: opts[0] }, [], null).includes('<input') && questionForm(q, { choice: opts[2] }, [], null).includes('<input'), 'an option that needs an amount shows its field inline')
    for (const o of opts) assert.ok(text(questionForm(q, {}, [], null)).includes(o.replace(/"/g, '&quot;')) || unescape(text(questionForm(q, {}, [], null))).includes(o), `option shown: ${o}`)
    setLang('ar'); const before = MISSING.size; const ar = unescape(text(questionForm(q, { choice: opts[2] }, [], null))); setLang('en')
    assert.equal(MISSING.size, before, 'the card options are drafted in Arabic'); assert.ok(!/[A-Za-z]{3}/.test(ar.replace(/"[^"]*"|\b[A-Z]{3}\b/g, '')), `and show no English: ${ar}`) }
  // Living short (verdict.livingShort): must-pay covered, everyday spending as lived does not fit: amber, no cheer.
  { const f = finishedState('salma'); const pl = compute(f).plan
    const stub = { ...pl, status: 'ok', verdict: { ...pl.verdict, fits: false, livingShort: 123400 } }
    const h = headline(stub)
    assert.ok(h.tone === 'warn' && h.living && h.title.startsWith('What you must pay is covered. Your everyday spending as you live now is') && h.next === 'trims', 'the living-short headline')
    assert.ok(!fitsOf(stub) && fitsOf({ ...stub, verdict: { ...stub.verdict, fits: true } }), 'fits decides the happy state') }
  // Every string that rendered in Arabic has a draft or is held; a missing one is listed, never hidden.
  const missing = [...C.MISSING].filter((m) => !(m.startsWith('plain: ') && ownAll.has(m.slice(7))))
  if (missing.length) assert.fail(`strings with no Arabic draft (${missing.length}):\n${missing.join('\n')}`)
  // A phone at 320 px: no rule fixes a width wider than the phone outside the reviewer's table.
  const wide = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].filter(([, sel, body]) => !/table|\.bench|\.wrap|\.device|#lab|\.persona/.test(sel) && /(?:^|;)\s*(?:min-)?(?:width|inline-size)\s*:\s*(\d+)px/.test(body) && Number(body.match(/(?:min-)?(?:width|inline-size)\s*:\s*(\d+)px/)[1]) > 288)
  assert.deepEqual(wide.map((x) => x[1].trim()), [], 'a rule fixes a width wider than a 320 px phone')
}
used.add('qRemove') // driven in the "something could not be used" check in part 1
{
const unused = [...HANDLED].filter((h) => !used.has(h))
assert.deepEqual(unused, [], `actions neither the walk nor the scripted paths used: ${unused.join(', ')}`)
}
assert.equal(demoOff.size, 0, `controls tagged "not part of this demo": ${[...demoOff.keys()].join('; ')}`)
const unseen = [...HANDLED].filter((h) => !seenActs.has(h))
assert.deepEqual(unseen, [], `handlers no rendered screen offers: ${unseen.join(', ')}`)

console.log(`page smoke test: ${sweep} renders in the sweep (${(tSweep / 1000).toFixed(1)}s); random walk ${walked} steps over ${PEOPLE.length} people (${(tWalk / 1000).toFixed(1)}s), restarting every 300 steps, ${visited.size} of ${SCREENS.length} screens reached; ${scripted} scripted presses on rare paths; ${viaFields} questions answered through their fields (${refusedShown} bad values refused and shown); ${renders} renders in all, Back checked from every walk step; all ${HANDLED.size} actions offered and used; ${topics} Ask Buddgy answers checked figure by figure; ${pickers} picker sheets opened, chosen and closed; ${notes} teaching notes found where they apply; ${arRenders} Arabic renders (every screen of every person checked for English left; every sheet checked for undrafted strings), the same plan in both languages; accessibility checks on ${a11yPages} rendered pages; app mockup: ${appPages} pages, the chooser, Start empty walked to a plan, the Test menu in both languages; no control tagged "not part of this demo"; no crash, no broken value, no dead control`)
