# Module 08 — Automation, Follow-ups & Notifications

## Included
- Private in-app notification inbox backed by Supabase.
- User-owned notification preferences; in-app reminders default on.
- Idempotent follow-up reminder generation: one notification per CRM lead and follow-up timestamp.
- Due and overdue classification; the worker never sends outreach to prospects.
- Authenticated mobile clients can read, mark read, and delete only their own notifications.
- A Supabase Edge Function scans due CRM follow-ups in batches and accepts only the project's service-role bearer token.

## Scheduling the worker
Deploy `process-followups` with JWT verification enabled. Configure Supabase Cron or an external scheduler to POST to the Edge Function every 15 minutes with `Authorization: Bearer <SUPABASE_SERVICE_ROLE_KEY>`. Store the service-role key only in Supabase Vault / scheduler secrets; never expose it in the mobile app, repository, or client logs. The function also compares the bearer token with the server-side service-role secret before doing any work.

## Operational acceptance checklist
1. Create a test CRM lead owned by a test account and set a follow-up time in the past.
2. Invoke the worker from a trusted scheduler using its secret; confirm exactly one notification is created for that lead and timestamp.
3. Invoke it again; confirm no duplicate notification is created.
4. Move the follow-up timestamp forward, then confirm a new reminder is generated only for the new timestamp when it becomes due.
5. Confirm a normal authenticated user JWT is rejected by the worker.
6. Sign in as a second user and confirm the first user's notification is not visible or mutable.
7. Remove test CRM rows and notification rows after the test.

Do not run the worker with a service-role secret from a mobile client or browser. Do not use real customer data for acceptance tests.

## Limits
This first delivery provides persistent in-app reminders. Native push delivery and device-token registration are a separate follow-up; `push_enabled` remains false until that delivery path is configured and tested. A scheduled worker is not active merely because the function is deployed; the cron schedule must be configured.
