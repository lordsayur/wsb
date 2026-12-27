-- specs/data/spec.md — Hijri months and moon sighting.
-- One row per Hijri month: the start printed in the Taqwim, the recorded
-- sighting and the start in force. Core works out the starts; this only stores
-- them and rewrites the Hijri date of the prayer rows, in one transaction.

create table if not exists public.hijri_months (
  hijri_year integer not null check (hijri_year between 1400 and 1600),
  hijri_month integer not null check (hijri_month between 1 and 12),
  -- As stored beside a prayer date, e.g. 'Ramadan 1448 H'.
  label text not null check (char_length(label) between 1 and 40),
  published_start date not null,
  start_date date not null unique deferrable initially deferred,
  moon_seen boolean,
  updated_at timestamptz not null default now(),
  primary key (hijri_year, hijri_month),
  -- A sighting moves a start by days, never by weeks.
  check (abs(start_date - published_start) <= 3)
);

alter table public.hijri_months enable row level security;

drop policy if exists "hijri_months public read" on public.hijri_months;
create policy "hijri_months public read"
  on public.hijri_months for select
  to anon, authenticated
  using (true);

revoke all on public.hijri_months from anon, authenticated;
grant select on public.hijri_months to anon, authenticated;
grant select, insert, update, delete on public.hijri_months to service_role;

-- Stores the given months, then rewrites every prayer row whose Hijri date no
-- longer agrees with the months in force. An empty array only does the second
-- part. Returns the number of prayer rows rewritten.
create or replace function public.save_hijri_months(months jsonb)
returns integer
language plpgsql
set search_path = ''
as $$
declare
  changed integer;
begin
  insert into public.hijri_months as current
    (hijri_year, hijri_month, label, published_start, start_date, moon_seen)
  select hijri_year, hijri_month, label, published_start, start_date, moon_seen
  from jsonb_to_recordset(months) as given (
    hijri_year integer,
    hijri_month integer,
    label text,
    published_start date,
    start_date date,
    moon_seen boolean
  )
  on conflict (hijri_year, hijri_month) do update set
    label = excluded.label,
    published_start = excluded.published_start,
    start_date = excluded.start_date,
    moon_seen = excluded.moon_seen,
    updated_at = now()
  where (current.label, current.published_start, current.start_date, current.moon_seen)
    is distinct from
    (excluded.label, excluded.published_start, excluded.start_date, excluded.moon_seen);

  update public.prayer_times as prayer
  set hijri_date = (prayer.prayer_date - span.start_date + 1) || ' ' || span.label,
      updated_at = now()
  from (
    select label, start_date,
      lead(start_date) over (order by start_date) as next_start
    from public.hijri_months
  ) as span
  where prayer.prayer_date >= span.start_date
    -- A Hijri month has at most 30 days, which also bounds the last one known.
    and prayer.prayer_date < least(span.next_start, span.start_date + 30)
    and prayer.hijri_date is distinct from
      (prayer.prayer_date - span.start_date + 1) || ' ' || span.label;

  get diagnostics changed = row_count;
  return changed;
end;
$$;

revoke all on function public.save_hijri_months(jsonb) from public, anon, authenticated;
grant execute on function public.save_hijri_months(jsonb) to service_role;

-- Taqwim 2027, from the Hijri month in progress when it was published.
insert into public.hijri_months
  (hijri_year, hijri_month, label, published_start, start_date)
values
  (1448, 7, 'Rejab 1448 H', '2026-12-11', '2026-12-11'),
  (1448, 8, 'Syaaban 1448 H', '2027-01-10', '2027-01-10'),
  (1448, 9, 'Ramadan 1448 H', '2027-02-08', '2027-02-08'),
  (1448, 10, 'Syawal 1448 H', '2027-03-10', '2027-03-10'),
  (1448, 11, 'Zulkaedah 1448 H', '2027-04-09', '2027-04-09'),
  (1448, 12, 'Zulhijjah 1448 H', '2027-05-08', '2027-05-08'),
  (1449, 1, 'Muharram 1449 H', '2027-06-06', '2027-06-06'),
  (1449, 2, 'Safar 1449 H', '2027-07-06', '2027-07-06'),
  (1449, 3, 'Rabiulawal 1449 H', '2027-08-04', '2027-08-04'),
  (1449, 4, 'Rabiulakhir 1449 H', '2027-09-02', '2027-09-02'),
  (1449, 5, 'Jamadilawal 1449 H', '2027-10-02', '2027-10-02'),
  (1449, 6, 'Jamadilakhir 1449 H', '2027-10-31', '2027-10-31'),
  (1449, 7, 'Rejab 1449 H', '2027-11-30', '2027-11-30'),
  (1449, 8, 'Syaaban 1449 H', '2027-12-30', '2027-12-30')
on conflict (hijri_year, hijri_month) do nothing;
