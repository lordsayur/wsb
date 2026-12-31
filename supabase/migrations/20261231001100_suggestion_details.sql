-- specs/mosques/spec.md — a reader may also tell the opening hours of the mosque they suggest,
-- whose it is, and send a photo. The photo waits in the private bucket until it is added.
alter table public.mosque_suggestions
  add column if not exists opens time,
  add column if not exists closes time,
  add column if not exists privately_owned boolean not null default false,
  add column if not exists photo_path text not null default '' check (char_length(photo_path) <= 200);

alter table public.mosque_suggestions
  drop constraint if exists mosque_suggestions_hours_check;
alter table public.mosque_suggestions
  add constraint mosque_suggestions_hours_check
  check ((opens is null) = (closes is null) and (opens is null or closes > opens));
