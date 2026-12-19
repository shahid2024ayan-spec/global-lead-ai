-- Module 07: CRM metadata, idempotent saves and private pipeline support.
alter table public.saved_leads
  add column if not exists tags text[] not null default '{}'::text[],
  add column if not exists custom_fields jsonb not null default '{}'::jsonb,
  add column if not exists last_contacted_at timestamptz;

-- Existing data was checked for duplicate saved references before creating these indexes.
create unique index if not exists saved_leads_unique_business_per_user
  on public.saved_leads(user_id, business_lead_id)
  where business_lead_id is not null;
create unique index if not exists saved_leads_unique_social_per_user
  on public.saved_leads(user_id, social_opportunity_id)
  where social_opportunity_id is not null;

create index if not exists saved_leads_user_followup_idx
  on public.saved_leads(user_id, next_follow_up_at)
  where next_follow_up_at is not null;

comment on column public.saved_leads.tags is 'User-managed CRM tags; isolated by saved_leads row ownership.';
comment on column public.saved_leads.custom_fields is 'Reserved JSONB for future user-defined CRM fields.';
