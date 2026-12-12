# GlobalLead AI — Architecture Baseline

## Product boundary
GlobalLead AI is a multi-client opportunity discovery and lead-management platform. The system must distinguish sourced facts from AI-generated interpretation. Every lead should retain source attribution, source URL, observed time, and verification status. No automated outreach is sent without the user's explicit approval.

## Current repository baseline
- Web client: React 18, TypeScript, Vite 8 at the repository root.
- Existing discovery backend: Python 3.12-compatible FastAPI application under `backend/app`.
- Data and identity: existing Supabase PostgreSQL/Auth project and SQL migrations under `supabase/`.
- New native client: Expo / React Native under `apps/mobile`.
- New TypeScript API: NestJS 12 under `apps/api`.
- CI: separate web/Python, NestJS API, and Android debug APK workflows.
- Deployment configuration: existing `vercel.json`; preserve it until the replacement deployment is verified.

## Target request flow
1. Web or mobile client authenticates with Supabase Auth.
2. Client sends a scoped request to the server API with the user's access token.
3. Server validates identity, role, plan entitlement, quotas, and input.
4. Discovery orchestrator dispatches provider adapters (business search, web search, and permitted public social sources).
5. Normalization and deduplication preserve the original evidence and provider metadata.
6. AI analysis produces a separate score, rationale, and confidence; it does not overwrite source facts.
7. Persist user-owned records in PostgreSQL with Row Level Security and server-side authorization.
8. Scheduled jobs later reuse the same orchestrator; notifications are sent only for new matching results.
9. CRM and export actions operate on user-owned saved leads.

## Security boundaries
- Browser/mobile may contain only public Supabase project URL and publishable key.
- Supabase service-role/secret keys, AI provider keys, search keys, payment secrets, and webhook secrets stay server-side.
- Every user-owned database row must be scoped to the authenticated user and protected by RLS.
- Admin operations require a separately verified server-side role and audit event.
- Respect source terms, API policies, robots/access restrictions, rate limits, and privacy expectations.

## Migration rules
- Keep the existing root web app, Python API, Supabase project, migrations, and Vercel configuration intact while the new clients/API are introduced.
- Do not run the existing initial schema migration again against a provisioned database.
- Move traffic only after parity, security, and production checks pass.
- API credentials are intentionally not committed; provider live tests remain pending until credentials are configured.

## 12-module delivery plan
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
