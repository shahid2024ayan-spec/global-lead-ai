# GlobalLead AI

A mobile-first, evidence-first global client and opportunity intelligence platform.

## Product direction
Users define a service/skill and target geography. GlobalLead AI discovers public business opportunities and permitted public posts, preserves source evidence, enriches and scores leads, and provides a CRM workflow. No outreach is sent automatically without explicit user approval.

## Repository architecture
| Area | Technology | Location |
|---|---|---|
| Existing web app | React 18, TypeScript, Vite 8 | `src/` |
| Existing discovery API | Python, FastAPI | `backend/app/` |
| Native mobile client | Expo SDK 59, React Native 0.89, TypeScript | `apps/mobile/` |
| New TypeScript API | NestJS 12, TypeScript 6 | `apps/api/` |
| Identity and database | Supabase Auth, PostgreSQL, RLS | `supabase/` |
| Deployment baseline | Existing Vercel configuration | `vercel.json` |

The new mobile client and NestJS API are being introduced alongside the existing web/Python system. Existing services and the provisioned Supabase project must remain intact until migration and parity checks are complete.

## Local development

### Existing web app
```bash
npm install
npm run dev
npm run build
```

### Python API
```bash
python -m pip install -r backend/requirements.txt
uvicorn app.main:app --app-dir backend --reload
```

### NestJS API
```bash
cd apps/api
npm install
npm run start:dev
npm run build
```

### Expo mobile app
Copy `apps/mobile/.env.example` to `apps/mobile/.env`, fill the Supabase project URL and publishable key, then:
```bash
cd apps/mobile
npm install
npx expo start
```

## Environment and secrets
- Root web app: `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`, and the configured Python API URL.
- Mobile app: `EXPO_PUBLIC_API_BASE_URL`, `EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY`.
- NestJS API: see `apps/api/.env.example`.
- Python API: configure its settings using the backend's environment configuration.

For Android APK builds, add these two **Actions Variables** in GitHub repository Settings → Secrets and variables → Actions → Variables:
- `EXPO_PUBLIC_SUPABASE_URL`
- `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY`

The Android workflow reads these variables during the Expo build. The publishable key is intended for client use; never put Supabase secret/service-role keys, Gemini, Tavily, Google Places, payment gateway, or webhook secrets in browser/mobile code or Git. RLS is the database security boundary.

## Supabase Auth dashboard setup
In Supabase Dashboard → Authentication → URL Configuration, add these Additional Redirect URLs:
- `globalleadai://auth/callback` (mobile email confirmation)
- `globalleadai://auth/reset-password` (mobile password recovery)
- Your deployed web app origin for web confirmation and password recovery.

Run a controlled signup, confirmation, sign-in, password-reset, profile-update, and sign-out test before public release. Enable leaked-password protection in Authentication → Settings → Password Security.

## CI workflows
- `.github/workflows/web-python-ci.yml`: root web build and Python syntax compilation.
- `.github/workflows/api-ci.yml`: NestJS dependency install and compile.
- `.github/workflows/mobile-android.yml`: Expo prebuild and Android debug APK artifact.

## Database caution
The existing migration `supabase/migrations/202611060001_global_lead_ai_core_schema.sql` is documented as an initial schema for a fresh project. Do not run it again against an already provisioned project without first creating a safe, idempotent follow-up migration and checking the live schema.

## Architecture and delivery plan
See [docs/architecture.md](docs/architecture.md) and [docs/platform-migration.md](docs/platform-migration.md).

The 10 delivery modules are:
1. Foundation and architecture
2. Authentication and user management
3. Business discovery engine
4. Social discovery engine
5. AI skill intelligence and lead scoring
6. Lead enrichment and verification
7. CRM and saved leads
8. Automation, follow-ups and notifications
9. Integrations, security and end-to-end testing
10. Android APK production build and launch

## Current implementation status
Module 02 adds email/password authentication, email confirmation and password recovery flows, profile management, persisted mobile sessions, a protected /api/me endpoint, and a server-managed role table migration. The linked Supabase project is ACTIVE_HEALTHY. Module 02 migrations `20261212112414_auth_user_management`, `20261212112703_auth_profile_privilege_hardening`, and `20261212112711_auth_profile_least_privilege` are applied and verified: the private Auth trigger, `user_roles` table, RLS policies, least-privilege profile grants, and existing-user backfill are present. Signup/email confirmation, password recovery, and API bearer-token flows still require dashboard redirect/provider configuration and a controlled end-to-end test account. Module 03 adds a native Expo business-discovery screen, an authenticated Supabase Edge Function call, user-owned search projects/jobs, source-URL deduplication, and persisted business candidates under RLS. The deployed `maps-business-discovery` function is active at version 6 and uses five service-aware query patterns. Google Places is optional and requires a server-side key; without it the free OpenStreetMap fallback requires a city and may return incomplete coverage/contact fields. Results are candidates, not verified buyers. Module 03's live signed-in search and Android device checks are still required. Module 04 adds a native Expo Social Discovery screen and an authenticated `social-discovery` Supabase Edge Function. It searches publicly indexed pages through Google News RSS queries across LinkedIn, Facebook, Instagram, X, Reddit and Threads, and includes a separately labelled Remotive remote-jobs feed. Results are deduplicated per user, stored in `social_opportunities` under existing RLS, and linked to user-owned search projects/jobs. Public indexing is not direct social-network API access; coverage varies and results are unverified. Private posts are not accessed and outreach is never sent. AI qualification, lead enrichment, CRM improvements, automation, payments, admin operations, and production end-to-end tests remain future modules. External API credentials are intentionally not committed; provider credentials must be configured server-side.


### Module 05 — AI skill intelligence and lead scoring
- Native Android AI Lab tab generates a reusable skill profile (related services, synonyms, buyer-intent phrases, business problems, exclusions and long-tail searches).
- Authenticated Supabase Edge Function `skill-intelligence` uses Gemini 2.5 Flash when `GEMINI_API_KEY` is configured; otherwise it returns a clearly labelled deterministic starter profile. Profiles are saved per user in `skill_profiles` under RLS.
- Authenticated `score-leads` applies a transparent 0–100 scoring rubric to up to 100 recent business leads and 100 recent social opportunities belonging to the signed-in user, then saves `lead_score` and `score_reason`.
- Social scores consider skill match, visible buying-intent phrases, budget signals, freshness, target market and public source URL. Business scores consider service fit, website opportunity, public contacts, profile completeness, website signals and source URL.
- Remote job listings are explicitly classified as employment, capped at 15, and excluded from buyer-potential totals. Scores are prioritization estimates, not verified buyer intent or guaranteed conversions.
- No service-role key is exposed to the mobile client; Edge Functions verify the user JWT and use existing RLS.


### Module 06 — Lead enrichment & verification
- Adds a native Android Lead Enrichment tab for the user's saved business candidates.
- Authenticated `lead-enrichment` Edge Function checks public website HTTP status and bounded homepage HTML metadata, detects mobile viewport and basic SEO gaps, and collects publicly listed contact/social links.
- Saves structured enrichment, contact verification metadata, a data-confidence score and source evidence under existing per-user RLS.
- No extra API key is required. Email checks are syntax-only; mailbox delivery, phone ownership, buyer intent and visual design are not claimed as verified. Website redirects are detected but not followed.
- See [Module 06 implementation notes](docs/module-06-lead-enrichment.md).


### Module 07 — CRM & saved leads
- Builds on the existing `saved_leads` and `crm_activities` tables; no parallel CRM schema was created.
- Adds tags, custom field storage, last-contacted metadata and unique per-user references for business/social saved leads. Duplicate groups were checked before the migration.
- Native Android CRM includes a discovery inbox, save-to-CRM actions, pipeline stages, priority, search/filter, notes, tags, follow-up scheduling, activity history and safe removal from CRM without deleting the original candidate.
- All reads/writes are scoped to the authenticated user and protected by existing Supabase RLS.
- No automatic outreach or push reminders are sent. See [Module 07 implementation notes](docs/module-07-crm-saved-leads.md).
