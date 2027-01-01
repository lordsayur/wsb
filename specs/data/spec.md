# Data — spec

- **Status:** active
- **Context:** supporting domain
- **Code:** `packages/data` (does not exist yet; currently `packages/shared`)
- **Depends on:** nothing in core

## Purpose

Define the backend-agnostic port through which core reads prayer data and
persists the user's district selection, plus the adapters that implement it.
Supabase is the first adapter, not the definition.

## Ubiquitous language

See [`../glossary.md`](../glossary.md). Owned terms: *Data port*, *Refresh*.

## Behavior

### Offline first

- Every shell (web PWA, browser extension, TUI/CLI, editor shells) reads
  through the same port and is **offline first**: the device cache is the source
  of truth for rendering and is consulted before any network call.
- Supabase is the **only runtime remote source**. MORA is never contacted by a
  shell at runtime.

### Read

- When core requests prayer data for a date + district, return the device cache
  if present, else fetch via the Supabase adapter and cache it.
- The returned day includes the source's Hijri date for that day; it is stored
  and returned with the entries.
- The returned day carries its own `date`: the date the entries belong to. A
  stale read (last known day after a failed request) returns that older date, so
  a shell never labels yesterday's times with today's date.
- A month read returns one entry per cached or fetched day for a `YYYY-MM`
  month; cached days are used first and missing days are fetched. Days the
  source cannot supply are omitted; the result is marked *stale* when any day
  in the month is missing. With no cached days and no network the month read is
  *unavailable*.
- Every stored day records when it was fetched. A cached day older than
  `MONTH_CACHE_TTL_MS` is still served, but it is re-fetched; if that refresh
  fails the day is still returned and the month is marked *stale*. A complete
  month fetched within the TTL is current, not stale: the cache is a source,
  not a downgrade.
- When the network fails, return the last known good data; never throw to core.
- When no data exists at all (first run, offline), signal *unavailable*
  explicitly so the shell can render an empty state.
- A day is returned only when all eight prayers are present: a partial source
  response is rejected at the adapter boundary and treated as a failed read, so
  an incomplete day is never cached as a complete one.
- When a shell has no Supabase configuration, reads behave as unavailable; there
  is no fake or direct-MORA fallback in production.

### First paint

- The port offers an optional synchronous `peek`/`peekMonth`/`getSelectionSync`
  view over the device cache so an offline-first shell can render cached data
  before any async work. It returns the cached day, or the last known day marked
  stale, and `null` when the store cannot read synchronously.
- Peeking never touches the network and never mutates the cache beyond the
  in-memory copy; the async read remains the source of truth.

### Refresh

- A refresh updates cached data but never blocks rendering. It resolves `true`
  when fresh data was stored and `false` when the source failed, so a shell can
  report a refresh that did not happen.
- A failed refresh leaves the previous cache intact.

### Selection persistence

- Store and retrieve the selection per the core contract.
- An unknown or corrupt stored value reads back as "no selection".
- Selection is durable across reloads on the same device; the shell supplies the
  device-backed `SelectionStore` (localStorage), the adapter only uses the port.

### Port boundary

- The port exposes only backend-agnostic types. No Supabase (or other vendor)
  type may appear in its signature.
- Adapters translate vendor rows/documents to port types at the boundary.

### Device cache

- The durable cache is a shell-supplied `PrayerCacheStore` (web: `localStorage`;
  extension: `chrome.storage.local`), keyed by date + district, with one
  last-known-day key per district.
- Cached entries are validated on read; corrupt values are ignored and refetched.
  The cache key carries a schema version, so days written before the entry set
  changed (for example before Dhuha or Imsak existed) are abandoned, not
  rendered with a missing row.
- The extension embeds only the **public** Supabase URL and anon key at build
  time; no service-role key ever ships.

### MORA import (one Brunei month at a time)

- MORA is an **import-time** source only: it is never contacted by a shell at
  runtime. The import runs both as the CLI (`pnpm import:mora`) and as the
  Supabase Edge Function `admin` invoked by the web `/admin` page after an
  authorized sign-in.
- The importer pulls exactly one Brunei calendar month and upserts it into
  Supabase. It targets the current Brunei month by default; `--month YYYY-MM`
  (CLI) or `{ month: "YYYY-MM" }` (function) selects another.
- `--dry-run` fetches without writing; `--sql` prints a seed.
- The Edge Function holds the service-role key as a Supabase secret; the key
  never reaches the browser.
- A month MORA has not published is an error, never a silent zero-row success.
- After an import the Hijri months are brought up to date (see *Hijri months*), so
  importing never undoes a recorded moon sighting.

### MORA source

- Prayer times originate from the MORA/KHEU Brunei home page,
  `https://www.mora.gov.bn/`. The old SharePoint page and its list API are gone
  since the site moved to WordPress.
- The page's table is loaded from a public address written into the page itself.
  The adapter reads that address from the page on every import, never a stored
  copy, asks it for one month, and keeps only rows dated in that month.
- When MORA has a year only as the printed Taqwim (PDF), that year is seeded from
  the PDF instead (`supabase/seed/prayer_times_2027.sql`).
- The source stores eight entries per day: Imsak, Suboh, Syuruk, Doha, Zohor,
  Asar, Maghrib, Isyak. Core exposes all eight it renders, Imsak included.
- Times arrive as `h.mm` with a 12-hour clock and no am/pm marker. The adapter
  normalizes them to 24-hour `HH:mm:ss` using the prayer's position in the day
  (Asar, Maghrib, Isyak are PM; Zohor is 12:xx; morning entries are AM).
- The table's `date` is the Brunei calendar date (`YYYY-MM-DD`); a row with any
  other form is ignored.
- **One record = one prayer time**: rows are keyed by (prayer date, prayer), so
  a future data-analysis surface can query individual times. Rows store the
  Brunei & Muara base times only; offsets stay in core.
- MORA sometimes returns two rows for the same date; normalization keeps the
  last one and drops the duplicate, so an import never sends two rows for the
  same (prayer date, prayer).
- The importer fetches exactly one Brunei calendar month and upserts into
  Supabase. Run it monthly.
- Credentials are environment-only: `SUPABASE_URL` +
  `SUPABASE_SERVICE_ROLE_KEY` for the CLI importer and the `admin` Edge
  Function (as function secrets); the web shell uses
  `NUXT_PUBLIC_SUPABASE_URL` + `NUXT_PUBLIC_SUPABASE_ANON_KEY`. The service-role
  key never ships to a shell.
- Supabase migrations: `20261018000000_prayer_times.sql` (initial) and
  `20261025000000_prayer_times_no_district.sql` (drop `district`, key by date +
  prayer). Public read via RLS; writes only through the service role.

### Admin import and correction

- The admin surface is the only way to write prayer data other than the CLI.
  It is reachable only from the web `/admin` page.
- Access requires a Google sign-in through Supabase Auth **and** a matching row
  in `admin_allowlist` (`email`). The allowlist is checked server-side on every
  call; the client never decides authorization.
- A signed-in user who is not allowlisted is rejected with *forbidden*; the page
  shows an "not authorized" state and exposes no data.
- An allowlisted admin can:
  - import one Brunei month (current or a chosen `YYYY-MM`) from MORA, and
  - edit one or more existing records' times for a (date, prayer) and upsert
    them in one call (`records`), or a single record (`record`).
- Edits are upserts keyed by (prayer date, prayer) and stamp `updated_at`;
  importing a month overwrites matching rows.
- An edit must carry a valid ISO date, a known prayer and a `HH:mm` or
  `HH:mm:ss` time; anything else is rejected without writing.
- After a successful import or edit the shells' next refresh picks up the change;
  no runtime shell is notified directly.

### Hijri months

- `hijri_months` holds one row per Hijri month from Rejab 1448: the published
  start, the start in force and the recorded sighting (`moon_seen`, null until
  recorded). Anyone may read it; only the service role writes it.
- An allowlisted admin records a sighting (`sighting`: year, month, seen, not seen
  or cleared). It is accepted only for a month subject to sighting, and only from
  the day the crescent is looked for, so a date cannot be moved early by mistake.
- Core works out the starts. `save_hijri_months` then stores them and rewrites the
  Hijri date of every affected `prayer_times` row in one transaction, so every
  shell gets the change on its next refresh with no code of its own.
- Every import and every admin edit ends with the same step. An import also
  records the published start of each month whose first day it contains.
- Prayer dates before the first row keep the Hijri date they were imported with.

### Recitation texts

- `recitation_texts` holds a text an admin changed or added, at most one row each as `draft`
  and as `published`. A text without a row is the booklet's, which the app carries itself.
- Row-level security shows published rows to everyone and drafts to nobody; only the service
  role writes. The `admin` function takes `recitations.list`, `.save`, `.publish`, `.discard`
  and `.delete` from allowlisted admins, validates with the same code as the page, and
  compares the time of the row the caller read before it writes.

### Hidden mini apps

- `hidden_apps` has one row for each mini app that is off the menu (see
  [`../web/spec.md`](../web/spec.md#admin-menu)). Anyone may read it; only the service role
  writes, for `menu.set` of the `admin` function, which refuses an unknown id.

### Analytics storage

- The `analytics_events` table holds one row per recorded event; the browser
  inserts through PostgREST with the anon key and never reads it back.
- RLS: an `insert` policy for `anon` only. No select/update/delete policy and no
  grant exists for `anon` or `authenticated`; reads go through
  `analytics_stats`.
- Validation is in the database: `check` constraints accept only known event
  names and environments, a bounded path that is not `/admin`, a bounded
  `session_id`, a bounded `props` and known devices. A hostile client cannot
  poison the table.
- `analytics_daily` is the per-day rollup (`day`, `environment`, `path`,
  `event`, `views`, `sessions`), service-role only.
- `analytics_stats(days int, environment text)` is a `security definer` read
  function. Its first statement raises `insufficient_privilege` unless
  `auth.jwt() ->> 'email'` is in `admin_allowlist`; only then does it aggregate
  `analytics_events`. Authorization is never decided in the browser.
- Raw events are pruned manually after 90 days
  (`delete from analytics_events where day < current_date - 90`), with `pg_cron`
  as the named upgrade path.

### Announcement storage

- `announcements` holds one row per admin-authored message: `published_at`,
  `expires_at` (nullable), `link` and a `messages` JSON object keyed by
  locale, each with a `title` and `body`.
- RLS: a `select` policy for `anon` and `authenticated`; no insert, update or
  delete grant. Publishing and deleting go through the `admin` Edge Function.
- `check` constraints require Malay title and body, bound their length, and
  bound the whole JSON payload, so a hostile client cannot poison the table.
- The shell renders active rows only; `expires_at` filtering is applied by the
  pure selector in `packages/data/src/notifications.ts`.

## Invariants

- Core and shells never import an adapter directly; they import the port.
- A refresh failure cannot delete or corrupt valid cached data.
- The port never exposes vendor types.

## Acceptance criteria

- [ ] Reading with an empty cache and no network returns *unavailable*, not an
      exception.
- [ ] A synchronous peek returns cached data before any async read.
- [ ] Reading with a populated cache returns it even when offline.
- [ ] A cached day is served across repository instances without a network call.
- [ ] A new day with only an older cached day returns that day, marked stale.
- [ ] A corrupt cache entry is ignored and refetched.
- [ ] A cache entry written under an older schema version is not rendered; the
      day is refetched.
- [ ] A failed refresh leaves the previous cached data readable and resolves
      `false`; a successful one resolves `true`.
- [ ] A partial day from the source is rejected rather than cached.
- [ ] A stale day is returned with the date its entries belong to, not the
      requested date.
- [ ] Storing then reading a selection round-trips the same district.
- [ ] A corrupt stored selection reads back as no selection.
- [ ] No Supabase (or other vendor) type is referenced in the port's public
      signatures.
- [ ] The importer writes one row per prayer time for one Brunei month
      (current by default, `--month` otherwise).
- [ ] A stored row reads back as the correct 24-hour prayer time.
- [ ] Reading a day returns the Hijri date stored with its rows.
- [ ] Reading one month returns its cached days and fetches the missing ones.
- [ ] Reading a month offline with a partial cache returns those days, marked
      stale.
- [ ] Reading a month with no cache and no network returns *unavailable*.
- [ ] The importer reads the table's address from the MORA page and returns only
      the requested month.
- [ ] Importing a month MORA has not published fails and writes nothing.
- [ ] Recording a sighting rewrites the Hijri date of exactly the days that
      changed; clearing it restores them.
- [ ] A sighting for another month, or before its evening, is rejected.
- [ ] Re-importing a month keeps a recorded sighting.
- [ ] An anonymous client can read `hijri_months` but not write it, nor call
      `save_hijri_months`.
- [ ] The `admin` function rejects a caller with no session or a session whose
      email is not in `admin_allowlist`, without reading or writing data.
- [ ] An allowlisted admin import of one month upserts one row per prayer time,
      even when MORA returns duplicate dates.
- [ ] An allowlisted admin edit updates exactly the staged (date, prayer) rows
      and leaves the others untouched.
- [ ] A batch edit with one invalid record is rejected as a whole and writes
      nothing.
- [ ] An edit with an invalid date, prayer or time is rejected without writing.
- [ ] An anonymous client can insert a valid analytics event.
- [ ] An anonymous client cannot select, update or delete an analytics event.
- [ ] An analytics insert with path `/admin`, an unknown event, an unknown
      environment or oversized `props` is rejected by the database.
- [ ] `analytics_stats` raises for a caller with no session and for a
      non-allowlisted caller, and returns aggregates for an allowlisted one.
- [ ] An anonymous client can read announcements but cannot insert, update or
      delete one.
- [ ] A publish with no Malay title or body is rejected by the function and by
      the table's constraints.

## Interfaces

Names only.

- `PrayerRepository` (port): read(date, district), readMonth(month, district),
  refresh(), getSelection(), setSelection().
- Adapter implementing the port against Supabase (Postgres via `@supabase/supabase-js`).
- `admin` Edge Function (`supabase/functions/admin`): authenticated
  `POST` with `action` of `import`, `update`, `list` or `sighting`.
- `hijri_months` (public read, service-role write) and
  `save_hijri_months(months jsonb)` (service role only).
- Allowlist table `public.admin_allowlist(email)`; writable by the service role
  only.
- `analytics_events` (insert-only for `anon`), `analytics_daily` (service role)
  and `analytics_stats(days int, environment text)` — see
  [`../analytics/spec.md`](../analytics/spec.md).
- `announcements` (public read, service-role write) and the `publish` /
  `delete` actions on the `admin` function — see
  [`../notifications/spec.md`](../notifications/spec.md).

## Out of scope

- Offset/time rules — core.
- UI states beyond the *unavailable* signal — shell.
- Admin account management (adding/removing allowlisted emails) — done in the
  Supabase dashboard for now.

## Changelog

- 2026-10-04 — initial draft, extracted from `VISION.md`.
- 2026-10-18 — backend plan switched from Firestore to Supabase; legacy data
  contract to be modelled as Postgres tables/views behind the port. Legacy shape
  and dispositions: [`../legacy/parity.md`](../legacy/parity.md) §4.
- 2026-10-18 — MORA/KHEU source adapter, one row per prayer time, importer for
  current month → year end.
- 2026-10-18 — expose the day's Hijri date through the port.
- 2026-10-18 — offline first everywhere; Supabase is the only runtime source;
  MORA import is monthly and manual; durable shell-supplied cache.
- 2026-11-04 — add the `announcements` table and its `publish`/`delete`
  admin actions.
- 2026-10-19 — add the authenticated `admin` Edge Function (one-month MORA
  import, record correction) gated by a Google-signed-in allowlist; the CLI
  importer remains.
- 2026-10-19 — add a month read (`readMonth`) to the port; Dhuha is exposed to
  core.
- 2026-10-20 — version the day cache key so pre-Dhuha entries are refetched.
- 2026-10-20 — expose Imsak to core; version the day cache key (v3) so days
  cached without Imsak are refetched.
- 2026-10-20 — add a synchronous cache peek so shells can paint cached times
  before the async read.
- 2026-10-24 — add analytics storage: insert-only `analytics_events`, the
  `analytics_daily` rollup, and the allowlisted `analytics_stats` read function.
- 2026-11-02 — stamp each cached day with its fetch time and revalidate a
  month older than `MONTH_CACHE_TTL_MS`; bump the cache to `v4` so pre-stamp
  entries are not served as current forever.
- 2026-10-25 — drop the stored `district`; key rows by (date, prayer), store
  Brunei & Muara base times only, and dedupe duplicate MORA dates on import.
- 2026-11-08 — a read result carries the date its entries belong to; a refresh
  resolves whether fresh data was stored; a partial day is rejected so it is
  never cached as complete.
- 2026-12-27 — read MORA's new WordPress table (the SharePoint API is gone); add
  `hijri_months` and the `sighting` admin action.
