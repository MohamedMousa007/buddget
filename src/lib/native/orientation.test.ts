// Samsung round 3 (shot 62): the app turned to landscape. Both apps are portrait-only on phones.
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

const read = (rel: string) => readFileSync(path.join(__dirname, '../../..', rel), 'utf8')

describe('portrait lock', () => {
  it('Android pins MainActivity to portrait', () => {
    const activity = read('android/app/src/main/AndroidManifest.xml').match(/<activity[^>]*android:name="\.MainActivity"[^>]*>/s)?.[0] ?? ''
    expect(activity).toContain('android:screenOrientation="portrait"')
  })
  it('iPhone supports portrait only', () => {
    const plist = read('ios/App/App/Info.plist')
    const phone = plist.match(/<key>UISupportedInterfaceOrientations<\/key>\s*<array>([\s\S]*?)<\/array>/)?.[1] ?? ''
    expect(phone.match(/<string>[^<]+<\/string>/g)).toEqual(['<string>UIInterfaceOrientationPortrait</string>'])
  })
})
