-- specs/yasin-tahlil/spec.md (Editing) — Yasin, tahlil and doa as admins changed them.
-- A text without a row is the booklet's, which the app carries itself. Anyone may read
-- what is published; only the `admin` Edge Function (service role) writes, and it checks
-- the allowlist and the text before every write.

create table if not exists public.recitation_texts (
  -- A part or doa of the booklet, or the slug of an admin's own doa.
  id text not null check (id ~ '^[A-Za-z0-9]+(-[a-z0-9]+)*$' and char_length(id) <= 80),
  stage text not null check (stage in ('draft', 'published')),
  -- { title, hidden, blocks }; ayahs are references, never words.
  content jsonb not null check (
    jsonb_typeof(content) = 'object'
    and jsonb_typeof(content -> 'blocks') = 'array'
    and octet_length(content::text) <= 400000
  ),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (id, stage)
);

alter table public.recitation_texts enable row level security;

drop policy if exists "recitation_texts public read" on public.recitation_texts;
create policy "recitation_texts public read"
  on public.recitation_texts for select
  to anon, authenticated
  using (stage = 'published');

revoke all on public.recitation_texts from anon, authenticated;
grant select on public.recitation_texts to anon, authenticated;
grant select, insert, update, delete on public.recitation_texts to service_role;
