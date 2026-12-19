# Module 09 — Integrations, Security & End-to-End Testing

## Scope
This module hardens the existing platform without replacing the web app, Python API, NestJS API, Expo Android client, or Supabase project.

## Implemented in this branch
- Rewrites the five Supabase Advisor-identified RLS policies on `skill_profiles`, `user_notification_preferences`, and `user_notifications` to wrap `auth.uid()` in a scalar subquery. Ownership conditions and allowed operations remain unchanged.
- Adds a partial index for `user_notifications.saved_lead_id`, covering its foreign key while excluding null rows.
- Adds a read-only SQL smoke-check script for RLS enablement and accidental direct grants to `anon` on protected user data tables.

## Integration inventory
| Provider | Current role | Credential posture / fallback |
|---|---|---|
| Google Maps / Places | Business discovery | Optional server-side `GOOGLE_MAPS_API_KEY`; OpenStreetMap fallback |
| Tavily | Public web discovery | Server-side `TAVILY_API_KEY` |
| Gemini | Skill intelligence, scoring and drafting | Server-side `GEMINI_API_KEY`; deterministic rules fallback |
| Supabase Auth | Identity and session | Publishable key in client; RLS is authorization boundary |
| Supabase Edge Functions | Discovery, enrichment, scoring, follow-ups | JWT verification enabled; worker uses server-side service-role bearer check |

Provider status is configuration presence, not proof that an external API call succeeds. A live provider test must be run with valid credentials and a controlled account.

## Security findings from the linked project audit
- Warning: Supabase leaked-password protection is disabled. Enable it in Dashboard → Authentication → Settings → Password Security. This is a dashboard-only setting and is not silently changed by this migration.
- Five RLS policy performance warnings are addressed by the migration in this module.
- An unindexed foreign key on `user_notifications.saved_lead_id` is addressed by the new partial index.
- Unused-index warnings are observations, not automatic deletion instructions. Do not drop indexes without workload evidence.
- The project audit reported no critical findings in the returned checks; absence of a finding is not a substitute for adversarial testing.

## Test plan
1. Apply the Module 09 migration to a non-production environment first, then production after review.
2. Run `supabase/tests/module_09_security_smoke.sql` in the Supabase SQL Editor.
3. Create two controlled users (A and B). Verify A cannot read, update, or delete B's profile, skill profile, discovery results, saved leads, CRM activities, evidence, or notifications.
4. Verify an unauthenticated request cannot read protected rows and cannot invoke authenticated Edge Functions.
5. Verify the follow-up worker rejects a normal user JWT and accepts only the server-side service-role bearer secret. Never put that secret in the app or repository.
6. With valid credentials, test Google Places, OSM fallback, Tavily, Gemini, and each relevant Edge Function. Record HTTP status, latency, and provider error without logging secrets or personal data.
7. Exercise the full signed-in flow: signup → email confirmation → login → skill profile → business/social discovery → score → enrich → save to CRM → update stage/note → schedule follow-up → notification appears → mark read.
8. Run web build, Python syntax checks, NestJS build/tests, Expo type-check, Expo Doctor, Android prebuild and debug APK CI.
9. Repeat critical flows on a physical Android device before release.

## Manual release gates
- Enable leaked-password protection in Supabase Auth dashboard.
- Configure GitHub Actions Variables for the mobile build and Supabase redirect URLs for web/mobile Auth.
- Configure and safely schedule the Module 08 follow-up worker (15-minute schedule); deployment alone does not schedule it.
- Run two-account isolation tests and physical Android tests. CI success alone does not prove these.

## Safety and product limits
- Discovery results are leads/opportunities, not verified buyers.
- Enrichment checks public evidence; it does not prove mailbox delivery, phone ownership, or purchase intent.
- No prospect outreach is sent automatically.
- Push delivery remains disabled until device-token registration and provider delivery are implemented and tested.
