-- specs/web/spec.md (Admin menu) — mini apps that admins took off the menu, one row each.
-- No rows: all are shown. Anyone may read; only the `admin` Edge Function (service role)
-- writes, and it checks the allowlist and the id before every write.

create table if not exists public.hidden_apps (
  id text primary key check (id ~ '^[A-Za-z]{1,40}$'),
  created_at timestamptz not null default now()
);

alter table public.hidden_apps enable row level security;

drop policy if exists "hidden_apps public read" on public.hidden_apps;
create policy "hidden_apps public read"
  on public.hidden_apps for select
  to anon, authenticated
  using (true);

revoke all on public.hidden_apps from anon, authenticated;
grant select on public.hidden_apps to anon, authenticated;
grant select, insert, update, delete on public.hidden_apps to service_role;
