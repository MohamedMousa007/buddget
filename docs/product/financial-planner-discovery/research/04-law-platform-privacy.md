# 04. Law, platform policy and privacy briefing

Date: 2026-12-01. Prepared for the product team. This is a sourced research briefing, not legal advice.

## 0. Completeness warning (read first)

The research run was cut off by a usage limit part-way through. Coverage is therefore uneven and is stated honestly here.

- Verified from a page opened today: Google Play (SMS policy, User Data, Financial Services, account deletion, AI-Generated Content, Data safety, target audience), the Android notification-permission guide, the Apple App Review Guidelines (first 100,000 of 114,387 characters), Apple HIG Privacy, Apple UserNotifications provisional authorisation, Apple App Privacy Details, and (secondary law-firm sources only) the status of Egypt's Executive Regulations.
- NOT verified, so no requirement is asserted for them: Egypt Law 151/2020 article text (only search snippets, article text not opened), PDPC official site, CBE and FRA rules, Law 5 of 2022, consumer protection, NTRA, UAE PDPL, Saudi PDPL, GDPR Art. 3, EU AI Act Annex III, Gemini API terms, Groq terms, CAPMAS and market-data licensing, established-app disclaimers, Apple message-filter extension limits, Shortcuts message trigger. Each is listed in section E as `unverified` and turned into a question in section F.
- Google Play help pages show no "last updated" date in the fetched text, only a 2026 copyright footer. The "date" column says "none stated" in that case.
- Egypt sources are law-firm summaries (CMS, Baker McKenzie, Lexis Middle East). No Official Gazette page or PDPC page with the decree text could be opened. They are marked `fetched (secondary)`.

## A. Executive findings

1. Play allows SMS permissions for budgeting apps, subject to review. The exceptions table names "apps that track and manage budget" and lists READ_SMS, RECEIVE_MMS, RECEIVE_SMS, RECEIVE_WAP_PUSH. The Permissions Declaration Form is in Play Console and must be re-submitted when the use changes. Sources: G1. Design consequence: SMS stays a declared core feature; any new use of SMS data (for example feeding the planning memory or model training) is a changed use and needs a re-declaration first.
2. Play forbids a budgeting app from taking non-financial SMS: "may not exfiltrate or share non-financial or personal SMS history of a user". Sources: G1. Design consequence: the on-device filter must be the only gate to the server, and personal-sender messages that merely contain a keyword must not leave the phone; the LLM intake must never be fed raw SMS beyond what is already booked.
3. Play requires an in-app prominent disclosure immediately before the runtime permission request; it cannot live only in a privacy policy or terms, and consent must be an affirmative action. Navigating away, back or home must not count as consent. Sources: G2. Design consequence: the SMS step needs its own disclosure screen with an explicit accept control, nothing pre-selected, and a decline path that leaves the app fully usable.
4. Play has no verified exception for default-handler status for budgeting apps: default handler is the base rule, and the money-management row is an exception reviewed by Google. Sources: G1. Design consequence: keep RECEIVE_SMS only (no READ_SMS, no default-SMS role) and keep the justification text and screen recording current with the shipped flow.
5. Play requires a privacy policy that states data types, secure handling, and retention and deletion; the policy must be reachable in the app. Sources: G2. Design consequence: the policy must be rewritten before launch to cover free-text and voice intake, the long-term memory, LLM providers and retention windows.
6. Play requires both an in-app deletion path and a web deletion link, and deleting the account must delete the associated data; retained data must be disclosed. Sources: G2, G4. Design consequence: the memory store, extracted facts, voice-derived text and any LLM-side logs must be in the deletion cascade; a public web deletion page naming the app is needed (the repo docs only mention an email request).
7. Play Data safety: salary and debts are "Other financial info"; "collected" means leaving the device; optional may be used only if every user can opt out; service-provider transfers need not be declared as sharing; the developer is solely responsible for accuracy. Sources: G6. Design consequence: the memory and intake must be declared as collected Other financial info, and "shared: No" is defensible only if each AI provider contractually acts solely on instruction (terms unverified, see F).
8. Play financial-services policy covers apps tied to "management or investment of money ... including personalized advice" and any app with financial features must complete the Financial features declaration form. Sources: G3. Design consequence: assume the planner puts the app inside this policy; file the declaration and add any local-law disclosures for each target country. Whether budgeting counts is not stated on the page; ask Google or file conservatively.
9. Play AI-Generated Content policy covers apps where a text chatbot is central and exempts productivity uses of AI. The fetched page does not state an in-app report requirement (one search summary said it did; the page itself did not). Sources: G5. Design consequence: Buddgy is probably a feature, not the whole app; still add an in-app "report this answer" control as low-cost cover. Treat the reporting question as open.
10. Android 13+ notifications are off for new installs; an app targeting 13+ controls when to ask; Google recommends waiting until users know the app and asking from a user action. Sources: G8. Design consequence: ask for POST_NOTIFICATIONS after the first plan is created or the user taps a reminder or alert control, never at launch.
11. Apple 5.1.2(i): personal data may be shared with third-party AI only after clear disclosure and explicit permission. Sources: A1. Design consequence: add an explicit in-app consent step before the first text or voice goes to Gemini or Groq; a policy mention is not enough. This is the single most binding rule for the intake.
12. Apple 5.1.1(ii) requires consent for collection even for data "considered to be anonymous", requires an easy way to withdraw consent, and bars paid functionality from depending on granting data access. Sources: A1. Design consequence: consents for intake, memory and learning must be separately withdrawable in Settings, and the paid plan cannot require them.
13. Apple 5.1.2(ii): data collected for one purpose may not be repurposed without further consent unless the law permits it. Sources: A1. Design consequence: using intake text or memory to improve models or cross-user benchmarks is a second purpose and needs its own consent; keep the masked SMS learning store under review for the same reason.
14. Apple 3.2.1(viii): apps for "money management" should be submitted by the financial institution with the necessary licensing; 5.1.1(ix) says apps in highly regulated fields should be submitted by a legal entity, not an individual developer. Sources: A1. Design consequence: this is the biggest store-approval risk for a planner. Confirm the Apple developer account is an organisation, position the app as tracking and education, and prepare App Review notes on why it is not a licensed money-management service. Whether Apple applies 3.2.1(viii) to budgeting apps was not found on the page.
15. Apple permission UX: ask at point of use, a pre-prompt screen should have one button titled "Continue" or "Next", not "Allow", must not mimic the alert, and should not offer other actions unless needed for legal consent. Sources: A2. Design consequence: iOS priming screens for notifications and the Shortcut setup use "Continue"; consent screens required by law may add a decline control.
16. Apple notifications: provisional authorisation delivers quietly without a prompt; push must not be required for the app to work; push must not be used for promotions without opt-in and must not carry sensitive information; an opt-out must exist. Sources: A1, A3. Design consequence: use provisional authorisation for plan nudges, keep amounts and balances out of push text, and never gate features on notifications.
17. Apple labels: financial info (salary, income, assets, debts) is "Other Financial Info"; audio recordings are "Audio Data"; text messages are "Emails or Text Messages"; data sent off-device and discarded right after servicing a request is not "collected", but retained memory is. Sources: A4. Design consequence: update the iOS label for intake text, memory and the voice path; voice transcripts that are kept make "Audio Data" retained, not transient, if the audio itself is kept.
18. Egypt: Law 151/2020 now has Executive Regulations (Decision No. 816 of 2025, issued 1 November 2025 per CMS, public from 25 December 2025). The one-year grace period ran to 1 November 2026 on a strict reading, so as of today it has most likely expired; the PDPC may treat it as running to the end of 2026. The regulations create PDPC licences, permits for cross-border transfer and electronic direct marketing, a DPO for legal entities, a local representative for foreign entities, 72-hour breach notice to the PDPC, and parental consent for children. Sources: E1, E2, E3. Design consequence: treat Egyptian compliance as live now, not future; get a lawyer answer on licence, EU and US transfer permits and the representative before launch (F1 to F6).
19. Egypt: translations of Law 151 list financial data among sensitive data, and sensitive data carries written consent (Arabic) under the regulations; transfer abroad needs a licence and recipient protection not lower than Egypt's. Law text itself was not opened today. Sources: E1 (secondary), E4 (unverified, search snippets). Design consequence: design as if financial data is sensitive and every provider hop (EU host, US AI providers) is a cross-border transfer needing a permit; do not rely on this until the lawyer confirms against the Arabic text.
20. The iOS SMS path is not an SMS permission: Shortcuts runs on the user's device and the app receives text the user's own automation forwards. The Apple pages opened do not describe the Message trigger and the message-filter extension page opened was a class stub, so Apple's limits on these were not verified. Sources: A5, A6 (both weak). Design consequence: keep the user-built automation, state plainly in review notes that it is user-created and optional, and do not use the message-filter extension for finance data.

## B. Can / cannot / must

| Area | Can | Cannot | Must |
|---|---|---|---|
| Android SMS | Use RECEIVE_SMS for budget tracking if approved via the declaration form (G1). | Collect or share non-financial or personal SMS history (G1); treat leaving the consent screen as consent (G2). | Show in-app prominent disclosure before the runtime prompt, with affirmative action (G2); re-submit the form if use changes (G1); disclose SMS in Data safety (G6). |
| iOS SMS | Receive text through a user-built Shortcuts automation (repo doc; Apple pages unverified). | Read the Messages database (repo doc, Apple unverified); use the message-filter extension for harvesting (repo doc view, unverified). | Describe it as user-relayed in review notes; get explicit permission before sharing the text with third-party AI (A1). |
| Notifications Android | Ask in context from a user action (G8). | Assume permission on new installs; Android 13+ default is off (G8). | Declare POST_NOTIFICATIONS; check enablement before sending (G8). |
| Notifications iOS | Use provisional authorisation (A3). | Require push to use the app; send promotions without opt-in; put sensitive data in push (A1). | Offer an in-app opt-out (A1); use a "Continue" pre-prompt button if priming (A2). |
| Voice | Send audio for transcription if declared as Audio Data and consent obtained (A4, A1). | Share with a third-party AI without explicit permission (A1). | Disclose provider and retention; treat deleted-after-transcription as ephemeral only if true (G6, A4). Separate-consent law not verified (F). |
| LLM processing | Process extraction and explanation text with a provider acting for the app (G6 service-provider rule). | Send personal data to third-party AI without disclosure and explicit permission on iOS (A1). | In-app AI consent step; provider terms verified (F7). |
| Long-term memory | Store confirmed facts as declared Other financial info (G6, A4). | Keep data after account deletion (G2, G4); repurpose without consent (A1 5.1.2(ii)). | Delete on account deletion, offer withdraw-consent (A1), access and correction (law not verified, F). |
| Cross-user learning | Aggregate analytics if declared (G6, A4). | Use data for a new purpose without further consent on iOS (A1); "anonymous" data still needs consent for collection on iOS (A1). | Own consent and a separate setting; Egyptian and GDPR rules unverified (F8). |
| Benchmarks and market data | Display data from licensed or openly licensed sources (rules unverified). | Scrape third-party sites without checking terms (unverified). | Show source and date (settled decision S8); licence check per source (F9). |
| Plan recommendations | Show educational planning information (disclaimer practice unverified). | Present as licensed advice or money management service on iOS without licensing (A1 3.2.1(viii)); promise returns. | Financial features declaration on Play (G3); local-law disclosures (G3); lawyer view on Egypt FRA line (F10). |

## C. Permission-flow checklists

### C1. Android SMS step
Must be on screen before the system dialog:
- A disclosure inside the app (not only in privacy policy or terms) that says what is read (incoming bank and wallet messages), that only business-sender or transaction-looking messages leave the phone, where they go (server, Gemini fallback), what is kept and for how long (30 days, 7 days for rejected or OTP, 60-day cap, masked copy kept for parsing), and that it can be turned off (G2, G1, repo doc).
- An explicit Agree control (G2). Back, home or tap-away must not be treated as agreement (G2).
Decline path:
- No system dialog is shown; the app continues with manual, voice and receipt entry; the choice is remembered and re-offered only from Settings, not nagged.
Never pre-selected:
- The agree control, any "also use my messages for planning or learning" option, and any AI-sharing option.

### C2. iOS SMS step (Shortcuts)
On screen before the user starts the guide:
- The AI-sharing disclosure and explicit permission (A1 5.1.2(i)), the forwarded-text description, retention windows.
- Button text "Continue", not "Allow", if a priming screen is used (A2).
Decline path:
- Guide is skipped; the app works without it (A1 bars forcing system functionality).
Never pre-selected:
- Consent boxes, any secondary-use consent.

### C3. Android notification step
- Trigger from a user action (for example "remind me" on a plan) or after the user has used the app a few times; an explanation screen is needed mainly when rationale is required (G8).
- Decline path: in-app reminders only; do not re-ask in a loop; offer Settings link later (G8).
- Never pre-select a marketing or "tips" category.

### C4. iOS notification step
- Prefer provisional authorisation at first plan so no prompt appears; ask for full authorisation in context (A3).
- Pre-prompt screen: one "Continue" button, no mimicry of the alert (A2).
- Decline path: app fully usable; no push needed (A1 4.5.4); check status before showing a Settings link (A3).
- Never pre-select promotional notifications; marketing needs opt-in and an opt-out control (A1 4.5.4).

## D. Gap list (repo docs versus requirements)

| # | Requirement | What the repo docs say | Gap |
|---|---|---|---|
| D1 | Play: no non-financial or personal SMS exfiltration (G1) | `GOOGLE_PLAY_SUBMISSION.md` decision 1: sender numbers including a personal number that passes the keyword check are declared; `PRIVACY_DECLARATIONS.md` section 3: "other messages that look like a transaction" are sent | A personal conversation that contains money words can be sent to the server; this sits near the prohibited line. Review the on-device gate. |
| D2 | Play: prominent disclosure before the permission, affirmative action (G2) | Docs say "explicit user action in Settings" and a screen recording; no disclosure text is documented | Disclosure copy and its placement are not evidenced in the docs. Verify in the app. |
| D3 | Play: web deletion link and data deletion (G4, G2) | In-app delete exists; "and by request at support@buddget.app" | A public web deletion URL naming the app is not documented. Memory deletion cascade not documented. |
| D4 | Apple 5.1.2(i) explicit permission before third-party AI (A1) | `PRIVACY_DECLARATIONS.md` section 5 lists Gemini and Groq as processors; disclosure is in the policy | No in-app AI consent step is documented, for chat, receipts, SMS fallback or voice. |
| D5 | Apple 5.1.2(ii) repurposing needs consent (A1) | Masked SMS copy "kept for improving parsing" | Secondary use consent not documented; will worsen with intake and memory. |
| D6 | Apple 3.2.1(viii) and 5.1.1(ix) (A1) | Docs do not state the Apple account type or any positioning answer | Confirm organisation account; prepare review notes for the planner. |
| D7 | Apple label accuracy (A4) | `APP_STORE_SUBMISSION.md` section 6 table lists audio and photos "linked: No" and omits SMS; `PRIVACY_DECLARATIONS.md` supersedes it (all linked, SMS declared) | Stale table remains in the submission doc; the new data (intake text, memory) is not in either. |
| D8 | Notification request timing (G8, A3) | Manifest has POST_NOTIFICATIONS; docs do not say when it is asked; no mention of provisional authorisation | Unknown; verify and adopt in-context request and provisional on iOS. |
| D9 | Play AI-Generated Content (G5) | No mention of reporting or testing for Buddgy | Optional, add report control. |
| D10 | Play financial features declaration (G3) | Not mentioned | Not documented as done. |
| D11 | Egypt PDPL Executive Regulations (E1 to E3) | Docs mention no Egyptian licence, transfer permit, representative, DPO or 72-hour breach process | Entire Egyptian regime absent from docs. |
| D12 | Notification listener | `NOTIFICATION_LISTENER.md` is a design sketch, not built | Not applicable now. Play policy for listener access was not verified; do not build before it is. |
| D13 | Receipt images "not kept" (repo decision 2) | Needs re-confirmation against provider retention | Gemini terms not verified today. |

## E. Evidence register

All fetched on 2026-12-01.

| id | Title | Issuer | URL | Effective or last updated | Quote | Status |
|---|---|---|---|---|---|---|
| G1 | Use of SMS or Call Log permission groups | Google Play | https://support.google.com/googleplay/android-developer/answer/10208820 | none stated (2026 footer); one change effective 27 Jan 2027 | "only to enable your app's critical core functionality" | fetched |
| G1b | Same page, exceptions table and restriction | Google Play | same | none stated | "may not exfiltrate or share non-financial or personal SMS history" | fetched |
| G2 | User Data policy | Google Play | https://support.google.com/googleplay/android-developer/answer/9888076 | none stated | "Must require affirmative user action" | fetched |
| G3 | Financial Services policy | Google Play | https://support.google.com/googleplay/android-developer/answer/9876821 | none stated | "must complete the Financial features declaration form" | fetched |
| G4 | Account deletion requirements | Google Play | https://support.google.com/googleplay/android-developer/answer/13327111 | none stated (timeline 7 Dec 2023, 31 May 2024) | "in-app path to delete their app accounts and associated data" | fetched |
| G5 | AI-Generated Content policy | Google Play | https://support.google.com/googleplay/android-developer/answer/14094294 | none stated | scope: chatbots where chat is central; summarisation and productivity exempt (paraphrase) | fetched |
| G6 | Data safety section | Google Play | https://support.google.com/googleplay/android-developer/answer/10787469 | last change-log entry 5 Dec 2023 | "Other financial info" examples: salary or debts (paraphrase) | fetched |
| G7 | Target audience and content | Google Play | https://support.google.com/googleplay/android-developer/answer/9285070 | none stated | 18+ only apps can restrict minors (paraphrase) | fetched |
| G8 | Notification runtime permission | Android Developers | https://developer.android.com/develop/ui/views/notifications/notification-permission | none stated | "notifications are off by default" | fetched |
| A1 | App Review Guidelines | Apple | https://developer.apple.com/app-store/review/guidelines/ | no date in fetched text; only first 100,000 of 114,387 chars read | "including with third-party AI, and obtain explicit permission" | fetched |
| A2 | HIG: Privacy | Apple | https://developer.apple.com/design/human-interface-guidelines/privacy (read via JSON data endpoint) | none stated | "Request access only to data that you actually need" | fetched |
| A3 | Asking permission to use notifications | Apple | https://developer.apple.com/documentation/usernotifications/asking-permission-to-use-notifications (JSON endpoint) | copyright 2026, no date | "The system delivers provisional notifications quietly." | fetched |
| A4 | App privacy details | Apple | https://developer.apple.com/app-store/app-privacy-details/ | none stated | "Other Financial Info" examples: salary, income, assets, debts (paraphrase) | fetched |
| A5 | Shortcuts personal automation guide | Apple | https://support.apple.com/guide/shortcuts/intro-to-personal-automation-apd690170742/ios | iOS 27 edition, 2026 | page does not mention message trigger | fetched, does not support the claim |
| A6 | ILMessageFilterExtension | Apple | https://developer.apple.com/documentation/identitylookup/ilmessagefilterextension | none | class summary only | fetched, too thin; limits unverified |
| E1 | Egypt PDPL Executive Regulations issued | CMS | https://cms.law/en/are/legal-updates/egypt-s-pdpl-executive-regulations-issued-one-year-compliance-countdown-begins | published 13 Jan 2026 | "not made publicly available until 25 December 2025" | fetched (secondary) |
| E2 | Executive regulations issued | Lexis Middle East | https://www.lexismiddleeast.com/eJournal/2026-01-14_35/en | 8 Jan 2026 | decree cited as "No. 81/2025" (apparent typo for 816) | fetched (secondary) |
| E3 | Egypt important data protection update | Baker McKenzie | https://www.bakermckenzie.com/en/insight/publications/2026/01/egypt-important-data-protection-update | 9 Jan 2026 | "Decree No. 816 of 2025"; says issued December 2025 | fetched (secondary); conflicts with E1 on issue date |
| E4 | Law No. 151 of 2020 full text | Egypt (copy by Andersen) | https://eg.andersen.com/wp-content/uploads/2026/02/Law-No.-151-of-2020.pdf | n/a | n/a | unverified (fetch cut off) |
| E5 | PDPC site | Personal Data Protection Centre | https://pdpc.gov.eg/ | n/a | page returned title only | unverified |
| E6 | Kennedys, Tamimi, Official Gazette | various | n/a | n/a | n/a | unverified (403, redirect, not found) |
| X1 | Gemini API terms and data use | Google | not fetched | n/a | n/a | unverified |
| X2 | Groq terms for audio | Groq | not fetched | n/a | n/a | unverified |
| X3 | UAE Federal Decree-Law 45/2021; Saudi PDPL; GDPR Art. 3; EU AI Act Annex III | various | not fetched | n/a | n/a | unverified |
| X4 | CBE, FRA, Law 5/2022, consumer protection, NTRA | Egypt regulators | not fetched | n/a | n/a | unverified |
| X5 | CAPMAS, CBE rates, gold and FX data terms | various | not fetched | n/a | n/a | unverified |
| X6 | Budgeting apps' terms and disclaimers | various | not fetched | n/a | n/a | unverified |

## F. Questions for a qualified Egyptian lawyer

1. Is the grace period under Decision No. 816 of 2025 counted from issuance on 1 November 2025 (expired 1 November 2026) or from publication (25 December 2025)? What is the PDPC's current enforcement posture today?
2. Does a company hosting in Frankfurt and processing with US providers (Google Gemini, Groq) need a controller or processor licence, and a separate cross-border transfer permit, for Egyptian users? Is an adequacy list or transfer impact assessment required, and for which destinations?
3. Is financial data "sensitive personal data" under Law 151 and the regulations, and does that require a PDPC permit or written Arabic consent for a budgeting app?
4. If the controller is outside Egypt, who must be the local representative, and is a DPO mandatory for a small startup?
5. What are the data-subject rights, timelines and the 72-hour breach duty in practice, and what are the fines?
6. May voice recordings and free-text intake be processed on a single consent, or are separate consents required?
7. What does the Gemini paid tier and Groq terms guarantee on training, retention and location, and is that enough for a controller-processor relationship under Egyptian law and GDPR? (Terms must be read first.)
8. Which legal basis covers (a) personalisation, (b) aggregate analytics, (c) training or fine-tuning, and what anonymisation standard applies?
9. May the app display CAPMAS statistics, CBE rates, official tariffs and gold or FX prices, and on what licence terms; is scraping third-party sites permitted?
10. Is a personalised budget and savings or debt plan "investment advice" or any FRA-licensed activity (Law 5 of 2022, robo-advisory rules)? Does CBE regulate account aggregation if the app ever links banks?
11. What consumer-protection duties apply to subscriptions, and what disclaimer wording is required for a suggested plan?
12. For Apple guideline 3.2.1(viii) and Play's financial policy: what position and entity structure keep a planning app clearly outside a licensed money-management service?
13. Does an SMS-reading feature raise any NTRA or telecom-secrecy issue in Egypt?
