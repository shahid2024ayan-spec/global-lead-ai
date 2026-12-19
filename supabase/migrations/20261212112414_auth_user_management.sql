-- Module 02: user roles and automatic account profile provisioning.
-- Apply after the core schema migration. Role data is never sourced from user metadata.

create table if not exists public.user_roles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  role text not null default 'user' check (role in ('user', 'admin')),
  created_at timestamptz not null default now()
);

alter table public.user_roles enable row level security;

drop policy if exists user_roles_select_own on public.user_roles;
create policy user_roles_select_own
  on public.user_roles
  for select
  to authenticated
  using ((select auth.uid()) = user_id);

revoke all on table public.user_roles from anon, authenticated;
grant select on table public.user_roles to authenticated;

-- Provision default roles and profiles inside a non-exposed schema.
-- SECURITY DEFINER is limited to this trigger function; clients cannot execute it.
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

create or replace function private.handle_new_auth_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.user_roles (user_id, role)
  values (new.id, 'user')
  on conflict (user_id) do nothing;

  insert into public.profiles (id, display_name)
  values (
    new.id,
    nullif(trim(new.raw_user_meta_data ->> 'display_name'), '')
  )
  on conflict (id) do nothing;

  return new;
end;
$$;

revoke all on function private.handle_new_auth_user() from public, anon, authenticated;

drop trigger if exists on_auth_user_created_global_lead_ai on auth.users;
create trigger on_auth_user_created_global_lead_ai
  after insert on auth.users
  for each row execute function private.handle_new_auth_user();

-- Backfill accounts created before this migration was installed.
insert into public.user_roles (user_id, role)
select id, 'user' from auth.users
on conflict (user_id) do nothing;

insert into public.profiles (id, display_name)
select id, nullif(trim(raw_user_meta_data ->> 'display_name'), '')
from auth.users
on conflict (id) do nothing;

-- Do not grant INSERT/UPDATE/DELETE on user_roles to clients. A user must never
-- be able to promote their own account through REST or user-editable metadata.
