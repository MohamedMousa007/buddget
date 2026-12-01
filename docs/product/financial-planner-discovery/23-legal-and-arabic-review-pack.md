# 23. Legal and Arabic review pack

Date: 2026-12-01. Readers: an Egyptian lawyer, a native Arabic financial writer, and the local debt-practice reviewer (DECISIONS O7). Nothing in this file is legal advice; it is a list of questions and drafts for qualified people to answer and correct.

## 1. Purpose and how to use it

1. The council ruled (D37) that the interface's Arabic may be machine-drafted and marked as a draft, except three kinds of text: legal-risk wording, consent and disclosure texts, and the advice disclaimer. These are held in English until reviewed (open items O5 and O7).
2. The lawyer reads Part A and answers each question with yes, no, or the wording to use; Part B shows the exact texts those answers apply to.
3. The native writer reads Part B (corrects the proposed Arabic) and Part C (fixes one word per money term and checks each screen).
4. The local debt-practice reviewer (O7, not yet named, and possibly not the lawyer) reads the legal-risk rows of Parts A and B.
5. Part D says what happens to each answer: which key leaves the held list, who signs, and where it is recorded.

Sources read for this pack: `simulation/copy.js`, `simulation/copy.ar.js` (the held list, lines 1275 to 1284), `simulation/engine/questions.js`, `simulation/engine/options.js`, `simulation/engine/fields.js`, `simulation/engine/explain.js`, `simulation/engine/policy.js`, `11-education-and-motivation.md`, `DECISIONS.md`, `13-technical-blueprint.md`, `15-roadmap.md`, `09-currency-and-market-data.md`, `06-data-and-memory-architecture.md`, `10-ai-architecture.md`, `17-adversarial-review-engine.md`, `research/04-law-platform-privacy.md`, and `docs/COPY_GLOSSARY.md`. Every law, rule or guideline named below is named in `research/04-law-platform-privacy.md` (cited as R04 with its finding or evidence id). That research says itself that Egyptian law text was not opened (only law-firm summaries, marked "fetched (secondary)") and that several sources are "unverified". **Every legal reference in this pack must be verified by counsel against the primary text.**

---

## Part A. Questions for the lawyer

Each question gives: why it matters, what the prototype does today, the options we see, and the decision we need. Where the prototype's text and the package's own research disagree, the mismatch is stated first.

### A1. Consent wording before the user's words go to an AI service

- **Why it matters.** R04 finding 11 (Apple guideline 5.1.2(i), evidence A1) says personal data may be shared with third-party AI only after clear disclosure and explicit permission, and calls this "the single most binding rule for the intake". R04 finding 19 (secondary, E1; law text unverified, E4) reports that financial data may be sensitive data under Egypt's Law 151 of 2020 and may need written Arabic consent. The live app already sends chat and the current "describe your situation" text to a model (DECISIONS O5).
- **What the prototype does.** Before the first spoken or typed description, a card titled "Before I read your words" shows `onboard.to_understand_what_you_say` (Part B, row B1-1) with two buttons: "Agree and continue" and "Not now, ask me instead". Declining leads to short questions; the plan works fully without AI (document 10, section 7).
- **Mismatches.** (a) The text says the words are used "to fill in your money picture and nothing else", but the provider's retention and training terms are unread (document 13 section 8; R04 X1, X2 "unverified"), so we cannot yet promise what the provider does. (b) The text does not say the words are kept: document 06 keeps the user's own words in `profile_utterances` until the user deletes them (audio is never stored).
- **Options.** (1) Keep a generic "its AI service". (2) Name the provider(s) and the country where processing happens. (3) Add one sentence that the words are kept in the user's account and can be deleted.
- **Decision needed.** The wording of the consent sentence; whether naming the provider and country is required; whether the consent must be written in Arabic for Egyptian users (R04 F3); whether one tap on "Agree and continue" is a sufficient affirmative act.

### A2. Withdrawing AI consent

- **Why it matters.** R04 finding 12 (Apple 5.1.1(ii), A1) requires an easy way to withdraw consent and bars paid features from depending on it. DECISIONS D10 makes AI sending, long-term memory, product learning and SMS reading separately withdrawable.
- **What the prototype does.** The consent text says "You can take this back at any time in Settings." There is no Settings screen and no withdrawal text in the prototype.
- **Options.** On withdrawal: (1) stop future sending only; (2) also delete the kept words; (3) ask the user which.
- **Decision needed.** What withdrawal must do to words already sent and kept; the wording of the withdrawal screen (to be written after this answer, then held like the rest).

### A3. Cross-border transfer for the AI service and hosting

- **Why it matters.** R04 finding 18 (secondary sources E1 to E3) reports that Egypt's Executive Regulations (Decision No. 816 of 2025, per those summaries) create licences, cross-border transfer permits, a data-protection officer, a local representative for foreign entities and a 72-hour breach notice, and that the one-year grace period has most likely ended. The live database is in Frankfurt and the AI providers named in R04 are US companies (R04 F2).
- **What the prototype does.** The extraction route sends only the utterance, the planning currency and the country; no account names, balances or identifiers (document 13 section 8).
- **Options.** (1) Launch the description feature only after any permit is held. (2) Launch with guided questions only (no AI) for Egyptian users until then. (3) Another route counsel proposes.
- **Decision needed.** Whether a licence and a transfer permit are needed for EU hosting and US AI processing (R04 F2), whether the grace period has ended (R04 F1), and therefore whether release R4 (talk or type, document 15) is blocked until they are held.

### A4. Retention of the user's words

- **Why it matters.** R04 finding 5 requires the privacy policy to state retention and deletion; R04 finding 17 (Apple A4) treats kept transcripts and memory as collected data.
- **What the prototype does.** The typed text is deleted from the device after a successful read (document 06, line 14); the words are kept in the account until the user deletes them; audio is never stored (document 06, `profile_utterances`). The words screen says "Voice note: the sound is not kept, the words are" (`words.voice_note_the_sound_is`).
- **Options.** (1) Keep until the user deletes, and say so. (2) Set a fixed period. (3) Keep only the confirmed facts and delete the words after confirmation.
- **Decision needed.** Whether "kept until you delete them" is acceptable; whether voice and typed text need separate consents (R04 F6); whether provider-side logs must be covered before launch (R04 X1, X2 unread).

### A5. Reading bank and wallet SMS: what the disclosure must say

- **Why it matters.** R04 finding 3 (Google Play User Data policy, G2) requires an in-app prominent disclosure immediately before the permission request, with an affirmative action; leaving the screen must not count as consent.
- **What the prototype does.** The "Keeping it true" screen shows five labelled lines (Part B, rows B1-2 to B1-7): what is read, where it goes, how long it is kept, how to turn it off, then "Continue" or "Not now".
- **Mismatches with the research.** (a) **Retention.** The screen says "The message for 30 days, then only the transaction." R04 C1 lists more: 30 days, 7 days for rejected or one-time-code messages, a 60-day cap, and a masked copy kept for parsing. (b) **Personal messages.** The screen says "Personal messages never leave your phone." R04 gap D1 says a personal message that contains money words can pass the keyword check and be sent. (c) **AI fallback.** The screen says an unreadable message "is passed to its AI service"; it does not say where that service is (see A3).
- **Options.** (1) Fix the product so the screen's sentences are true, then keep them. (2) Change the sentences to match today's behaviour. (3) Both.
- **Decision needed.** Which retention facts must appear on the screen; whether "never leave your phone" may be said; the final wording.

### A6. SMS: second uses and telecom secrecy

- **Why it matters.** R04 finding 13 (Apple 5.1.2(ii)) and gap D5: the masked SMS copy "kept for improving parsing" is a second purpose that may need its own consent. R04 F13 asks whether SMS reading raises any NTRA or telecom-secrecy issue in Egypt (unverified).
- **What the prototype does.** One consent for SMS tracking; no separate consent for the masked copy.
- **Decision needed.** Whether the masked copy needs its own consent and text; whether any Egyptian telecom rule applies (R04 F13).

### A7. Reminders

- **Why it matters.** R04 finding 16 (Apple A1, A3): push must not carry sensitive information, must not be required, and needs an opt-out. R04 finding 10 (Android, G8): ask only after the user knows the app. R04 finding 18 mentions a permit for electronic direct marketing under the Egyptian regulations (secondary source).
- **What the prototype does.** After the first plan, three separate switches (pay day, a bill due in three days, a line running over), with "Amounts are never shown in a notification" and "“Continue” opens your phone's own question. The app works fully without notifications." (rows B1-8, B1-9).
- **Decision needed.** Whether plan reminders are outside "electronic direct marketing"; whether the two held sentences may be shown as written (translated); whether each reminder type needs its own consent record.

### A8. Positioning: planning information, not financial advice

- **Why it matters.** R04 finding 14 (Apple 3.2.1(viii) and 5.1.1(ix)): "money management" apps are expected from a licensed institution and a legal entity; R04 calls this the largest store risk. R04 finding 8 (Google Play Financial Services, G3): a financial features declaration is required. R04 F10 asks whether a personal budget and debt plan is investment advice or any licensed activity under Egyptian rules (Law 5 of 2022 is named there as unverified).
- **What the prototype does.** The plan says what it calculates and where each number comes from; it never names a product; debt order is the user's choice when money is short (D26).
- **Options.** (1) Position as tracking, planning and education, with review notes for Apple. (2) Seek a licence or partner. (3) Change features that look like advice.
- **Decision needed.** Yes or no: may the app be positioned as planning information and not financial advice in Egypt, and on the stores; which entity structure (R04 F12).

### A9. The advice disclaimer

- **Why it matters.** R04 F11 asks what disclaimer wording a suggested plan requires (unverified; R04 X6 says established apps' disclaimers were not read).
- **What the prototype does.** One line at the foot of the plan: `plan.figures_are_for_planning_buddgy` (row B1-10). Document 11, moment E19, adds a "general information and not advice" line wherever investing is mentioned.
- **Decision needed.** The wording; whether it must also appear at onboarding, in the terms, or beside specific suggestions (trims, debt order, safety net size).

### A10. The legal-risk sentence beside a debt backed by signed cheques or a trust receipt

- **Why it matters.** The product's only basis is stated in document 17, row C5: consumer instalments in Egypt "are often backed by signed cheques or trust receipts", whose enforcement "can be criminal rather than civil", **"argued from general knowledge of Egyptian practice; to verify with counsel"**. `engine/policy.js` line 103 repeats this note. The `research/` folder holds no Egyptian debt-practice research (research 01 finding 5 covers UK practice only; document 02 row 41 says the Egyptian mapping is not researched).
- **What the prototype does.** For every non-family debt the engine asks whether cheques or a trust receipt were signed (rows B2-1 to B2-6). If yes, the debt is flagged "Legal risk" and listed first, as a suggestion only, on the "When money is short" screen, with the sentence in row B1-11 ending "Not legal advice." The engine never applies the order itself (D26, K3).
- **Options for the sentence.** (1) Keep "can carry legal risk" and "worth speaking to the lender early". (2) A softer form with no risk claim ("Because cheques or a trust receipt are involved, it may be worth speaking to the lender early."). (3) Name a debt-advice body (document 11, section 10, row 6 leaves this to the local reviewer).
- **Inconsistency to settle.** Some strings say "carries legal risk" (rows B1-12, B2-4) and the main sentence says "can carry legal risk" (row B1-11). One level of certainty should be chosen.
- **Decision needed.** Whether the app may say anything about legal risk at all; which certainty word; whether suggesting the user speak to the lender early is acceptable; whether "Not legal advice" is enough; whether listing such debts first is itself advice.

### A11. Asking whether the user signed cheques or a trust receipt

- **Why it matters.** The answer may describe possible criminal exposure. Whether that is a special kind of data was not researched.
- **What the prototype does.** Stores the answer as the debt's "standing" and shows it on the debt card (`standing.legal`, row B1-13).
- **Decision needed.** Whether this answer needs its own consent, extra protection, or a shorter retention; whether the question wording (row B2-1, B2-2) is acceptable.

### A12. Anonymised totals for shared ranges (minimum group size 30)

- **Why it matters.** Document 09 section 10 and D34: the app's own anonymised totals may be shown as a typical range ("From households using Buddget, [month]") only from groups of at least 30 people with the same city group and household size, and only from users who gave the separate "product learning" consent (D10). R04 finding 12 (Apple 5.1.1(ii)) says even anonymous data needs consent for collection; R04 F8 asks what anonymisation standard applies (unverified).
- **What the prototype does.** Nothing: the table of ranges starts empty (K7) and no range is shown. The "looks low for a household like yours" text exists (`build.households_like_yours_usually_spend`, moment E22) but cannot appear until a range is verified.
- **Decision needed.** Whether 30 is enough to count as anonymised for Egyptian law; whether consent is required and its wording (no product-learning consent text exists yet, see "Missing texts" below); the source label wording.

### A13. Deletion and the web deletion page

- **Why it matters.** R04 finding 6 (Google Play, G2 and G4): an in-app deletion path and a public web deletion link are both required, and retained data must be disclosed. R04 gap D3: no web deletion page naming the app is documented; only an email request.
- **What the planner adds.** Account deletion cascades to facts, utterances, savings circles and plan traces (document 13 section 8). Provider-side logs are unknown (R04 X1, X2).
- **Decision needed.** The deletion page's text and the time limit to state; what retained data must be disclosed; whether deleting a single fact or utterance (document 06) needs any confirmation text beyond the copy glossary's "This can't be undone."

### A14. The remaining legal prerequisites the package lists

Please confirm, correct or strike each (sources: document 13 section 11, document 15 "start in week one", R04 F1 to F13):

1. Grace period and enforcement posture under the Executive Regulations (R04 F1).
2. Controller or processor licence; data-protection officer; local representative (R04 F2, F4).
3. Data-subject rights, timelines, the 72-hour breach notice, and fines (R04 F5).
4. Legal basis for personalisation, aggregate analytics, and training (R04 F8).
5. Display of official statistics, central bank rates, tariffs, gold and exchange prices; licence terms; scraping (R04 F9).
6. Consumer-protection duties for subscriptions (R04 F11).
7. Store items handled as console work but needing a legal view: Play SMS declaration re-submission when the use changes (R04 finding 1), Play financial features declaration (finding 8), Play Data safety and Apple privacy labels for the description, voice and memory (findings 7, 17), the privacy policy rewrite (finding 5), an in-app "report this answer" control (finding 9, optional).
8. AI provider data-processing agreements, once the terms are read (document 13 section 11; R04 F7).

### Missing texts (no string exists in the prototype)

These are required by the package but have no English text yet. They should be written, then held and reviewed like Part B:

- Consent for long-term memory, and consent for product learning (D10).
- The Settings screens to withdraw each consent (D10; R04 finding 12).
- The web deletion page and the in-app deletion confirmation for planner data (R04 finding 6; document 13).
- The iPhone Shortcuts disclosure for sharing forwarded message text with the AI service (R04 C2).
- The source label for app-derived ranges ("From households using Buddget, [month]" appears only in document 09).

---

## Part B. The held texts

**Proposal for review, not shown in the app.** The Arabic column below is a proposal for the native writer and the lawyer to correct. In the prototype these keys show in English with the note "هذا النص ينتظر مراجعة قانونية قبل ترجمته" (`HELD_NOTE`, `copy.ar.js` line 1284). Placeholders in braces (`{a}`) are filled by the app and must stay in the Arabic. Arabic is simple Modern Standard Arabic, short sentences, no exclamation marks, no blame.

### B1. The 13 keys on the held list (`copy.ar.js`, `HELD`, lines 1275 to 1281)

| Row | Key | English, exactly as in `copy.js` | Screen | Why held | Proposed Arabic (for review) |
|---|---|---|---|---|---|
| B1-1 | `onboard.to_understand_what_you_say` | To understand what you say or type, Buddgy sends your words, your country and your currency to its AI service. They are used to fill in your money picture and nothing else. You can take this back at any time in Settings. | Onboarding, "How would you like to tell me about your money?", card "Before I read your words" (`screens/onboard.js` lines 26 and 38) | Consent (AI) | لكي يفهم بادجي ما تقوله أو تكتبه، يرسل كلامك وبلدك وعملتك إلى خدمة ذكاء اصطناعي يستخدمها. يُستخدم ذلك لملء صورة أموالك فقط، ولا شيء غيره. يمكنك سحب هذه الموافقة في أي وقت من الإعدادات. |
| B1-2 | `after.when_your_bank_or_wallet` | When your bank or wallet texts you about a payment, Buddgy records it, so the plan can be checked against what really happens. | "Keeping it true" (`screens/after.js`), section "Track bank messages automatically" | Disclosure (SMS) | عندما تصلك رسالة من البنك أو المحفظة عن عملية دفع، يسجّلها بادجي، حتى تُقارَن الخطة بما يحدث فعلًا. |
| B1-3 | `after.bank_and_wallet_messages_only` | Bank and wallet messages only. Personal messages never leave your phone. | Same, under "What is read" | Disclosure (SMS); see A5 mismatch (b) | رسائل البنوك والمحافظ فقط. الرسائل الشخصية لا تخرج من هاتفك أبدًا. |
| B1-4 | `after.to_buddget_s_server_to` | To Buddget's server, to become a transaction. A message it cannot read is passed to its AI service. | Same, under "Where it goes" | Disclosure (SMS, AI) | إلى خادم بادجت، لتتحول إلى معاملة. والرسالة التي لا يستطيع قراءتها تُرسَل إلى خدمة الذكاء الاصطناعي التي يستخدمها. |
| B1-5 | `after.the_message_for_days_then` | The message for 30 days, then only the transaction. | Same, under "How long it is kept" | Disclosure (retention); see A5 mismatch (a) | تُحفظ الرسالة 30 يومًا، ثم تبقى المعاملة وحدها. |
| B1-6 | `after.any_time_in_settings` | Any time, in Settings. | Same, under "Turning it off" | Disclosure (withdrawal) | في أي وقت، من الإعدادات. |
| B1-7 | `after.nothing_is_switched_on_until` | Nothing is switched on until you continue. On Android your phone then asks its own question; on iPhone a two-minute setup with Shortcuts follows. “Not now” changes nothing else in the app. | Same, below the five lines | Consent (SMS) | لا يُفعَّل شيء قبل أن تختار المتابعة. على أندرويد يسألك هاتفك بعد ذلك سؤاله الخاص، وعلى آيفون يأتي بعده إعداد قصير مدته دقيقتان في تطبيق الاختصارات. واختيار «ليس الآن» لا يغيّر شيئًا آخر في التطبيق. |
| B1-8 | `after.choose_what_you_want_to` | Choose what you want to hear about. Amounts are never shown in a notification. | Same, section "Reminders" | Disclosure (reminders) | اختر ما تريد أن نذكّرك به. لا تظهر المبالغ في الإشعارات أبدًا. |
| B1-9 | `after.continue_opens_your_phone_s` | “Continue” opens your phone's own question. The app works fully without notifications. | Same, section "Reminders" | Consent (reminders) | زر «متابعة» يفتح سؤال هاتفك الخاص. التطبيق يعمل بالكامل دون إشعارات. |
| B1-10 | `plan.figures_are_for_planning_buddgy` | Figures are for planning. Buddgy gives information, not financial advice. Prices used: {a}. | "Your plan", foot of the page (`screens/plan.js`) | Advice disclaimer | الأرقام للتخطيط. يقدّم بادجي معلومات، وليس نصيحة مالية. الأسعار المستخدمة: {a}. |
| B1-11 | `build.marked_and_shown_first_as` | Marked and shown first as a suggestion only, because cheques or a trust receipt are involved: that can carry legal risk, and it is worth speaking to the lender early. Not legal advice. | "When money is short" (ranking), under the "Legal risk" chip (`screens/build.js` line 116); moment E21 | Legal risk | عليه علامة ويظهر أولًا كاقتراح فقط، لأن فيه شيكات أو إيصال أمانة. قد يحمل هذا خطرًا قانونيًا، ومن المفيد التحدث مع الدائن مبكرًا. هذه ليست نصيحة قانونية. |
| B1-12 | `plan.you_signed_cheques_or_a` | . You signed cheques or a trust receipt for it, which carries legal risk | "Your plan", a debt line's description (`screens/plan.js` line 38). Fragment inside `plan.the_payment_you_agreed_to` ("The payment you agreed to{a}.{b}{c}{d}"), giving "The payment you agreed to. You signed cheques or a trust receipt for it, which carries legal risk." | Legal risk | . وقّعت من أجله شيكات أو إيصال أمانة، وهذا يحمل خطرًا قانونيًا |
| B1-13 | `standing.legal` | cheques or a trust receipt signed | Debt cards on "What I understood" and "What Buddgy knows" (`describe()` in `copy.js`), as "{debt}: {amount}, cheques or a trust receipt signed" | Legal risk | وُقّعت شيكات أو إيصال أمانة |

### B2. Engine texts held by text match (`HELD_TEXT = /cheque|trust receipt|legal risk/i`, `copy.ar.js` line 1283)

These have no key in `copy.js`; the engine builds them, and any text containing "cheque", "trust receipt" or "legal risk" is shown in English with the held note. The English is quoted from the source line; `${d.label}` is the debt's name, filled by the app.

| Row | Where (file, line) | English, exactly as in the engine | Screen | Proposed Arabic (for review) |
|---|---|---|---|---|
| B2-1 | `engine/questions.js` 88, question `debt.standing` (ask, where the country pack sets legal risk) | If ${d.label} is not paid, could you lose the car or the home, or did you sign cheques or a trust receipt for it? | Questions | إذا لم يُسدَّد {الدين}، هل يمكن أن تفقد السيارة أو البيت، أو هل وقّعت من أجله شيكات أو إيصال أمانة؟ |
| B2-2 | `engine/questions.js` 100, question `debt.security` (ask) | Did you sign cheques or a trust receipt for ${d.label}? | Questions | هل وقّعت شيكات أو إيصال أمانة من أجل {الدين}؟ |
| B2-3 | `engine/questions.js` 100, question `debt.security` (why) | A debt backed by cheques or a trust receipt carries legal risk and is flagged when you choose what to pay first. | Questions | الدين المضمون بشيكات أو إيصال أمانة يحمل خطرًا قانونيًا، وتظهر عليه علامة حين تختار ما تدفعه أولًا. |
| B2-4 | `engine/questions.js` 100, option; `engine/fields.js` 132, option | Yes, cheques or a trust receipt | Questions | نعم، شيكات أو إيصال أمانة |
| B2-5 | `engine/fields.js` 132, field label | Cheques or a trust receipt? | Questions | شيكات أو إيصال أمانة؟ |
| B2-6 | `engine/options.js` 2, `STANDING_OPTIONS[0]` | I signed cheques or a trust receipt for it | Questions (`debt.standing`) | وقّعت من أجله شيكات أو إيصال أمانة |
| B2-7 | `engine/questions.js` 43, question `debts.rank` (why) | The plan does not choose between the people and lenders you owe. Items marked as carrying legal risk are shown first as a suggestion. | "Which would you pay first?" | الخطة لا تختار بين الأشخاص والجهات التي تدين لها. البنود التي عليها علامة خطر قانوني تظهر أولًا كاقتراح. |
| B2-8 | `engine/questions.js` 43, suffix added to each flagged option of `debts.rank` | (cheques or a trust receipt: legal risk) | "Which would you pay first?" | (شيكات أو إيصال أمانة: خطر قانوني) |
| B2-9 | `engine/explain.js` 103 | It is marked as carrying legal risk, so it was suggested first when money is short. | A debt's explanation in the plan | عليه علامة خطر قانوني، لذلك اقتُرح أولًا حين لا يكفي المال. |

Not counted: `simulation/lab.js` line 16 mentions cheques in a reviewer-only lab note, not shown to a user. Comments in `options.js` line 3, `policy.js` and `allocate.js` are code notes.

### B3. In scope but not held today (already drafted in Arabic): reviewers decide

These texts fall inside the three held kinds, or are named by document 11 or O7, but the prototype shows their Arabic draft. We recommend the reviewers either approve the draft or add the key to the held list.

| Row | Key | English, exactly as in `copy.js` | Current Arabic draft (`copy.ar.js`) | Why it is in scope |
|---|---|---|---|---|
| B3-1 | `build.legal_risk` | Legal risk | خطر قانوني | Legal-risk chip on the ranking screen |
| B3-2 | `plan.legal_risk` | , legal risk | ، خطر قانوني | Legal-risk tag in "When each debt is cleared" |
| B3-3 | `standing.legal_neutral` | carries legal risk | فيه خطر قانوني | Legal-risk wording on debt cards |
| B3-4 | `plan.there_is_not_enough_this` | There is not enough this month for everything you owe, so this gets {a} of {b}, in the order you chose. Talking to the lender before the due date helps. | لا يكفي المال هذا الشهر لكل ما عليك، فيحصل هذا على {a} من {b}، بالترتيب الذي اخترته. التحدث مع الدائن قبل الموعد يساعد. | "Speak to the lender" advice (A10, O7) |
| B3-5 | `plan.missing_it_could_cost_you` | . Missing it could cost you what it pays for | . التأخر فيه قد يُفقدك ما يدفع ثمنه | Consequence wording for secured debts (O7) |
| B3-6 | `build.what_you_must_pay_this` | What you must pay this month is more than what comes in. What you need to live is paid first. After that there is {a} for everything you owe, and the choice of order is yours, not mine. | ما يجب أن تدفعه هذا الشهر أكثر من دخلك. ما تحتاجه للعيش يُدفع أولًا. بعد ذلك يبقى {a} لكل ما عليك من ديون، والترتيب اختيارك أنت لا اختياري. | Shortfall and ranking screen (moment E21; O7: "Do not ship before review") |
| B3-7 | `build.until_you_choose_a_is` | Until you choose, {a} is kept aside and not shared out. Nothing changes until you choose. | حتى تختار، يبقى {a} محجوزًا ولا يُوزَّع. لا يتغير شيء حتى تختار. | Ranking screen (O7); see the note on محجوز in Part C |
| B3-8 | `build.households_like_yours_usually_spend` | Households like yours usually spend {a} {b} to {c} a month on this ({d}, {e}). Your figure stays as you gave it; I only ask in case a digit is missing or it is for a different period. | البيوت المشابهة لبيتك تصرف عادةً على هذا من {a} {b} إلى {c} شهريًا ({d}، {e}). رقمك يبقى كما أعطيته؛ أسأل فقط تحسبًا لرقم ناقص أو لمدة مختلفة. | Moment E22, "held for review" in document 11 line 94; shared ranges (A12) |
| B3-9 | `onboard.before_i_read_your_words` | Before I read your words | قبل أن أقرأ كلامك | Title of the AI consent card |
| B3-10 | `onboard.agree_and_continue` | Agree and continue | أوافق وأتابع | The AI consent control (A1) |
| B3-11 | `onboard.not_now_ask_me_instead` | Not now, ask me instead | ليس الآن، اسألني بدلًا من ذلك | The AI decline control |
| B3-12 | `after.track_bank_messages_automatically` | Track bank messages automatically | تتبع رسائل البنك تلقائيًا | SMS disclosure title |
| B3-13 | `after.what_is_read` | What is read | ما الذي يُقرأ | SMS disclosure heading |
| B3-14 | `after.where_it_goes` | Where it goes | أين تذهب | SMS disclosure heading |
| B3-15 | `after.how_long_it_is_kept` | How long it is kept | مدة الحفظ | SMS disclosure heading |
| B3-16 | `after.turning_it_off` | Turning it off | الإيقاف | SMS disclosure heading |
| B3-17 | `after.pay_day_what_to_set` | Pay day: what to set aside | يوم القبض: ما تدّخره | Reminder switch label |
| B3-18 | `after.a_bill_is_due_in` | A bill is due in three days | فاتورة مستحقة بعد ثلاثة أيام | Reminder switch label |
| B3-19 | `after.a_line_is_running_over` | A line is running over | بند تجاوز حده | Reminder switch label |
| B3-20 | `words.voice_note_the_sound_is` | Voice note: the sound is not kept, the words are | رسالة صوتية: لا يُحفظ الصوت، يُحفظ الكلام | Retention claim (A4) |
| B3-21 | `ask.honest` | Buddgy answers from your plan's own numbers. It cannot invent a figure. | يجيب بادجي من أرقام خطتك نفسها، ولا يخترع رقمًا. | A promise about the AI's behaviour |

Counts: 13 held keys (B1), 9 engine texts held by text match (B2), 21 in-scope texts not held today (B3).

---

## Part C. For the native Arabic writer

### C1. Glossary of money terms

"Draft" means the word the current Arabic draft (`copy.ar.js`) already uses; "proposed" means no draft word was found and this is a suggestion. The Egyptian column is the everyday spoken word a user may say or expect; the interface stays in Modern Standard Arabic (D37, `COPY_GLOSSARY.md`), so the Egyptian word is for recognition and for the voice path, not for the screen, unless the writer decides otherwise. Document 11 section 9.2 asks for one fixed term per concept across the app, including the engine and Buddgy's chat.

| # | English term | Modern Standard Arabic (draft or proposed) | Egyptian everyday alternative | Note where they differ |
|---|---|---|---|---|
| 1 | income, money in | الدخل (draft) | الفلوس اللي بتدخل / الدخل | |
| 2 | salary | الراتب (proposed) | المرتب | المرتب means a salary only; a trader's income is not مرتب |
| 3 | pay day | يوم القبض (draft) | يوم القبض / أول الشهر | Same word; "أول الشهر" assumes monthly pay, which is not always true |
| 4 | usual month, typical month | شهر عادي (draft) | شهر عادي | |
| 5 | a month you can count on | شهر تستطيع الاعتماد عليه (draft) | شهر مضمون | |
| 6 | slow month | الشهر الضعيف (draft) | شهر واقف / شهر الشغل فيه قليل | "ضعيف" can read as a judgement; consider "الشهر الأقل دخلًا" |
| 7 | it varies | يتغير (draft) | بيختلف | |
| 8 | before deductions | قبل الخصومات (draft) | قبل الخصم / قبل الاستقطاعات | |
| 9 | what reaches you (net pay) | ما يصلك فعلًا (draft) | الصافي / اللي بيوصل إيدك | |
| 10 | what you must pay | ما يجب أن تدفعه (draft) | اللي لازم يتدفع | "يجب" may sound like an order; check tone |
| 11 | what you need to live (needs) | ما تحتاجه للعيش (draft) | الأساسيات / مصاريف البيت الأساسية | |
| 12 | a need | احتياج (draft) | حاجة أساسية | |
| 13 | bill | فاتورة (draft) | فاتورة / حساب | |
| 14 | bills with a date | فواتير لها موعد (draft) | فواتير ليها ميعاد | |
| 15 | due, due date | مستحق، موعده (draft) | ميعاد الدفع | |
| 16 | catching up on a bill | لحاق بفاتورة (draft) | — | "لحاق" is unusual in this sense; consider "استكمال فاتورة موعدها قريب" |
| 17 | safety net | مدّخرات الطوارئ (draft) | قرش أبيض لليوم الأسود / فلوس للطوارئ | The draft also uses "احتياطي" (`plan.a_small_cushion_so_one`); pick one |
| 18 | a first safety net | أول مدّخرات للطوارئ (draft) | — | |
| 19 | a fuller safety net | مدّخرات طوارئ أكبر (draft) | — | |
| 20 | costly debt | الدين المكلف (draft) | دين غالي / فوايده عالية | |
| 21 | interest | الفائدة (draft) | الفايدة / الفوايد | Religiously sensitive (document 11, 9.2): state what is calculated, nothing more |
| 22 | interest rate | سعر الفائدة (draft) | نسبة الفايدة | |
| 23 | flat rate | فائدة ثابتة (draft) | فايدة ثابتة / فلات | Conflict: "ثابتة" also means fixed (not variable). The concept is interest charged on the whole original loan; a fixed-vs-variable reading is wrong |
| 24 | reducing balance | الرصيد المتناقص (draft) | على الرصيد اللي بيقل | |
| 25 | % a year | سنويًا (draft) | في السنة | |
| 26 | savings circle | الجمعية (draft) | الجمعية | Same word; the English gloss "gam'eya" is only for English |
| 27 | payout (from the circle) | قبض الجمعية (draft) | قبض الجمعية / الدور | |
| 28 | contribution to the circle | قسطك في الجمعية (draft) | قسط الجمعية | |
| 29 | instalment | قسط (draft) | قسط | Document 11 E03 asks to confirm it covers bank and shop instalments |
| 30 | payment (on a debt) | قسط (draft) / دفعة (proposed) | قسط | The draft uses قسط for every payment (`line.payment`, `plan.the_payment_you_agreed_to`); a card's minimum payment is not an instalment |
| 31 | debt, what you owe | دين، ما عليك من ديون (draft) | اللي عليك | "ديون" for money owed to family may feel heavy |
| 32 | lender | الدائن (draft) | البنك / الجهة / اللي مسلفك | Formal; check it reads naturally on the shortfall screen |
| 33 | owed to family or a friend | لعائلة أو صديق (draft) | سلف من العيلة | |
| 34 | cheques | شيكات (proposed, held) | شيكات | Held: lawyer confirms |
| 35 | trust receipt | إيصال أمانة (proposed, held) | إيصال أمانة / وصل أمانة | Held: lawyer confirms the legal name |
| 36 | legal risk | خطر قانوني (draft, B3-1) | مشكلة قانونية | Must not sound like a threat (document 11, E21) |
| 37 | shortfall, short by | العجز / ينقص (draft) | ناقص / مش مكفي | "العجز" also means disability or incapacity; check tone |
| 38 | covered | مغطى (draft) | متغطي / مكفي | |
| 39 | left over | المتبقي (draft) | اللي فاضل | |
| 40 | no job yet (unassigned money) | بلا مهمة بعد (draft) | فلوس لسه ملهاش مكان | |
| 41 | kept aside (until you choose) | محجوز (draft) | متشال على جنب | Conflict: "حجز" is also the legal word for seizure of assets; risky beside legal-risk text. Consider "مُجنَّب" or "موضوع جانبًا" |
| 42 | hold back (for a later bill) | احتفظ به (draft) | شيل على جنب | Document 11 E12: must read as protection, not penalty |
| 43 | trim | تخفيض (draft) | تقليل / توفير | "تخفيض" also means a shop discount; consider "تقليل" |
| 44 | lifestyle | أسلوب حياتك (draft) | الخروجات / المصاريف الشخصية | |
| 45 | everyday spending | المصروف اليومي (draft) | مصروف اليوم | |
| 46 | lowest point | أدنى نقطة (draft) | — | |
| 47 | estimate | تقدير (draft) | تقريبًا | |
| 48 | goal | هدف (draft) | حاجة بحوّش لها | |
| 49 | savings | المدّخرات (draft) | التحويشة | Matches `COPY_GLOSSARY.md` (area name) |
| 50 | long-term saving | ادخار طويل المدى (draft) | تحويشة | |
| 51 | savings account | حساب ادخار (draft) | حساب توفير | Egyptian banks say "حساب توفير"; consider using it |
| 52 | certificate | شهادة (draft) | شهادة | Bank savings certificate; may need "شهادة ادخار" at first use |
| 53 | mobile wallet | محفظة إلكترونية (draft) | محفظة / فودافون كاش | Conflict: `COPY_GLOSSARY.md` uses محفظة for a "pocket" inside Savings |
| 54 | cash | نقدًا (draft) | كاش | |
| 55 | credit card | بطاقة ائتمان (draft) | كريدت كارد / فيزا | |
| 56 | debit card | بطاقة خصم (draft) | فيزا / كارت | Users often call every card "فيزا" |
| 57 | plan | خطة (draft) | ميزانية | Conflict: `COPY_GLOSSARY.md` says the plan users see is الميزانية, "budget plan" only for the planner screens; decide which the planner uses |
| 58 | plan currency | عملة خطتك (draft) | — | |
| 59 | exchange rate | سعر الصرف (draft) | سعر الدولار | `plan.rate_used` is drafted "السعر المستخدم", which does not say it is an exchange rate |
| 60 | transaction | معاملة (draft) | عملية | Matches `COPY_GLOSSARY.md` |
| 61 | household allowance | مصروف البيت (draft) | مصروف البيت | |
| 62 | zakat | الزكاة (draft) | الزكاة | Neutral wording: what is calculated, never what is owed religiously (document 11, 9.2) |
| 63 | prices rise (inflation) | التضخم / ترتفع الأسعار (draft) | الغلا | |

63 terms. Seven conflicts need a decision: rows 6, 23, 30, 41, 43, 53 and 57.

### C2. What to check on each screen

1. **Numbers and agreement.** Arabic nouns after numbers change form (one, two, three to ten, eleven and up). The prototype avoids this by writing counts as "{noun}: {n}" (`plural()` in `copy.js`), and some drafts still put a number before a plural noun ("{n} بطاقات تحتاج"). Check every string with `{n}`, `{a}` or a count.
2. **Gender.** The app does not know the reader's gender (document 11, 9.4). Prefer nouns and the passive over gendered verbs; check every household, partner and parent string; Buddgy uses one neutral form of address throughout.
3. **Inserted names.** A person's or debt's name fills `{name}`, `{a}`, `{label}`. Check that the sentence still reads with a masculine or feminine name, a bank name, or an English name.
4. **Direction.** Text runs right to left; amounts, currency codes and gram-purity strings stay left to right inside it (isolated by `ltr()`), and digits are never flipped (document 11, 9.3). Look for a currency code landing on the wrong side of its number, and for punctuation that jumps at the end of a mixed line.
5. **Fragments.** Several keys are pieces joined into a sentence (for example `plan.you_signed_cheques_or_a` inside `plan.the_payment_you_agreed_to`). Read the joined sentence on the screen, not the key alone.
6. **Tone.** No exclamation marks except celebration; no blame; errors say what did not happen, then what to do (`COPY_GLOSSARY.md`). Avoid loss-framed pressure. The legal-risk and shortfall texts must not sound like a threat.
7. **One word per concept.** Use the glossary above in every screen, in the engine's reason lines and in Buddgy's chat.
8. **Held texts.** On every Arabic screen, confirm the held texts still show in English with the review note, and that no held text has slipped through with an Arabic draft.

---

## Part D. After review

1. **Who signs.**
   - The lawyer signs Part A answers and the legal and consent meaning of every row in B1, B2 and B3.
   - The native financial writer signs the Arabic wording of every row and the glossary.
   - The local debt-practice reviewer (O7) signs rows B1-11 to B1-13, B2-1 to B2-9 and B3-1 to B3-7 before the shortfall screen goes beyond testers.
   - The owner adopts the result.
   - A row ships in Arabic only with the lawyer's and the writer's signatures; legal-risk rows also need the O7 reviewer's.
2. **Where it is recorded.**
   - Each signed answer becomes a decision row in `DECISIONS.md` (closing or narrowing O5 and O7), with the date, the signer's role and the rows it covers.
   - If the lawyer changes the English, `simulation/copy.js` (or the engine line in B2) is changed first. The new English is then reviewed again.
3. **Which keys leave the held list, and how.** This file changes nothing. The steps below are for the session that applies the review:
   - **A B1 row:** remove its key from `HELD` in `simulation/copy.ar.js` and add its approved Arabic to `STR_AR`.
   - **A B2 row:** add its approved Arabic to the engine tables in `copy.ar.js`, then narrow or remove `HELD_TEXT` once every matching text has an approved translation. While `HELD_TEXT` stays, any engine text containing the three phrases remains in English.
   - **A B3 row:** either confirm the draft or, if the reviewers withhold approval, add the key to `HELD` until the replacement is approved.
4. **The missing texts.** Once the lawyer answers A2, A12 and A13, the texts listed under "Missing texts" are written in English. They are then held, and come back through this pack as new rows.
5. **Before release.** The roadmap's legal prerequisites (document 13 section 11; document 15) are confirmed closed in `DECISIONS.md` before release R4 (talk or type) and before any external release of the shortfall screen (O7).
