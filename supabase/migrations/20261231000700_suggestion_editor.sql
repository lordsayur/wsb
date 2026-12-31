-- specs/mosques/spec.md — whoever suggests a missing mosque may ask to manage it too. The
-- request waits with the suggestion until an admin has added the mosque.
alter table public.mosque_editor_requests alter column mosque_id drop not null;

-- Nothing cascades: the documents have to go first, and only the functions can do that.
alter table public.mosque_editor_requests
  add column if not exists suggestion_id uuid references public.mosque_suggestions (id);
create index if not exists mosque_editor_requests_suggestion_id_idx
  on public.mosque_editor_requests (suggestion_id);

alter table public.mosque_editor_requests
  drop constraint if exists mosque_editor_requests_about_check;
alter table public.mosque_editor_requests
  add constraint mosque_editor_requests_about_check
    check (num_nonnulls(mosque_id, suggestion_id) = 1);

-- To hand it over from the suggestion to the mosque.
grant update on public.mosque_editor_requests to service_role;
