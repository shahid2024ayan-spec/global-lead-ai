-- Module 05: saved skill profiles and evidence-based lead scoring.
create table if not exists public.skill_profiles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  skill_name text not null check (char_length(skill_name) between 2 and 120),
  target_market text not null default 'Worldwide',
  niche text,
  language text not null default 'English',
  profile jsonb not null default '{}'::jsonb,
  generation_engine text not null default 'rules-fallback',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, skill_name)
);
create index if not exists skill_profiles_user_updated_idx on public.skill_profiles(user_id, updated_at desc);
alter table public.skill_profiles enable row level security;
revoke all on public.skill_profiles from anon;
grant select, insert, update, delete on public.skill_profiles to authenticated;
drop policy if exists "Users manage own skill profiles" on public.skill_profiles;
create policy "Users manage own skill profiles" on public.skill_profiles
  for all to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop trigger if exists skill_profiles_set_updated_at on public.skill_profiles;
create trigger skill_profiles_set_updated_at before update on public.skill_profiles
  for each row execute function public.set_updated_at();
