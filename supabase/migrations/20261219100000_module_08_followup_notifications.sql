-- Module 08: private follow-up notification centre and user preferences.
create table if not exists public.user_notification_preferences (
  user_id uuid primary key references auth.users(id) on delete cascade,
  in_app_enabled boolean not null default true,
  push_enabled boolean not null default false,
  quiet_hours_start time,
  quiet_hours_end time,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.user_notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  saved_lead_id uuid references public.saved_leads(id) on delete cascade,
  notification_type text not null check (notification_type in ('follow_up_due','follow_up_overdue','system')),
  title text not null,
  body text not null,
  due_at timestamptz,
  dedupe_key text not null,
  read_at timestamptz,
  created_at timestamptz not null default now(),
  constraint user_notifications_user_dedupe unique(user_id,dedupe_key)
);

create index if not exists user_notifications_inbox_idx
  on public.user_notifications(user_id,created_at desc);
create index if not exists saved_leads_due_scan_idx
  on public.saved_leads(next_follow_up_at)
  where next_follow_up_at is not null;

alter table public.user_notification_preferences enable row level security;
alter table public.user_notifications enable row level security;

drop policy if exists "Users manage own notification preferences" on public.user_notification_preferences;
create policy "Users manage own notification preferences"
  on public.user_notification_preferences for all
  to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "Users read own notifications" on public.user_notifications;
create policy "Users read own notifications"
  on public.user_notifications for select
  to authenticated using (auth.uid() = user_id);

drop policy if exists "Users update own notifications" on public.user_notifications;
create policy "Users update own notifications"
  on public.user_notifications for update
  to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "Users delete own notifications" on public.user_notifications;
create policy "Users delete own notifications"
  on public.user_notifications for delete
  to authenticated using (auth.uid() = user_id);

revoke all on public.user_notification_preferences from anon;
revoke all on public.user_notifications from anon;
grant select, insert, update, delete on public.user_notification_preferences to authenticated;
grant select, update, delete on public.user_notifications to authenticated;
