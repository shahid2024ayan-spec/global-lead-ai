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

The 12 delivery modules are:
1. Foundation and architecture
2. Authentication and user management
3. Complete app UI/UX
4. Backend and database
5. API and provider integrations
6. Global business and social discovery
7. AI skill intelligence and lead scoring
8. Daily automation and notifications
9. CRM and client management
10. Payments, subscriptions, and admin panel
11. Security and complete testing
12. Production deployment and final release

## Current implementation status
The native mobile and NestJS API are foundations, not a finished SaaS. Module 02 adds email/password authentication, email confirmation and password recovery flows, profile management, persisted mobile sessions, a protected /api/me endpoint, and a server-managed role table migration. The linked Supabase project is ACTIVE_HEALTHY. Module 02 migrations `20261212112414_auth_user_management`, `20261212112703_auth_profile_privilege_hardening`, and `20261212112711_auth_profile_least_privilege` are applied and verified: the private Auth trigger, `user_roles` table, RLS policies, least-privilege profile grants, and existing-user backfill are present. Database inspection confirms the auth trigger exists, profile and role RLS are enabled, and authenticated users cannot insert or update their own role. Signup/email confirmation, password recovery, and API bearer-token flows still require dashboard redirect/provider configuration and a controlled end-to-end test account. Scheduled automation, push notifications, full CRM integration, payments, admin operations, and production end-to-end tests remain future modules. External API credentials are intentionally not committed; live provider tests will require keys to be configured server-side.
