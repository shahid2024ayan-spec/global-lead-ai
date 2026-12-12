# GlobalLead AI

A mobile-first, evidence-first client and opportunity intelligence platform.

## Module 01 — Foundation & UI/UX
- Responsive React + TypeScript + Vite application shell
- Mobile navigation and dark/light theme
- Dashboard and opportunity search setup

## Module 02 — Backend & Database
- Supabase Auth email/password sign-up, sign-in, session restore, and sign-out
- Private per-user workspaces protected by Row Level Security
- Search project preferences and skill profiles saved to PostgreSQL
- Dashboard counts loaded from the user's actual database rows
- Core schema for businesses, social opportunities, evidence, saved leads, CRM, outreach drafts, search jobs, keywords, and notifications
- All database tables have RLS enabled; browser clients use only a publishable key

## Module 03 — API & Data Integration Engine
- Authenticated Supabase Edge Function for provider configuration health
- Provider registry for Google Places, SerpApi, Tavily, and Reddit API
- Browser receives connection status only; provider secrets remain in server-side Edge Function secrets
- Settings screen explains provider setup and links to official documentation
- No live provider search is enabled until credentials are configured and provider adapters are implemented/tested

## Stack
- React 18 + TypeScript + Vite 8
- Supabase JS 2.119.0 (pinned)
- PostgreSQL 17 on Supabase
- Vercel deployment target

## Environment
Copy `.env.example` to `.env.local` and set:
- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_PUBLISHABLE_KEY`

Never put a Supabase secret/service-role key in frontend environment variables. The publishable key is designed for browser use; RLS remains the data-access boundary.

## Local development
```bash
npm install
npm run dev
npm run build
```

## Database
The applied schema is documented in `supabase/migrations/202611060001_global_lead_ai_core_schema.sql`.
It is intended for a fresh project. Do not run it a second time against the already provisioned project without first converting it into an idempotent migration.

## Project structure
```
src/
  app/App.tsx
  features/
    auth/
    search/
    workspace/\n    integrations/
  lib/supabase.ts
  main.tsx
  styles/globals.css
supabase/
  migrations/\n  functions/integration-status/
```

## Roadmap
1. Foundation & UI/UX
2. Backend & Database
3. API & Data Integration Engine
4. AI Skill Intelligence Engine
5. Global Business Discovery
6. Social Media Opportunity Discovery
7. Lead Enrichment & Verification
8. AI Analysis & Lead Scoring
9. Lead Management & Client Acquisition
10. Testing, Optimization & Deployment

No fabricated leads, fake metrics, or unauthorized scraping. Every future opportunity must be traceable to its source and evidence.


## New native platform foundation

A separate migration branch, `feat/native-platform-foundation`, introduces:
- `apps/mobile`: Expo SDK 59 / React Native 0.89 Android/iOS client foundation.
- `apps/api`: NestJS 12 TypeScript API foundation with a health endpoint.
- `.github/workflows/mobile-android.yml`: GitHub Actions debug APK build and artifact upload.
- `docs/platform-migration.md`: migration, automation, billing, security, and admin architecture.

The existing web application and Python backend are preserved during migration. The new app/API are scaffolds, not yet a complete replacement. Provider integrations, native authentication, scheduled discovery, push notifications, CRM, payment processing, admin APIs/UI, and end-to-end tests remain to be implemented. API credentials are intentionally not committed.
