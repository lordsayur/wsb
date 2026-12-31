-- specs/mosques/spec.md — when a mosque opens and closes, the same every day. Both
-- or neither; null until someone has added them.
alter table public.mosques
  add column if not exists opens time,
  add column if not exists closes time;
alter table public.mosques drop constraint if exists mosques_hours_check;
alter table public.mosques
  add constraint mosques_hours_check
  check ((opens is null) = (closes is null) and (opens is null or closes > opens));
