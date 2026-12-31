-- specs/mosques/spec.md — someone who looks after a mosque asks to be its editor.
create table if not exists public.mosque_editor_requests (
  id uuid primary key default gen_random_uuid(),
  mosque_id uuid not null references public.mosques (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 80),
  email text not null check (email = lower(email) and char_length(email) <= 254),
  -- Their role there, or how to check, in their own words.
  note text not null default '' check (char_length(note) <= 500),
  created_at timestamptz not null default now(),
  -- Also the index for the foreign key.
  unique (mosque_id, email)
);

create index if not exists mosque_editor_requests_created_at_idx
  on public.mosque_editor_requests (created_at);

-- No policy and no grant: the `suggest` function adds them, the `admin` function
-- reads and removes them, and nobody else reaches them.
alter table public.mosque_editor_requests enable row level security;
revoke all on public.mosque_editor_requests from anon, authenticated;
grant select, insert, delete on public.mosque_editor_requests to service_role;
