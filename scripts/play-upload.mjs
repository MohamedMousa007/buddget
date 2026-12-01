#!/usr/bin/env node
// Uploads a signed AAB to a Play closed-testing track and sends it for review (Play Developer API, service account).
// Usage: node scripts/play-upload.mjs <file.aab> [--track alpha] [--notes "text"]   |   node scripts/play-upload.mjs --check
// Key: ~/.buddget-keys/play-publisher.json (or PLAY_PUBLISHER_KEY); the account needs "Release apps to testing tracks".
import { createSign } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { homedir } from 'node:os'

const PKG = 'app.buddget'
const API = `https://androidpublisher.googleapis.com/androidpublisher/v3/applications/${PKG}`
const args = process.argv.slice(2)
const opt = (name, fallback) => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : fallback }
const check = args.includes('--check')
const aab = check ? null : args.find((a) => a.endsWith('.aab'))
const track = opt('--track', 'alpha')
if (!check && !aab) { console.error('usage: play-upload.mjs <file.aab> [--track alpha] [--notes text] | --check'); process.exit(2) }

const key = JSON.parse(readFileSync(process.env.PLAY_PUBLISHER_KEY ?? `${homedir()}/.buddget-keys/play-publisher.json`, 'utf8'))

async function token() {
  const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url')
  const now = Math.floor(Date.now() / 1000)
  const body = `${b64({ alg: 'RS256', typ: 'JWT' })}.${b64({ iss: key.client_email, scope: 'https://www.googleapis.com/auth/androidpublisher', aud: key.token_uri, iat: now, exp: now + 3600 })}`
  const jwt = `${body}.${createSign('RSA-SHA256').update(body).sign(key.private_key, 'base64url')}`
  const r = await fetch(key.token_uri, { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: `grant_type=urn:ietf:params:oauth:grant-type:jwt-bearer&assertion=${jwt}` })
  if (!r.ok) throw new Error(`token ${r.status}: ${await r.text()}`)
  return (await r.json()).access_token
}

const auth = { authorization: `Bearer ${await token()}` }
async function call(method, url, body, headers = { 'content-type': 'application/json' }) {
  const r = await fetch(url, { method, headers: { ...auth, ...headers }, body: body && headers['content-type'] === 'application/json' ? JSON.stringify(body) : body })
  if (!r.ok) throw new Error(`${method} ${url.replace(API, '')} -> ${r.status}: ${(await r.text()).slice(0, 400)}`)
  return r.status === 204 ? null : r.json()
}

const edit = await call('POST', `${API}/edits`, {})
try {
  if (check) {
    const t = await call('GET', `${API}/edits/${edit.id}/tracks/${track}`)
    console.log(`access ok: track ${track}:`, (t.releases ?? []).map((r) => `${r.name ?? '?'} [${r.versionCodes}] ${r.status}`).join('; ') || 'no releases')
  } else {
    const up = await call('POST', `https://androidpublisher.googleapis.com/upload/androidpublisher/v3/applications/${PKG}/edits/${edit.id}/bundles?uploadType=media`, readFileSync(aab), { 'content-type': 'application/octet-stream' })
    const notes = opt('--notes')
    await call('PUT', `${API}/edits/${edit.id}/tracks/${track}`, {
      track,
      releases: [{ versionCodes: [String(up.versionCode)], status: 'completed', ...(notes ? { releaseNotes: [{ language: 'en-US', text: notes }] } : {}) }],
    })
    await call('POST', `${API}/edits/${edit.id}:commit`)
    console.log(`vc${up.versionCode} sent to the ${track} track for review`)
  }
} finally {
  if (check) await call('DELETE', `${API}/edits/${edit.id}`).catch(() => undefined)
}
