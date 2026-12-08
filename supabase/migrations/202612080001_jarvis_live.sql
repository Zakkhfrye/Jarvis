-- Insert the authorized Supabase Auth user UUID after applying this migration.
create table public.jarvis_owner (
  singleton boolean primary key default true check (singleton),
  user_id uuid unique not null references auth.users(id) on delete cascade
);
alter table public.jarvis_owner enable row level security;
revoke all on public.jarvis_owner from public, anon, authenticated;

create function public.jarvis_is_owner() returns boolean
language sql stable security definer set search_path = ''
as $$ select exists (select 1 from public.jarvis_owner where user_id = auth.uid()) $$;
revoke all on function public.jarvis_is_owner() from public, anon;
grant execute on function public.jarvis_is_owner() to authenticated;

create table public.jarvis_threads (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 100),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, user_id)
);

create table public.jarvis_messages (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid(),
  thread_id uuid not null,
  role text not null check (role in ('user', 'assistant')),
  text text not null check (char_length(text) between 1 and 24000),
  source text not null check (source in ('text', 'voice')),
  citations jsonb not null default '[]' check (jsonb_typeof(citations) = 'array'),
  created_at timestamptz not null default now(),
  foreign key (thread_id, user_id) references public.jarvis_threads(id, user_id) on delete cascade
);
create index jarvis_messages_thread on public.jarvis_messages(thread_id, created_at desc, id);

create function public.jarvis_touch_thread() returns trigger
language plpgsql security invoker set search_path = ''
as $$ begin
  update public.jarvis_threads set updated_at = now() where id = new.thread_id and user_id = new.user_id;
  return new;
end $$;
create trigger jarvis_message_inserted after insert on public.jarvis_messages
for each row execute function public.jarvis_touch_thread();

create table public.jarvis_memories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 100),
  category text not null check (char_length(category) between 1 and 40),
  detail text not null check (char_length(detail) between 1 and 2000),
  updated_at timestamptz not null default now()
);

create table public.jarvis_settings (
  user_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  preferences jsonb not null default '{}' check (jsonb_typeof(preferences) = 'object'),
  daily_text integer not null default 40 check (daily_text between 0 and 200),
  daily_voice integer not null default 12 check (daily_voice between 0 and 30),
  daily_budget_micros integer not null default 500000 check (daily_budget_micros between 0 and 5000000),
  voice_enabled boolean not null default true
);

create table public.jarvis_usage (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  kind text not null check (kind in ('text', 'voice')),
  created_at timestamptz not null default now(),
  model text not null,
  estimated_micros integer not null check (estimated_micros >= 0),
  input_tokens integer check (input_tokens >= 0),
  output_tokens integer check (output_tokens >= 0),
  search_calls integer check (search_calls >= 0),
  status text not null default 'reserved' check (status in ('reserved', 'estimated', 'failed'))
);
create index jarvis_usage_owner_time on public.jarvis_usage(user_id, created_at desc);

do $$
declare table_name text;
begin
  foreach table_name in array array['jarvis_threads','jarvis_messages','jarvis_memories','jarvis_settings','jarvis_usage']
  loop
    execute format('alter table public.%I enable row level security', table_name);
    execute format('revoke all on public.%I from public, anon, authenticated', table_name);
    execute format('grant select on public.%I to authenticated', table_name);
    execute format('create policy owner_read on public.%I for select to authenticated using ((select public.jarvis_is_owner()) and user_id = (select auth.uid()))', table_name);
  end loop;
  foreach table_name in array array['jarvis_threads','jarvis_memories','jarvis_settings']
  loop
    execute format('grant insert, update, delete on public.%I to authenticated', table_name);
    execute format('create policy owner_write on public.%I for all to authenticated using ((select public.jarvis_is_owner()) and user_id = (select auth.uid())) with check ((select public.jarvis_is_owner()) and user_id = (select auth.uid()))', table_name);
  end loop;
end $$;
grant insert on public.jarvis_messages to authenticated;
create policy owner_add_message on public.jarvis_messages for insert to authenticated
with check ((select public.jarvis_is_owner()) and user_id = (select auth.uid()));

create function public.jarvis_reserve_usage(owner_id uuid, request_kind text, model_name text, reserve_micros integer)
returns uuid language plpgsql security definer set search_path = ''
as $$
declare
  prefs public.jarvis_settings%rowtype;
  budget_used bigint;
  requests_today bigint;
  requests_recent bigint;
  reservation uuid;
  utc_day timestamptz := date_trunc('day', now() at time zone 'UTC') at time zone 'UTC';
begin
  if request_kind not in ('text', 'voice') or reserve_micros < 1 or not exists
    (select 1 from public.jarvis_owner where user_id = owner_id) then
    return null;
  end if;
  perform pg_advisory_xact_lock(hashtextextended(owner_id::text, 0));
  insert into public.jarvis_settings(user_id) values (owner_id) on conflict (user_id) do nothing;
  select * into prefs from public.jarvis_settings where user_id = owner_id for update;
  select coalesce(sum(estimated_micros), 0),
    count(*) filter (where kind = request_kind)
    into budget_used, requests_today
    from public.jarvis_usage where user_id = owner_id and created_at >= utc_day;
  -- Rate limiting spans the UTC day boundary.
  select count(*) into requests_recent from public.jarvis_usage
    where user_id = owner_id and kind = request_kind and created_at >= now() - interval '1 minute';
  if budget_used + reserve_micros > prefs.daily_budget_micros
    or (request_kind = 'text' and (requests_today >= prefs.daily_text or requests_recent >= 10))
    or (request_kind = 'voice' and (not prefs.voice_enabled or requests_today >= prefs.daily_voice or requests_recent >= 2)) then
    return null;
  end if;
  insert into public.jarvis_usage(user_id, kind, model, estimated_micros)
    values (owner_id, request_kind, model_name, reserve_micros) returning id into reservation;
  return reservation;
end $$;
revoke all on function public.jarvis_reserve_usage(uuid,text,text,integer) from public, anon, authenticated;
grant execute on function public.jarvis_reserve_usage(uuid,text,text,integer) to service_role;
grant select, update on public.jarvis_usage to service_role;
