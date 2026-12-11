-- The /i/<code> page now reads the inviter's first name through GET /api/site/waitlist/pass (rate-limited, service role),
-- so the lookup is no longer callable with only the public key (docs/security/definer-review-1210.md).
-- Apply only after the route change is deployed. Re-runnable; re-apply after any re-run of 0315.
revoke all on function public.referral_inviter_first_name(text) from public, anon, authenticated;
grant execute on function public.referral_inviter_first_name(text) to service_role;
