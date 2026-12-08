alter table public.jarvis_settings
  add column if not exists appearance jsonb
  check (appearance is null or jsonb_typeof(appearance) = 'object');

notify pgrst, 'reload schema';
