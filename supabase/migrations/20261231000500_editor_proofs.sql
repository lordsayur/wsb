-- specs/mosques/spec.md — a request to be an editor comes with documents of proof.
alter table public.mosque_editor_requests
  add column if not exists proof_paths text[] not null default '{}'
    check (cardinality(proof_paths) <= 3);

-- Asking again, with a better document, is another entry.
alter table public.mosque_editor_requests
  drop constraint if exists mosque_editor_requests_mosque_id_email_key;
create index if not exists mosque_editor_requests_mosque_id_email_idx
  on public.mosque_editor_requests (mosque_id, email);

-- Private, and no policy: only the service role puts files in, signs a link or deletes.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'editor-proofs',
  'editor-proofs',
  false,
  5242880,
  array['image/png', 'image/jpeg', 'image/webp', 'application/pdf']
)
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;
