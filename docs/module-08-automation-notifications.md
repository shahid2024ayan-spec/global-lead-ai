# Module 08 — Automation, Follow-ups & Notifications

## Included
- Private in-app notification inbox backed by Supabase.
- User-owned notification preferences; in-app reminders default on.
- Idempotent follow-up reminder generation: one notification per CRM lead and follow-up timestamp.
- Due and overdue classification; the worker never sends outreach to prospects.
- Authenticated mobile clients can read, mark read, and delete only their own notifications.
- A cron-secret protected Edge Function scans due CRM follow-ups in batches.

## Scheduling the worker
Deploy `process-followups` with JWT verification disabled because it authenticates with a dedicated `FOLLOWUP_CRON_SECRET` header instead. Set the Edge Function secrets `FOLLOWUP_CRON_SECRET`, `SUPABASE_URL`, and `SUPABASE_SERVICE_ROLE_KEY`. Configure Supabase Cron (or an external scheduler) to POST to the function every 15 minutes with the `x-cron-secret` header. Never expose the secret in the mobile app or repository.

## Limits
This first delivery provides persistent in-app reminders. Native push delivery and device-token registration are intentionally separate follow-up work; `push_enabled` remains false until that delivery path is configured and tested. A scheduled worker is not active merely because the function is deployed; the cron schedule must be configured.
