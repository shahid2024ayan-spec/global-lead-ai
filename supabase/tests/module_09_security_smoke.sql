-- Module 09 read-only security smoke checks.
-- Run with the Supabase SQL Editor using a database owner account.
-- This checks table-level controls; user-to-user isolation still requires two real test accounts.
do $$
declare
  tbl text;
  required_tables text[] := array[
    'profiles',
    'user_roles',
    'skill_profiles',
    'business_leads',
    'social_opportunities',
    'saved_leads',
    'crm_activities',
    'lead_evidence',
    'user_notification_preferences',
    'user_notifications'
  ];
begin
  foreach tbl in array required_tables loop
    if to_regclass(format('public.%I', tbl)) is null then
      raise exception 'Module 09 check failed: missing public.% table', tbl;
    end if;
    if not exists (
      select 1 from pg_class c
      join pg_namespace n on n.oid = c.relnamespace
      where n.nspname = 'public' and c.relname = tbl and c.relrowsecurity
    ) then
      raise exception 'Module 09 check failed: RLS is not enabled on public.%', tbl;
    end if;
  end loop;

  if exists (
    select 1 from information_schema.role_table_grants
    where table_schema = 'public'
      and table_name = any(required_tables)
      and grantee = 'anon'
      and privilege_type in ('SELECT','INSERT','UPDATE','DELETE')
  ) then
    raise exception 'Module 09 check failed: anon has direct DML/SELECT grants on a protected table';
  end if;
end;
$$;

-- Review these rows after the assertion succeeds. Every protected table should have
-- at least one authenticated policy; inspect the policy expressions for ownership checks.
select schemaname, tablename, policyname, roles, cmd, qual, with_check
from pg_policies
where schemaname = 'public'
  and tablename in (
    'profiles','user_roles','skill_profiles','business_leads',
    'social_opportunities','saved_leads','crm_activities','lead_evidence',
    'user_notification_preferences','user_notifications'
  )
order by tablename, policyname;
