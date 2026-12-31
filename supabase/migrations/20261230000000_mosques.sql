-- specs/mosques/spec.md — mosques, their activities and who may edit them.
-- Anyone may read what is not hidden; only the `admin` Edge Function (service
-- role) writes, and it checks the caller's role before every write.

create table if not exists public.mosques (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(slug) <= 120),
  name text not null check (char_length(name) between 1 and 120),
  kind text not null check (kind in ('mosque', 'surau', 'hall')),
  district text not null check (district in ('bruneiMuara', 'tutong', 'belait', 'temburong')),
  address text not null default '' check (char_length(address) <= 200),
  -- Within Brunei, so a slip of the keyboard cannot put a mosque in the sea.
  lat double precision check (lat between 4.0 and 5.1),
  lng double precision check (lng between 114.0 and 115.4),
  -- A path in the `mosques` bucket; empty when there is no photo.
  photo_path text not null default '' check (char_length(photo_path) <= 200),
  hidden boolean not null default false,
  updated_at timestamptz not null default now(),
  -- What readers see always has a position.
  check (hidden or (lat is not null and lng is not null))
);

create table if not exists public.mosque_activities (
  id uuid primary key default gen_random_uuid(),
  mosque_id uuid not null references public.mosques (id) on delete cascade,
  title text not null check (char_length(title) between 1 and 120),
  details text not null default '' check (char_length(details) <= 1000),
  -- The day, or the first one of a weekly activity.
  activity_date date not null,
  weekly boolean not null default false,
  -- The last day a weekly activity may fall on; null while it goes on.
  until date check (until is null or (weekly and until >= activity_date)),
  start_time time,
  after_prayer text check (after_prayer in ('subuh', 'zuhur', 'asar', 'maghrib', 'isyak')),
  end_time time check (end_time is null or start_time is null or end_time > start_time),
  cancelled_dates date[] not null default '{}',
  updated_at timestamptz not null default now(),
  check (num_nonnulls(start_time, after_prayer) = 1)
);

create index if not exists mosque_activities_mosque_id_idx
  on public.mosque_activities (mosque_id);
create index if not exists mosque_activities_date_idx
  on public.mosque_activities (activity_date);

create table if not exists public.mosque_editors (
  email text not null check (email = lower(email) and char_length(email) <= 254),
  mosque_id uuid not null references public.mosques (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (email, mosque_id)
);

create index if not exists mosque_editors_mosque_id_idx
  on public.mosque_editors (mosque_id);

alter table public.mosques enable row level security;
alter table public.mosque_activities enable row level security;
-- No policy on editors: nobody but the service role reads who they are.
alter table public.mosque_editors enable row level security;

drop policy if exists "mosques public read" on public.mosques;
create policy "mosques public read"
  on public.mosques for select
  to anon, authenticated
  using (not hidden);

drop policy if exists "mosque_activities public read" on public.mosque_activities;
create policy "mosque_activities public read"
  on public.mosque_activities for select
  to anon, authenticated
  using (mosque_id in (select id from public.mosques where not hidden));

revoke all on public.mosques, public.mosque_activities, public.mosque_editors
  from anon, authenticated;
grant select on public.mosques, public.mosque_activities to anon, authenticated;
grant select, insert, update, delete
  on public.mosques, public.mosque_activities, public.mosque_editors to service_role;

-- Photos. The browser uploads only with a signed URL the `admin` function made
-- for one path, so no write policy is needed.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'mosques',
  'mosques',
  true,
  2097152,
  array['image/png', 'image/jpeg', 'image/webp']
)
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;
