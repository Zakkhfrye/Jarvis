-- Only the active Personal/Work preference is synced. Work content remains on the device.
alter table public.jarvis_settings
  add column workspace_mode text check (workspace_mode in ('personal', 'work'));
