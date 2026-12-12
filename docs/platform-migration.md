# GlobalLead AI platform migration

## Direction
- Preserve the current React + Vite web dashboard while it remains useful.
- Build a separate native Android/iOS client in `apps/mobile` with Expo SDK 59 / React Native 0.89.
- Introduce a TypeScript API in `apps/api` using NestJS 12.
- Reuse the existing Supabase project and database only after reviewing its schema and RLS policies.

## Security
- Mobile apps may contain only the Supabase publishable key.
- Never put Supabase secret/service-role, Gemini, Tavily, Places, payment gateway, or webhook secrets in client code.
- All provider calls and payment verification must run server-side.
- Enforce ownership, subscription entitlements, rate limits, and admin roles on the server.

## Automation design
- Store each user's skill, geography, sources, schedule, and notification preferences.
- A scheduled dispatcher creates bounded discovery jobs.
- Queue workers execute provider adapters with quotas, retries, and idempotency.
- Normalize and deduplicate opportunities before saving.
- Notify only when a genuinely new, evidence-backed opportunity matches a user's preferences.
- Record source URLs, observed timestamps, confidence, and provider attribution.
- Respect provider terms, robots/access restrictions, rate limits, and platform API policies.

## Billing and administration
- Model plans, entitlements, subscriptions, invoices, payment attempts, webhook events, and audit logs.
- Verify gateway webhooks server-side; never activate paid access from a client callback alone.
- Admin APIs require a separately provisioned admin role and audit every sensitive action.
- Gateway credentials and prices are configured later through server-side secrets and admin-controlled plan records.

## Current scaffold status
This commit establishes the mobile and API foundations only. Discovery providers, authentication flows, billing, admin operations, scheduled workers, push delivery, and production deployment still require implementation and end-to-end testing.
