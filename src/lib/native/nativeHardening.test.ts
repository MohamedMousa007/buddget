import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

const read = (p: string) => readFileSync(p, 'utf8')
const A = 'android/app/src/main/java/app/buddget'

describe('Android SMS bridge hardening (static)', () => {
  it('NAT-1: the forward worker supplies an untyped foreground notification and no typed FGS permission is declared', () => {
    const worker = read(`${A}/SmsForwardWorker.kt`)
    expect(worker).toContain('override suspend fun getForegroundInfo(): ForegroundInfo')
    expect(worker).toContain('NotificationChannel(CHANNEL_ID')
    // A typed call needs a declared type and FOREGROUND_SERVICE_DATA_SYNC, which Play gates behind a declaration (vc4).
    expect(worker).not.toContain('FOREGROUND_SERVICE_TYPE_DATA_SYNC')
    const manifest = read('android/app/src/main/AndroidManifest.xml')
    expect(manifest).not.toContain('foregroundServiceType')
    expect(manifest).not.toContain('FOREGROUND_SERVICE_DATA_SYNC')
    expect(manifest).toContain('android.permission.FOREGROUND_SERVICE"')
  })

  it('iOS Catch Bank SMS shows Sender in its summary (a hidden parameter was never filled: 0 of 824)', () => {
    expect(read('ios/App/App/CatchBankSmsIntent.swift')).toContain('Summary("Catch \\(\\.$message) from \\(\\.$sender)")')
  })

  it('SST-2: saveToken and the worker both refuse a URL outside the allow-list; iOS does too', () => {
    expect(read(`${A}/SmsCapacitorPlugin.kt`)).toMatch(/SmsApiUrl\.isAllowed\(apiUrl[\s\S]*?call\.reject/)
    expect(read(`${A}/SmsForwardWorker.kt`)).toContain('SmsApiUrl.isAllowed(apiUrl')
    const ios = read('ios/App/App/SmsCapacitorPlugin.swift')
    expect(ios).toContain('guard SmsApiUrl.isAllowed(apiUrl)')
    expect(ios).toMatch(/static var apiUrl: String\? \{[^\n]*SmsApiUrl\.isAllowed/)
    expect(read(`${A}/SmsApiUrl.kt`)).toContain('private const val HOST = "buddget.app"')
    expect(ios).toContain('private static let host = "buddget.app"')
  })

  it('SST-2: the native allow-list host is the one capacitor.config allows the WebView to reach', () => {
    expect(read('capacitor.config.ts')).toContain("allowNavigation: ['buddget.app', '*.buddget.app']")
  })

  it('NAT-3: both plugins keep the device secret next to the SMS token, and clearState leaves it alone', () => {
    const kt = read(`${A}/SmsCapacitorPlugin.kt`)
    expect(kt).toContain('putString("device_secret"')
    const clearState = kt.slice(kt.indexOf('fun clearState'))
    expect(clearState).not.toContain('device_secret')
    const swift = read('ios/App/App/SmsCapacitorPlugin.swift')
    expect(swift).toContain('SmsKeychain.write("device_secret"')
    expect(swift.slice(swift.indexOf('static func clear()'))).not.toContain('device_secret')
  })

  it('QA-21: both plugins keep the biometric secrets in the secure store, by allow-listed key, and the wipes leave them alone', () => {
    const kt = read(`${A}/SmsCapacitorPlugin.kt`)
    const swift = read('ios/App/App/SmsCapacitorPlugin.swift')
    for (const m of ['setSecureItem', 'getSecureItem', 'removeSecureItem']) {
      expect(kt).toContain(`fun ${m}(call: PluginCall)`)
      expect(swift).toContain(`CAPPluginMethod(name: "${m}"`)
      expect(swift).toContain(`@objc func ${m}(`)
    }
    for (const k of ['biometric_secret', 'admin_biometric_secret']) {
      expect(kt).toContain(`"${k}"`)
      expect(swift).toContain(`"${k}"`)
    }
    expect(kt.slice(kt.indexOf('fun clearState'), kt.indexOf('companion object'))).not.toContain('biometric')
    expect(swift.slice(swift.indexOf('static func clear()'))).not.toContain('biometric')
  })

  it('QA-67: camera and telephony are optional features', () => {
    const manifest = read('android/app/src/main/AndroidManifest.xml')
    for (const f of ['android.hardware.camera', 'android.hardware.camera.autofocus', 'android.hardware.telephony'])
      expect(manifest).toContain(`<uses-feature android:name="${f}" android:required="false" />`)
  })

  it('QA-69: the WebView microphone grant is limited to the bundled app origin', () => {
    const activity = read(`${A}/MainActivity.kt`)
    expect(activity.indexOf('WebViewOrigin.isAppOrigin(request.origin')).toBeGreaterThan(-1)
    expect(activity.indexOf('WebViewOrigin.isAppOrigin(request.origin')).toBeLessThan(activity.indexOf('request.grant('))
  })

  it('Android amount fields get the numeric keypad: the WebView keeps its own input connection (no captureInput)', () => {
    expect(read('capacitor.config.ts')).not.toMatch(/captureInput:\s*true/)
  })

  it('no Facebook SDK, so no advertising-ID permissions are merged in', () => {
    expect(read('capacitor.config.ts')).toMatch(/SocialLogin: \{\s*providers: \{ facebook: false \}/)
  })

  it('QA-66: only invite links (/i/) open the app, verified on both platforms', () => {
    const manifest = read('android/app/src/main/AndroidManifest.xml')
    expect(manifest).toContain('<intent-filter android:autoVerify="true">')
    expect([...manifest.matchAll(/<data [^>]*>/g)].map((m) => m[0])).toEqual(['<data android:scheme="https" android:host="buddget.app" android:pathPrefix="/i/" />'])
    expect(read('ios/App/App/App.entitlements')).toContain('<string>applinks:buddget.app</string>')
    const aasa = JSON.parse(read('public/.well-known/apple-app-site-association'))
    expect(aasa.applinks.details).toEqual([{ appIDs: ['9PK34RL9DN.app.buddget'], components: [{ '/': '/i/*', comment: expect.any(String) }] }])
    expect(aasa.webcredentials.apps).toEqual(['9PK34RL9DN.app.buddget'])
    expect(read('public/.well-known/assetlinks.json')).toContain('delegate_permission/common.handle_all_urls')
  })

  it('QA-72: security-crypto is a stable release', () => {
    expect(read('android/app/build.gradle')).toMatch(/androidx\.security:security-crypto:\d+\.\d+\.\d+"/)
  })
})

describe('NAT-2: explicit sign-out disarms SMS forwarding', () => {
  it('AuthProvider.signOut clears the stored ingest token and owner, not the whole device state', () => {
    const auth = read('src/components/auth/AuthProvider.tsx')
    const signOut = auth.slice(auth.indexOf('const signOut = useCallback'), auth.indexOf('const unlock = useCallback'))
    expect(signOut).toContain('clearSmsCredentials()')
    expect(signOut).not.toContain('clearSmsNative()\n')
  })
  it('both native clearCredentials drop the token, API URL and owner and disarm', () => {
    const kt = read(`${A}/SmsCapacitorPlugin.kt`)
    const credentials = kt.slice(kt.indexOf('fun clearCredentials'), kt.indexOf('fun setDeviceSecret'))
    for (const k of ['access_token', 'api_url', 'token_user_id']) expect(credentials).toContain(`.remove("${k}")`)
    expect(credentials).toContain('putBoolean("sms_enabled", false)')
    expect(credentials).not.toContain('pending_queue')
    const swift = read('ios/App/App/SmsCapacitorPlugin.swift')
    const clearCreds = swift.slice(swift.indexOf('static func clearCredentials()'), swift.indexOf('static func clear()'))
    expect(clearCreds).toContain('SmsKeychain.delete(tokenAccount)')
    expect(clearCreds).toContain('d.set(false, forKey: enabledKey)')
    expect(clearCreds).not.toContain('queueAccount')
  })
})
