-- Apply through an approved Supabase migration before deploying the bridge.
begin;
create table public.jarvis_reminder_snapshot (
  user_id uuid primary key references auth.users(id) on delete cascade,
  list_name text not null check (char_length(list_name) between 1 and 120),
  tasks jsonb not null check (jsonb_typeof(tasks) = 'array' and jsonb_array_length(tasks) <= 500),
  updated_at timestamptz not null default now()
);
alter table public.jarvis_reminder_snapshot enable row level security;
revoke all on public.jarvis_reminder_snapshot from public, anon, authenticated;
grant select, insert, update, delete on public.jarvis_reminder_snapshot to service_role;
commit;
