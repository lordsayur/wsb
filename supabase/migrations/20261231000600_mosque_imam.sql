-- specs/mosques/spec.md — the imam of a mosque adds and removes its editors. Only an
-- admin makes someone an imam, so nobody is one yet.
alter table public.mosque_editors add column if not exists imam boolean not null default false;
