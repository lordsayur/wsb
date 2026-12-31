-- specs/mosques/spec.md — a reader may pin where the mosque they suggest is. The same box
-- around Brunei as `mosques`, and both halves or neither.
alter table public.mosque_suggestions
  add column if not exists lat double precision check (lat between 4.0 and 5.1),
  add column if not exists lng double precision check (lng between 114.0 and 115.4);

alter table public.mosque_suggestions
  drop constraint if exists mosque_suggestions_position_check;
alter table public.mosque_suggestions
  add constraint mosque_suggestions_position_check check ((lat is null) = (lng is null));
