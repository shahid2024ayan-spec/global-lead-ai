# Module 02 — Authentication and User Management

## Delivered
- Web: Supabase email/password sign-up and sign-in, email-confirmation messaging, persisted session restore, sign-out, password reset request and password update after recovery callback.
- Web: editable profile display name and timezone, plus account/session settings.
- Android: Supabase Auth client with AsyncStorage-backed persistent sessions and foreground/background token refresh.
- Android: email/password sign-up, sign-in, confirmation messaging, password reset deep link (globalleadai://auth/reset-password), profile editing, and sign-out.
- API: GET /api/me validates a Supabase access token using auth.getUser(token) and returns a minimal current-user payload.
- Database: follow-up migration creates public.user_roles, enables RLS, permits users to read only their own role, and blocks client-side role writes.
- Database: a private-schema Auth trigger creates a default `user` role and profile for every new Auth account; a safe `ON CONFLICT DO NOTHING` backfill covers existing users without overwriting profiles.

## Required Supabase dashboard configuration
The existing Supabase project must be active before these steps can be verified.
1. Enable Email provider under Authentication > Sign In / Providers.
2. Keep email confirmation enabled for production.
3. Set the Site URL to the deployed web origin.
4. Add the deployed web origin and globalleadai://auth/reset-password to Authentication > URL Configuration > Redirect URLs.
5. Confirm the existing public.profiles table has id, display_name, and timezone columns and its own-row SELECT/INSERT/UPDATE policies.
6. In Settings > API > Data API, verify the required public tables (especially public.profiles) are exposed to the Data API; newer Supabase projects may not expose newly created public tables automatically.
7. These migrations are already applied to the linked `global-lead-ai` project: `20261212112414_auth_user_management`, `20261212112703_auth_profile_privilege_hardening`, and `20261212112711_auth_profile_least_privilege`. Their checked-in migration files match the live migration history; do not apply them a second time.
8. `public.user_roles` has RLS enabled and an own-row SELECT policy. Authenticated users can SELECT their own role only; clients cannot INSERT/UPDATE/DELETE role records.
9. `public.profiles` has RLS own-row SELECT/INSERT/UPDATE policies. Anonymous table privileges are revoked; authenticated users have SELECT/INSERT/UPDATE only, with DELETE revoked.

## Environment variables
Web: VITE_SUPABASE_URL, VITE_SUPABASE_PUBLISHABLE_KEY
Android: EXPO_PUBLIC_SUPABASE_URL, EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY, EXPO_PUBLIC_API_BASE_URL
NestJS API: SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY

Only publishable keys may be shipped in browser/mobile apps. Do not put service-role/secret keys in public client environment variables.

## API request example
GET /api/me
Authorization: Bearer <Supabase access token>

Missing or invalid bearer tokens return 401. Missing server auth configuration returns 503.

## Verification boundaries
CI verifies compilation and Android packaging only. Real sign-up, confirmation email, password recovery, session refresh, profile writes, RLS isolation, and /api/me against the hosted project require the Supabase project to be active and correctly configured. The linked project is now `ACTIVE_HEALTHY`. Database migration verification passed: `user_roles` exists, RLS and the own-row policy are enabled, the Auth trigger exists, and two existing users were safely backfilled into `user_roles` and `profiles`. A transactional trigger test confirmed that a newly inserted Auth user receives a default role and profile; the test transaction was rolled back and left no test account behind. Privilege checks confirm anonymous users have no `profiles` access and authenticated users cannot delete profiles or alter roles. Supabase Security Advisor currently warns that leaked-password protection is disabled; enable it under Authentication > Settings > Password Security before production. Real signup, confirmation email, password recovery, and API token tests still require provider settings and a controlled test account.
