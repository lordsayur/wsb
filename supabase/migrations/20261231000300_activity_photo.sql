-- specs/mosques/spec.md — an activity's image: a path in the `mosques` bucket, under
-- the mosque's `activities/`; empty when there is none.
alter table public.mosque_activities
  add column if not exists photo_path text not null default ''
  check (char_length(photo_path) <= 200);
