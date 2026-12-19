-- Module 06: lead enrichment metadata. Safe additive migration.
alter table public.business_leads
  add column if not exists enrichment_data jsonb not null default '{}'::jsonb,
  add column if not exists data_confidence smallint not null default 0
    check (data_confidence between 0 and 100),
  add column if not exists enriched_at timestamptz,
  add column if not exists contact_verification jsonb not null default '{}'::jsonb;

create index if not exists business_leads_user_enriched_idx
  on public.business_leads(user_id, enriched_at desc);

comment on column public.business_leads.data_confidence is
  'Evidence completeness score, not proof of buyer intent or contact deliverability.';
comment on column public.business_leads.contact_verification is
  'Publicly observed contact fields and syntax checks; does not imply mailbox or phone ownership.';
