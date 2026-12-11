import AppIntents
import CryptoKit
import Foundation

/// "Catch Bank SMS" — the buddget action a Shortcuts Message automation runs.
/// Executes headless in the background (openAppWhenRun = false) even when the
/// app is killed, POSTs the message to /api/sms/parse with the non-expiring
/// ingest token, and never surfaces errors (automations must stay silent).
struct CatchBankSmsIntent: AppIntent {
    static var title: LocalizedStringResource = "Catch Bank SMS"
    static var description = IntentDescription(
        "Hands a bank message to buddget so your spending logs itself — silently, in the background."
    )
    static var openAppWhenRun: Bool = false

    /// Asks Shortcuts to wire this to the automation's input on its own, so the user need not pick Shortcut Input.
    @Parameter(title: "Bank Message", inputConnectionBehavior: .connectToPreviousIntentResult)
    var message: String

    /// The message's sender: in the automation, Shortcut Input with its property set to Sender (iOS 27 exposes it).
    /// Shown in the summary because Shortcuts only fills a hidden parameter unreliably (0 of 824 forwarded messages
    /// carried one while it was hidden). Optional: an empty sender still works, the server names the provider from
    /// the message text (see providerFromBody.ts).
    @Parameter(title: "Sender", default: "")
    var sender: String?

    static var parameterSummary: some ParameterSummary {
        Summary("Catch \(\.$message) from \(\.$sender)")
    }

    func perform() async throws -> some IntentResult {
        // Stamp that the Shortcut fired BEFORE the enable gate — this is the only
        // on-device proof the automation exists (iOS exposes no API to enumerate
        // Shortcuts), so it must be recorded even when tracking is off, feeding
        // the "wired" capability that gates the Settings switch vs. setup CTA.
        SmsCredentialStore.recordRun(result: "detected")
        guard SmsCredentialStore.isEnabled else { return .result() }
        // The catch-all automation hands every SMS here: one-time codes and promotions never leave the phone
        // unless the text also states money that actually moved (src/lib/sms/deviceOtpGate.ts shouldDropOnDevice).
        guard !SmsOtpGate.shouldDrop(message, sender: sender ?? "") else {
            SmsCredentialStore.recordRun(result: "skipped_otp")
            return .result()
        }
        // Short keywords like "جم" also match everyday words, so personal texts can reach this action.
        // Only a text that names an amount with a currency (or states money moving) leaves the phone.
        guard SmsOtpGate.looksLikeBankMoney(message) else {
            SmsCredentialStore.recordRun(result: "skipped_not_money")
            return .result()
        }

        // Ledger-first, mirroring Android's SmsReceiver/SmsForwardWorker split: the
        // SMS is durable BEFORE any network work, and delivery only ever REMOVES it.
        // The automation runs perform() inside a finite background window, and two
        // SMS in the same second run two of them inside that one window — whichever
        // loses the race is killed mid-flight. Sending first meant that kill landed
        // between "SMS arrived" and "enqueue on failure", losing the transaction with
        // no trace on the device or the server. Enqueueing first turns that same kill
        // into a delay: the app-open drain replays whatever is still queued.
        // One id and capture time per run, persisted in the queue: a retry reuses them, a genuine twin gets its own.
        // A run with the same text as one from the last 15 seconds shares that run's id and time instead, because
        // two automations on one phone fire for the same SMS and the server must see one capture sent twice.
        let (eventId, receivedAt) = SmsCredentialStore.captureIdentity(for: message)
        let from = sender ?? ""
        SmsCredentialStore.enqueuePending(message: message, sender: from, receivedAt: receivedAt,
                                          userId: SmsCredentialStore.tokenUserId ?? "", eventId: eventId)

        guard let token = SmsCredentialStore.token,
              SmsCredentialStore.tokenUserId?.isEmpty == false,
              let base = SmsCredentialStore.apiUrl,
              let url = URL(string: base + "/api/sms/parse") else {
            SmsCredentialStore.recordRun(result: "no_token")
            SmsBackgroundDrain.scheduleIfPending()
            return .result()
        }

        var req = URLRequest(url: url)
        req.httpMethod = "POST"
        req.setValue("application/json", forHTTPHeaderField: "Content-Type")
        req.setValue("Bearer \(token)", forHTTPHeaderField: "Authorization")
        req.setValue(eventId, forHTTPHeaderField: "x-sms-event-id")
        // Single short attempt. The old 20s + 2s sleep + 20s retry could hold the
        // background window for 42s, which is what got the process killed in the
        // first place — the retry meant to prevent loss was causing it. The queue
        // is the retry now, so this only needs to cover a healthy radio.
        req.timeoutInterval = 15
        // receivedAt is stamped here, not by the server: a drained SMS can post days
        // late, and the server clock would file it under the wrong expense_date and
        // skew the SMS pairing window.
        req.httpBody = try JSONSerialization.data(withJSONObject: [
            "message": message,
            "sender": from,
            "source": "sms",
            "receivedAt": receivedAt,
            "eventId": eventId
        ])

        let status = await send(req)
        if let status, (200..<300).contains(status), status != 202 {
            SmsCredentialStore.removePending([["message": message, "receivedAt": receivedAt, "eventId": eventId]])
            SmsCredentialStore.recordRun(result: "delivered")
        } else {
            SmsCredentialStore.recordRun(result: status.map { "queued_http_\($0)" } ?? "queued")
            // No answer, a busy server or the server mid-claim: iOS sends it again by itself once it can, even after
            // this run's window closes (BUD-128). Any other answer belongs to this message, so it waits for the app.
            if status == nil || status == 202 || status == 408 || status == 429 || (status ?? 0) >= 500,
               let body = req.httpBody {
                await SmsBackgroundUpload.shared.enqueue(req, body: body, eventId: eventId, receivedAt: receivedAt)
            }
            SmsBackgroundDrain.scheduleIfPending()
        }
        return .result()
    }

    /// The HTTP status, or nil when no answer came (timeout, no network, the window closing).
    private func send(_ req: URLRequest) async -> Int? {
        guard let (_, response) = try? await URLSession.shared.data(for: req),
              let http = response as? HTTPURLResponse else { return nil }
        return http.statusCode
    }
}

/// Repeat rule for two Shortcuts automations on one phone: runs with the same message text within `window` seconds
/// reuse one capture id and capture time. Pure so the decision can be tested without Keychain or the clock.
enum SmsCaptureRepeat {
    static let window: TimeInterval = 15
    static let maxRuns = 8

    struct Run: Codable, Equatable {
        let hash: String
        let at: TimeInterval
        let eventId: String
        let receivedAt: String
    }

    /// Same normalisation as computeSmsHash on the server (src/lib/sms/ingestGuards.ts): trim, collapse whitespace, lowercase.
    static func textHash(_ message: String) -> String {
        let normalized = message.components(separatedBy: .whitespacesAndNewlines)
            .filter { !$0.isEmpty }.joined(separator: " ").lowercased()
        return SHA256.hash(data: Data(normalized.utf8)).map { String(format: "%02x", $0) }.joined()
    }

    /// Returns the identity this run should use and the run list to store. Runs older than the window are dropped.
    static func resolve(runs: [Run], hash: String, now: Date,
                        mint: () -> (eventId: String, receivedAt: String)) -> (eventId: String, receivedAt: String, runs: [Run]) {
        let t = now.timeIntervalSince1970
        let fresh = runs.filter { t - $0.at >= 0 && t - $0.at < window }
        if let same = fresh.first(where: { $0.hash == hash }) {
            return (same.eventId, same.receivedAt, fresh)
        }
        let id = mint()
        let kept = Array((fresh + [Run(hash: hash, at: t, eventId: id.eventId, receivedAt: id.receivedAt)]).suffix(maxRuns))
        return (id.eventId, id.receivedAt, kept)
    }
}

/// On-device gate for the iOS Shortcut: OTP and promotion rules (from Android SmsGate, tightened on history) plus the money check.
enum SmsOtpGate {
    private static let otp = try! NSRegularExpression(
        pattern: "(?<![a-z])(otp|one[- ]time (password|code|pin)|verification code|security code|passcode|do not share|never share|don't share)(?![a-z])",
        options: .caseInsensitive)
    private static let txn = try! NSRegularExpression(
        pattern: "(?<![a-z])(debited|credited|spent at|purchase of|transaction of|withdrawn|inward transfer)(?![a-z])",
        options: .caseInsensitive)
    // Keep this list in step with src/lib/sms/deviceOtpGate.ts and android/app/src/main/java/app/buddget/SmsGate.kt;
    // edit all three together. NSRegularExpression's \\d already covers Arabic-Indic digits.
    private static let currency = try! NSRegularExpression(
        pattern: "(?:\\d[\\d.,]*\\s?(?:egp|aed|sar|qar|kwd|omr|bhd|usd|eur|gbp|l\\.?e|sr|ج\\.?م)(?![a-z]))|(?:(?<![a-z])(?:egp|aed|sar|qar|kwd|omr|bhd|usd|eur|gbp|l\\.?e|sr|e£|ج\\.?م)\\s?\\d)",
        options: .caseInsensitive)
    private static let moneyVerb = try! NSRegularExpression(
        pattern: "(?<![a-z])(used (for|at)|approved|authori[sz]ed|paid|payment|received|refund(ed)?|debit(ed)?|credit(ed)?|purchase|spent|withdr(awn|awal)|transfer(red)?|deposit(ed)?|charged|sent)(?![a-z])",
        options: .caseInsensitive)
    private static let marketing = try! NSRegularExpression(
        pattern: "(?<![a-z])(promo(tion)?|promo code|coupon|discount|\\d+\\s?% ?off|limited offer|special offer|exclusive offer|unsubscribe|reply stop|win a|free gift|flash sale)(?![a-z])",
        options: .caseInsensitive)
    private static let marketingArabic = ["عرض خاص", "خصم حصري", "كوبون", "اشترك الآن", "للإلغاء أرسل"]
    private static let moneyVerbArabic = ["تمت عملية", "اعتماد", "تم الدفع", "دفع", "خصم", "تحويل", "شراء", "سحب", "إيداع", "استلام", "استرداد"]
    private static let otpArabic = ["رمز التحقق", "كلمة المرور المؤقتة", "رمز التفعيل", "لا تشارك"]
    private static let txnArabic = ["تم خصم", "تم سحب", "تم دفع", "عملية شراء", "تم إيداع", "تم إضافة"]

    private static func matches(_ r: NSRegularExpression, _ s: String) -> Bool {
        r.firstMatch(in: s, range: NSRange(s.startIndex..., in: s)) != nil
    }

    private static func hasAmount(_ message: String) -> Bool {
        matches(currency, message) || (message.contains("جنيه") && message.contains(where: { $0.isNumber }))
    }

    /// An amount with a currency AND a verb for money that moved; "never share" boilerplate alone is not an OTP.
    static func carriesMoneyMovement(_ message: String) -> Bool {
        if matches(txn, message) || txnArabic.contains(where: { message.contains($0) }) { return true }
        return hasAmount(message) && (matches(moneyVerb, message) || moneyVerbArabic.contains { message.contains($0) })
    }

    /// Worth sending to the server at all. Looser than carriesMoneyMovement on purpose: that rule missed 15 of 229
    /// booked bank texts (transfers in, salary, card payoff), while an amount with a currency caught all 229.
    static func looksLikeBankMoney(_ message: String) -> Bool {
        hasAmount(message) || carriesMoneyMovement(message)
    }

    // Catch-all trigger rules, measured on 120 days of history: all 778 booked texts kept, 65% of the junk cut.
    // Keep in step with shouldDropOnDevice in src/lib/sms/deviceOtpGate.ts (tested there).
    private static let codeWord = try! NSRegularExpression(
        pattern: "(?<![a-z])(otp|one[- ]time|verification|code|passcode|password)(?![a-z])", options: .caseInsensitive)
    private static let codeWordArabic = ["رمز", "كود", "كلمة المرور"]
    /// What a one-time code says and a receipt never does: it expires, or completes an action still pending.
    private static let codeContext = try! NSRegularExpression(
        pattern: "(valid (for|until|till)|expires?|expiry|to (complete|confirm|authori[sz]e|verify|proceed)|is your)",
        options: .caseInsensitive)
    private static let codeContextArabic = ["صالح", "ينتهي", "لإتمام", "لتأكيد", "لإكمال", "للتحقق"]
    private static let promo = try! NSRegularExpression(
        pattern: "(?<![a-z])(promo(tion)?|promo code|coupon|discount|\\d+\\s?% ?off|offer|cash ?back|for only|save \\d|subscribe|win|winner|free gift|flash sale|unsubscribe|reply stop|bundle)(?![a-z])",
        options: .caseInsensitive)
    /// "كاش باك" and "تكسب" are left out on purpose: real wallet receipts end with a cashback line.
    private static let promoArabic = ["عرض", "كوبون", "اشترك", "للإلغاء", "مبروك", "كسبت", "باقة", "للتفعيل", "ميجا", "دقيقة", "هدية", "فرصتك"]
    private static let promoSenders: Set<String> = ["ads", "promo", "promos", "offers", "offer", "marketing", "deals", "sale"]
    private static let doneTransfer = try! NSRegularExpression(
        pattern: "(?<![a-z])(received|transferred)(?![a-z])", options: .caseInsensitive)
    private static let doneTransferArabic = ["تم تحويل", "تم استلام", "استلمت"]

    private static func has(_ words: [String], _ s: String) -> Bool { words.contains { s.contains($0) } }

    static func shouldDrop(_ message: String, sender: String) -> Bool {
        if (matches(codeWord, message) || has(codeWordArabic, message))
            && (matches(codeContext, message) || has(codeContextArabic, message)) { return true }
        let isOtp = matches(otp, message) || has(otpArabic, message)
        if isOtp && !carriesMoneyMovement(message) { return true }
        let senderKey = sender.lowercased().filter { $0 >= "a" && $0 <= "z" }
        let isPromo = promoSenders.contains(senderKey) || matches(promo, message) || has(promoArabic, message)
            || matches(marketing, message) || has(marketingArabic, message)
        guard isPromo else { return false }
        let strong = matches(txn, message) || has(txnArabic, message)
        return !(strong || (hasAmount(message) && (matches(doneTransfer, message) || has(doneTransferArabic, message))))
    }
}

/// Lists Catch Bank SMS under buddget in the Shortcuts app, with the app's icon, so it is easy to find.
struct BuddgetAppShortcuts: AppShortcutsProvider {
    static var appShortcuts: [AppShortcut] {
        AppShortcut(intent: CatchBankSmsIntent(), phrases: ["Catch a bank SMS with \(.applicationName)"])
    }
}
