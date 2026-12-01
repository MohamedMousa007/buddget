# Sign-in on a new device with email 2-step (2026-12-01)

## Symptom
Play closed test (Android vc14): email+password and Google both return to the welcome screen, then the login page, with no error.

## Root cause (verified: auth/edge logs 01:27 UTC, DB, shipped code fc813b0b)
The account has `two_factor_email_enabled` and 0 trusted devices.

1. `signInWithPassword` succeeds → AuthProvider SIGNED_IN sets `user` and closes the auth modal; mode becomes
   `authenticated`, so `LandingGate`/`AuthModal` (which own `useAuthModal` step state) unmount.
2. The first sync is refused (`second_factor_required`, migration 0208) → `SecondFactorGate` mounts and emails code 1.
3. `useAuthModal.signIn` keeps running after its screen unmounted: `/api/auth/device/check` says `required`, so it signs
   out (unmounting the gate too) and requests code 2 (429, 60 s limit). Its `setStep('verify')` targets an unmounted
   hook, so even a successful send could never show the code screen.

Two owners of one step, and a flow that switches UI after the auth state change that removed its UI.

Google: Credential Manager reports a rejected app signature ("[16] Account reauth failed") as
`GetCredentialCancellationException`; capgo turns every one into "cancelled by user", and the app hides cancels.
The Play app-signing SHA-1 was not registered (added in Google Cloud on 2026-12-01).

## Fix
- `SecondFactorGate` is the only owner of the second step. A password session is kept (the server refuses its data on
  PostgREST and /api until the step passes); `signIn` no longer signs out or sends a code.
  - `required` → `useSecondFactorGate.demand()` (opens even after an earlier "Not now").
  - check failed → keep the session; the server refusal raises the gate if 2-step applies.
- The gate checks `/api/auth/device/check` before emailing: a trusted device (raced sync) closes the gate with no email.
- Passing the gate also trusts the device (`/api/auth/device/trust`), like the old modal step.
- capgo patch keeps the native reason in the cancel message; `isCancellation` treats "[16]"/"reauth" as an error, so
  the user sees an error instead of nothing.

## Tests
- Unit: gate store `demand`, gate pre-check (trusted → no email; required → one email), `useAuthModal.signIn` required
  path makes no signOut/signInWithOtp call, `isCancellation` [16] case, patch script anchor.
- Journey (`e2e/journeys/specs/`): 2-step user, fresh browser, password sign-in → code screen visible and stays → code →
  app loads; the same browser signs in again with no code.
