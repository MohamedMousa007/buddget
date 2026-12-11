# Store privacy answers (App Store and Google Play)

Written 2026-11-02, corrected 2026-12-10 against the code (wave 2B QA), so the first submission matches what the apps actually do. The iOS manifest (`ios/App/App/PrivacyInfo.xcprivacy`) now declares the same data types as the table below; keep the two in step with the privacy policy.

## Data the apps collect
All of it is linked to the account, none of it is used for tracking, and none is sold. The apps use no advertising identifier and show no App Tracking Transparency prompt.

| Data (Apple name / Play name) | Why | Where it comes from |
|---|---|---|
| Email address | Account, sign-in, support replies | Sign-up |
| Name | Account display | Profile |
| Phone number (optional) | Profile contact | Profile |
| Country (picked) and city (typed), both optional; declared as Coarse Location / Approximate location | Profile fields the person can fill in; country also selects which Sparks packs are offered and the admin portal shows it on the user record (the admin API strips city and phone) | Profile edit (`src/components/features/settings/ProfileBody.tsx:69-74`, stored in `profiles`; `src/app/api/admin/users/[id]/route.ts:46`) |
| Purchase history | Subscription and Sparks purchases, so Pro and Sparks balances are granted and restored. RevenueCat receives the purchase records from the store; the server keeps a receipt per purchase | In-app purchase (`@revenuecat/purchases-capacitor`, `com.android.vending.BILLING`, webhook `src/app/api/billing/revenuecat/route.ts`) |
| User ID | Account | Sign-up |
| Device ID (push token) | Notifications | Push registration |
| Other financial info / Financial info | The app's purpose: expenses, income, debts, savings, balances | Entered by the user or read from bank messages |
| Other user content / Messages | Bank message text the user forwards (iOS Shortcut, Android SMS) so transactions are created. Raw text is masked and deleted on a schedule (`sms_retention_enabled`, daily job) | User-forwarded or received SMS |
| Photos | Receipt scanning and attachments | Camera / photo library |
| Audio | Voice expense entry (sent for transcription, not kept) | Microphone |
| Product interaction | Product analytics | App usage events |
| Crash data and performance data | Fixing crashes (Sentry) | Crash reporter |

## App Store Connect privacy label
Declare the rows above. The iOS manifest carries Purchase History (`NSPrivacyCollectedDataTypePurchaseHistory`) and Coarse Location (`NSPrivacyCollectedDataTypeCoarseLocation`, for country and city). Every type: **Linked to the user = yes, Used for tracking = no**. Purposes: App Functionality for account, financial, content, photo, audio, device and location data; Analytics for product interaction, crash and performance data.

### Country and city (decided 2026-12-10, owner-authorized)
What is collected: the optional profile country (picker) and city (free text), stored in `profiles`, shown to the person and, for country, in the admin portal user record (the admin API strips city). Country also selects which Sparks packs are offered. The RevenueCat webhook additionally stores the store's 2-letter country on the entitlement (`src/app/api/billing/revenuecat/route.ts:62`), which is the storefront region, not a device location. No GPS, location permission or IP geolocation is used. Not shared, not used for tracking or advertising.

Category: **Location > Coarse Location**. Apple defines Coarse Location as "Information that describes the location of a user or device with lower resolution than a latitude and longitude with three or more decimal places", and a typed city or country is exactly that. Physical Address ("home address, physical address, or mailing address") does not fit: no street or postal address is collected.

App Store Connect > App Privacy > Location > Coarse Location: Collected = yes; Linked to the user = yes; Used for tracking = no; Purpose = App Functionality only.

Required-reason API in the app target: UserDefaults (`CA92.1`), already declared. Plugins ship their own manifests.

## Google Play Data safety
Same table. Country and city: **Location > Approximate location**; collected = yes, shared = no, collection optional (the user chooses to fill the fields), purpose = App functionality only. Purchase history: Financial info > Purchase history. All data: not shared with third parties for their own purposes (service providers such as hosting, AI and crash reporting process it for us), encrypted in transit, deletion available in the app (Account delete) and by request.

## Things that can block approval (decide before submitting)
1. **SMS permission (Play).** `RECEIVE_SMS` is a restricted permission. Play only allows it for apps that complete the Permissions Declaration Form with an approved use case; reading bank messages to build expenses has to be argued there (core feature, on-device filtering before anything is sent, opt-in, raw text deleted). Without approval the Android build is rejected. Prepare the declaration text and a screen recording of the opt-in flow.
2. **Privacy policy URL and in-app link.** Both stores require a live policy that matches the table above, including the retention windows. Confirm the published text says what the retention job does (30 days parsed, 7 days rejected, 60-day hard cap).
3. **Account deletion.** Apple and Play both require in-app deletion. The app has it (`/api/account/delete`); mention the path in the review notes.
4. **Sign in with Apple (guideline 4.8).** The app offers Google sign-in, so an equivalent privacy-preserving login is required, and it is present: Google and Apple buttons are shown on iOS (`src/components/features/auth-modal/AuthOAuthButtons.tsx:23`, `src/lib/native/socialSignIn.ts`), with email sign-in alongside. Apple is hidden on native Android only (no native SDK there), where the guideline does not apply. Apple sign-in may return the user's name and a relay email: same data types as above.
5. **Review notes.** Provide a demo account, explain that bank messages reach the iOS app through a user-created Shortcuts automation, and that no message is read without the user enabling it.
