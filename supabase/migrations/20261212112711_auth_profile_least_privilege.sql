-- Profiles are private to authenticated users; no client-side deletion is required.
revoke all on table public.profiles from anon, authenticated;
grant select, insert, update on table public.profiles to authenticated;
