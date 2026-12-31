-- specs/mosques/spec.md — a mosque that is not active (`hidden`) is shown to readers, marked
-- so. Its activities still are not: their own policy stays as it is.
drop policy if exists "mosques public read" on public.mosques;
create policy "mosques public read"
  on public.mosques for select
  to anon, authenticated
  using (true);
