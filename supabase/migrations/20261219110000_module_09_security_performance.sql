-- Module 09: safe RLS policy performance tuning, least-privilege grants and notification FK index.
-- Ownership semantics remain unchanged; auth.uid() is evaluated once per statement.
drop policy if exists "Users manage own skill profiles" on public.skill_profiles;
create policy "Users manage own skill profiles" on public.skill_profiles
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users manage own notification preferences" on public.user_notification_preferences;
create policy "Users manage own notification preferences" on public.user_notification_preferences
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users read own notifications" on public.user_notifications;
create policy "Users read own notifications" on public.user_notifications
  for select to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "Users update own notifications" on public.user_notifications;
create policy "Users update own notifications" on public.user_notifications
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users delete own notifications" on public.user_notifications;
create policy "Users delete own notifications" on public.user_notifications
  for delete to authenticated
  using ((select auth.uid()) = user_id);

-- Remove unnecessary direct table privileges from the public/anonymous API role.
-- Authenticated access remains governed by each table's RLS policies.
revoke all on table
  public.business_leads,
  public.social_opportunities,
  public.saved_leads,
  public.crm_activities,
  public.lead_evidence
from anon;

create index if not exists user_notifications_saved_lead_id_idx
  on public.user_notifications(saved_lead_id)
  where saved_lead_id is not null;
