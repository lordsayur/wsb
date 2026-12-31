-- specs/mosques/spec.md — a mosque counts as the government's until its editors say that it
-- is private. It decides which proof is asked of who wants to manage it.
alter table public.mosques
  add column if not exists privately_owned boolean not null default false;
