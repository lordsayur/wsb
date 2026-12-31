-- specs/mosques/spec.md — a mosque may be shown before its position is known, and
-- readers may suggest one that is missing.

-- Both halves of a position, or neither.
alter table public.mosques drop constraint if exists mosques_check;
alter table public.mosques drop constraint if exists mosques_position_check;
alter table public.mosques
  add constraint mosques_position_check check ((lat is null) = (lng is null));

-- What the first list hid for want of a confirmed position: shown, without one.
-- Only rows nobody has touched since they were loaded.
update public.mosques
set lat = null, lng = null, hidden = false
where hidden
  and updated_at = (select min(updated_at) from public.mosques)
  and slug in (
    'balai-ibadat-kampong-saba', 'balai-ibadat-kampong-sungai-pandan', 'menunggol', 'pudak',
    'pehin-datu-imam-haji-abdul-mokti', 'balai-ibadat-hajah-aminah', 'bang-dalam', 'birau',
    'bukit', 'layong', 'tanjong-maya', 'surau-kampong-belabau', 'surau-kampong-mapol',
    'balai-ibadat-kampong-melilas', 'balai-ibadat-kampong-merangking',
    'balai-ibadat-kampong-sukang', 'al-mashor', 'bukit-sawat', 'labi'
  );

create table if not exists public.mosque_suggestions (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 120),
  kind text not null check (kind in ('mosque', 'surau', 'hall')),
  district text not null check (district in ('bruneiMuara', 'tutong', 'belait', 'temburong')),
  address text not null default '' check (char_length(address) <= 200),
  -- A map link, or how to find it, in the reader's words.
  note text not null default '' check (char_length(note) <= 500),
  created_at timestamptz not null default now()
);

create index if not exists mosque_suggestions_created_at_idx
  on public.mosque_suggestions (created_at);

-- No policy and no grant: the `suggest` function adds them, the `admin` function
-- reads and removes them, and nobody else reaches them.
alter table public.mosque_suggestions enable row level security;
revoke all on public.mosque_suggestions from anon, authenticated;
grant select, insert, delete on public.mosque_suggestions to service_role;
