# Module 07 — CRM & Saved Leads

## Existing foundation
The project already included `saved_leads` and `crm_activities` with account-scoped RLS, stage, priority, notes, deal value, follow-up and activity history. Module 07 extends this existing design instead of creating parallel CRM tables.

## Additions
- Adds user-managed tags, a reserved custom-fields JSONB object and last-contacted timestamp.
- Adds partial unique indexes so a business or social opportunity can only be saved once per user. Existing data was checked and no duplicate groups were present before index creation.
- Adds a native Android CRM workspace with an inbox for discovered but unsaved candidates, pipeline stages, priority, search/filter, private notes, tags, follow-up date, activity timeline, source opening and remove-from-CRM action.
- Removing a CRM entry leaves the underlying discovery record intact.
- All CRUD operations are authenticated and filtered by the signed-in user; RLS remains the final isolation boundary.

## Pipeline
`new → qualified → contacted → replied → interested → negotiation → won/lost`

No outreach is sent automatically. Follow-up dates are stored in CRM; reminders/push delivery are a later automation module.
