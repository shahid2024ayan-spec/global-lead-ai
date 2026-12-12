-- Module 02: user role foundation.
-- Existing profiles are created by the Module 01 core schema; this migration does not
-- recreate or overwrite them. Roles are read-only to clients and assigned by trusted
-- server-side administration in a later module.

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

-- Do not grant INSERT/UPDATE/DELETE to clients. A user must never be able
-- to promote their own account to admin through user-editable metadata or REST.
