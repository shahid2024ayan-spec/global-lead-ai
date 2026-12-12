-- Remove all direct table privileges from anonymous users.
revoke all on table public.profiles from anon;
