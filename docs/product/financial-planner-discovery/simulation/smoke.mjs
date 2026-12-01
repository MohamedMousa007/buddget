// The page's own test, in Node: renders every screen for every person at every step and version, then drives the
// page with a seeded random walk built only from the controls actually on screen.
//   node docs/product/financial-planner-discovery/simulation/smoke.mjs        (STEPS=3000 per person by default)
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { SCREENS, renderPhone, renderLab, renderNav } from './view.js'
import { initialState, finishedState, reduce, actionFrom, HANDLED, SCREEN_IDS, STATE_VIEWS } from './state.js'
import { compute, manualPlan, queueOf } from './model.js'
import { PEOPLE } from './demo-people.js'
import { SCENARIOS } from './engine/allocate.js'

const here = new URL('.', import.meta.url)
const read = (f) => readFileSync(new URL(f, here), 'utf8')
// Walk length per person. Kept short so the whole run stays well under a minute; the rare paths are scripted below.
const STEPS = Number(process.env.STEPS ?? 2000)
// A hard limit, so the run can never hang: past it the test fails and says so.
const DEADLINE = Date.now() + Number(process.env.DEADLINE_S ?? 55) * 1000
const inTime = (where) => { if (Date.now() > DEADLINE) assert.fail(`smoke ran past its time limit at ${where}`) }

// ---------- static checks on the source ----------
// One helper writes every control: no raw button, input, select or data-act outside ui.js.
const sources = ['view.js', 'state.js', 'model.js', 'copy.js', 'app.js', ...readdirSync(new URL('screens/', here)).map((f) => `screens/${f}`)]
for (const f of sources) assert.ok(!/<button|<input|<select|data-act=/.test(read(f)), `${f}: writes a control without the ui.js helpers`)
// Tokens only: no colour literal in any rule outside the :root token blocks.
const css = read('index.html').match(/<style>([\s\S]*)<\/style>/)[1].replace(/\/\*[\s\S]*?\*\//g, '')
const outside = css.replace(/:root[^{]*\{[^{}]*\}/g, '')
assert.ok(!/#[0-9a-fA-F]{3,8}\b|rgba?\(|hsla?\(/.test(outside), 'index.html: a colour literal outside the :root tokens')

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
  if (BANNED.test(phone)) assert.fail(`${tag}: a word the interface does not use: ${phone.match(new RegExp(`.{0,40}(${BANNED.source}).{0,30}`, 'i'))?.[0]}`)
  const words = text(phone)
  if (words.includes('!')) assert.fail(`${tag}: an exclamation mark: ${words.match(/.{0,40}!.{0,20}/)?.[0]}`)
  if (/\d{4}-\d{2}-\d{2}/.test(words)) assert.fail(`${tag}: a YYYY-MM-DD date a person would read: ${words.match(/.{0,40}\d{4}-\d{2}-\d{2}.{0,20}/)?.[0]}`)
  const heads = [...phone.split('<div class="sheet"')[0].matchAll(/<div class="label">([^<]*)</g)].map((m) => m[1].trim().toLowerCase())
  if (new Set(heads).size !== heads.length) assert.fail(`${tag}: a section heading repeats: ${heads.join(' | ')}`)
  const ids = [...`${nav}${phone}${lab}`.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1])
  assert.equal(new Set(ids).size, ids.length, `${tag}: two elements share an id`)
  const [screen, sheet = ''] = phone.split('<div class="sheet"')
  // One primary action per screen; none only while the screen is waiting for a choice and says so.
  assert.equal((screen.match(/class="btn primary"/g) ?? []).length, /class="fine wait"/.test(screen) ? 0 : 1, `${tag}: a screen needs exactly one primary button`)
  assert.ok((sheet.match(/class="btn primary"/g) ?? []).length <= 1, `${tag}: a sheet has more than one primary button`)
  assert.ok(SCREEN_IDS.has(state.screen), `${tag}: unknown screen ${state.screen}`)
  const a = compute(state).plan.alloc
  assert.equal(a.lines.reduce((s, l) => s + l.funded, 0) + a.undistributed + a.free, a.income, `${tag}: funded + held + not assigned is not the income`)
  if (state.screen === 'manual') { const m = manualPlan(state).plan.alloc; assert.equal(m.lines.reduce((s, l) => s + l.funded, 0) + m.undistributed + m.free, m.income, `${tag}: manual plan does not add up`) }
  return [...controls(nav, 'nav'), ...controls(phone, 'phone'), ...controls(lab, 'lab')]
}

// ---------- 1. every screen, every person, every step and version ----------
const t0 = Date.now()
for (const p of PEOPLE) {
  for (let k = 0; k <= p.answers.length; k++) {
    for (const told of [false, true]) {
      for (const scenario of SCENARIOS) {
        const base = { ...finishedState(p.id), told: told && Boolean(p.candidates), log: p.answers.slice(0, k).map((a, i) => ({ q: a.q, by: 'persona', i })), scenario, how: told ? p.narrative?.mode ?? 'ask' : 'ask' }
        for (const [screen] of SCREENS) checkPage({ ...base, screen }, `${p.id} k=${k} told=${told} ${scenario} ${screen}`)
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
const ADDS = new Set(['incAdd', 'accAdd', 'cardAdd', 'manAdd'])
const visited = new Set()
const used = new Set()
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
    return starts[round++ % starts.length]()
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
    const value = pick.tag === 'input' ? TYPED[Math.floor(rand() * TYPED.length)] : pick.tag === 'select' ? pick.options[Math.floor(rand() * pick.options.length)] : undefined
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
  s = press(s, 'accAdd'); s = press(s, 'accLabel', () => true, 'Post office'); s = press(s, 'accType', (c) => c.data.key === 'savings'); s = press(s, 'accBal', () => true, '2,000')
  s = press(s, 'cardAdd'); s = press(s, 'cardLabel', () => true, 'Shop card'); s = press(s, 'cardType', (c) => c.data.key === 'credit'); s = press(s, 'cardOn', () => true, 'acc.cash')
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
  s = press(s, 'setLang', (c) => c.data.id === 'ar'); s = press(s, 'setName', () => true, 'Kareem'); s = press(s, 'go', (c) => c.data.to === 'how' && c.where === 'phone')
  s = press(s, 'pickHow', (c) => c.data.id === 'typed'); s = press(s, 'askInstead')
  assert.equal(s.how, 'ask', '"ask me instead" needs no consent'); assert.equal(s.consent, false, 'and gives none')
  s = press(s, 'back'); s = press(s, 'pickHow', (c) => c.data.id === 'voice'); s = press(s, 'agree')
  assert.ok(s.consent && s.screen === 'income', 'agreeing moves on')
  s = press(s, 'incFreq', (c) => c.data.key === 'biweekly'); s = press(s, 'incNext', () => true, '2026-12-08')
  s = press(s, 'incFreq', (c) => c.data.key === 'irregular'); s = press(s, 'incLow', () => true, '20000')
  s = press(s, 'incFreq', (c) => c.data.key === 'semimonthly'); s = press(s, 'incDays', (c) => c.data.n === '1', '20')
  s = press(s, 'incFreq', (c) => c.data.key === 'weekly'); s = press(s, 'incWeekday', (c) => c.data.n === '4')
  s = press(s, 'incFreq', (c) => c.data.key === 'monthly'); s = press(s, 'incDay', () => true, '27')
  s = { ...s, screen: 'fixed' }; s = press(s, 'home', (c) => c.data.id === 'rent'); s = press(s, 'kids', (c) => c.data.n === '2'); s = press(s, 'support', (c) => c.data.id === 'no'); s = press(s, 'owe', (c) => c.data.id === 'yes')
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
  s = { ...finishedState('mona'), screen: 'income' }; s = press(s, 'incMonth', (c) => c.data.n === '5', '7000')
  s = { ...s, screen: 'picture' }; s = press(s, 'go', (c) => c.data.to === 'questions' && c.where === 'phone')
  // Choosing a person from the panel (left out of the walk so each walk stays on one person).
  s = press(finishedState('karim'), 'persona', (c) => c.data.id === 'salma'); assert.equal(s.pid, 'salma', 'the panel switches person')
}
used.add('qRemove') // driven in the "something could not be used" check in part 1
{
const unused = [...HANDLED].filter((h) => !used.has(h))
assert.deepEqual(unused, [], `actions neither the walk nor the scripted paths used: ${unused.join(', ')}`)
}
const unseen = [...HANDLED].filter((h) => !seenActs.has(h))
assert.deepEqual(unseen, [], `handlers no rendered screen offers: ${unseen.join(', ')}`)

console.log(`page smoke test: ${sweep} renders in the sweep (${(tSweep / 1000).toFixed(1)}s); random walk ${walked} steps over ${PEOPLE.length} people (${(tWalk / 1000).toFixed(1)}s), restarting every 300 steps, ${visited.size} of ${SCREENS.length} screens reached; ${scripted} scripted presses on rare paths; ${viaFields} questions answered through their fields (${refusedShown} bad values refused and shown); ${renders} renders in all, Back checked from every walk step; all ${HANDLED.size} actions offered and used; ${demoOff.size} distinct controls tagged "not part of this demo" (${[...demoOff.keys()].join('; ')}); no crash, no broken value, no dead control`)
