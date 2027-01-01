# Glossary — ubiquitous language

One definition per term, used by every spec and the code. If a term is missing,
add it here before using it. Names are the domain's, not the implementation's.

## District

A prayer-time region in Brunei. There are three:

| District | Offset from default |
| --- | --- |
| Brunei & Muara (covers Temburong) | 0 (this is the default) |
| Tutong | +1 minute |
| Belait | +3 minutes |

**Default district** is Brunei & Muara. The legacy standalone Temburong value
maps to Brunei & Muara.

## Prayer

The five daily prayers plus the three displayed time boundaries, in order:

1. `imsak` — start of the pre-dawn fast (not a prayer)
2. `subuh` — Fajr / dawn
3. `syuruk` — sunrise (not a prayer, marks the end of Subuh)
4. `doha` — Dhuha / mid-morning (not an obligatory prayer)
5. `zuhur` — Dhuhr / noon
6. `asar` — Asr / afternoon
7. `maghrib` — sunset
8. `isyak` — Isha / night

## Prayer times

The set of times for the eight entries above, for a given date and district.
Adjusted by the district offset, then formatted for display.

## Offset

A fixed per-district minute adjustment applied to the default times.
`+1` for Tutong, `+3` for Belait, `0` otherwise.

## Time format

The clock form used to render times: 24-hour (default) or 12-hour. Owned by
core's `formatTime`; the shell only supplies the user's choice.

## Selection

The user's chosen district, persisted on the device (localStorage) through the
Data port. The app renders the selection; when absent it falls back to the
default district.

## Current entry

The last entry in the day's order whose time has passed at the Brunei
wall-clock time. Before Imsak it is the previous day's Isyak. `imsak`, `syuruk`
and `doha` count as boundaries even though they are not prayers.

## Next entry

The entry after the current one in the documented order, wrapping from `isyak`
back to `imsak`.

## Masihi date

The Gregorian calendar date for a prayer day, shown alongside the Hijri date.

## Hijri date

The Islamic calendar date for a prayer day, supplied by the MORA source
(`Tarikh`, e.g. `20 Rabiulakhir 1448 H`) and corrected by a recorded **Moon
sighting**. The stored value is authoritative;
core falls back to the Umm al-Qura calendar when it is missing.

## Moon sighting

Whether the new crescent (anak bulan) was seen on the evening of the 29th of a
Hijri month. Seen, the next month starts the following day; not seen, the month
completes 30 days. An **Admin** records the official announcement for Ramadan,
Syawal and Zulhijjah; until then those dates are **tentative**.

## Ijtimak

The new moon: the moment the moon passes the sun in the sky. A Hijri month starts after it,
never at it.

## Sighting evening

The evening of the 29th of a Hijri month, when the next month's crescent is looked for.

## Sighting site

A place in Brunei where the crescent is looked for: Tanjung Batu, Bukit Agok, Bukit Ambog
or Bukit Lumut.

## Visibility criterion

The MABIMS rule (imkanur rukyah): at sunset the crescent stands at least 3° above the horizon
(**altitude**) and at least 6.4° from the sun (**elongation**), both as seen from the site.

## Umbra and penumbra

The two parts of a shadow in sunlight. In the **umbra** the sun is wholly hidden; in the
**penumbra** round it, part of the sun still shines.

## Eclipse kinds

Of the moon: **total** (the whole moon in the umbra), **partial** (part of it) or
**penumbral** (only in the penumbra, hard to notice). Of the sun: **total**, **annular** (the
moon is too far away to hide all of it and leaves a ring) or **partial**. The kind is the
greatest anywhere on Earth; one place may see less.

## Missed fast

A fast of Ramadan the reader did not keep and has to repay (qadha), counted under
the Hijri year of that Ramadan.

## Repayment

One day of fasting that repays one missed fast of a chosen Hijri year. It is
**planned** until the reader confirms it, then **repaid**.

## Personal data

What a reader records in a mini app, such as missed fasts or a list of zikir. It is made
of **entries**, the smallest parts that change by themselves. Settings are not personal
data. A **backup** is one file that holds it all. An **online copy** is the same data in
the reader's own Google Drive or OneDrive, which keeps their devices in step.

## Published start

The first day of a Hijri month as printed in the Taqwim, before any moon sighting.

## Important date

A day or run of days worth knowing ahead: an Islamic observance, a public
holiday, a recommended or forbidden fast, a school holiday or Istiwa' A'zham.

## Taqwim

MORA's yearly printed calendar (PDF): prayer times, Hijri dates and important
dates. The source for a year MORA's online table does not cover yet.

## Duration to next

The clock difference from now to the next entry, wrapping past midnight. Always
non-negative and under 24 hours; formatted for the active locale.

## Data port

The interface core uses to obtain prayer data and persist selection. Backend
agnostic and offline first: the device cache is read first, Supabase refreshes
it. No vendor types may cross it.

## MORA source

The Brunei Ministry of Religious Affairs (KHEU) prayer times table, on its home
page `https://www.mora.gov.bn/`. It lists eight
daily entries — Imsak, Suboh, Syuruk, Doha, Zohor, Asar, Maghrib, Isyak — for
Brunei & Muara; Belait and Tutong are derived by the documented offsets. This is
the authoritative source for prayer times. It is imported into Supabase by a
manual monthly job; shells never read it at runtime. The app credits it as the
data source.

## Prayer time record

One stored prayer time for a date and district: (prayer date, district, prayer)
→ time. This is the unit the data-analysis surface will read.

## Admin

A signed-in Google account whose email is listed in `admin_allowlist`. An admin
may import one Brunei month, correct individual prayer time records and record a
moon sighting through
the `admin` Edge Function; the allowlist is the only authority, checked
server-side on every call. Admins are not a domain role of core — nothing in
core or the shells branches on "admin".

## Refresh

Fetching fresh prayer data from the backend. Always optional: cached data is the
source of truth for rendering; a failed refresh leaves the last known good data
in place.

## Locale

A UI language. Supported: Malay (`ms`, default), Jawi Malay (`ms-Arab`), Arabic
(`ar`), and English (`en`, fallback). Arabic-script locales are right-to-left
and render in the Noto Naskh Arabic webfont. All
user-facing text is a translation key resolved by Nuxt I18n
(`@nuxtjs/i18n`), never a hard-coded string. Prayer names are domain values
(`PrayerName`); their displayed labels are translations owned by the shell.

## Translation key

A dotted identifier (e.g. `prayer.subuh`) in
`apps/web/i18n/locales/<locale>.json`. Every key must exist in the default
locale (`ms`).


## Surah

One of the 114 chapters of the Quran, identified by number (1–114) and by a
name. The Quran Ayat context uses the Malay and English names for Latin-alphabet
search and shows the Arabic name as a label. A surah contains one or more
ayahs.

## Ayah

A numbered verse of a surah, identified by `(surah, ayah)`. There are 6,236
ayahs in the Kufi count used by the Madinah mushaf; the basmalah is numbered
only as `1:1` and is never rendered on its own.

## Juz

One of the 30 canonical divisions of the Quran. Each ayah belongs to exactly
one juz, and the juz are contiguous and non-empty. A juz can span surah
boundaries.

## Scope

What the Quran Ayat reader draws from: the whole Quran, one juz, or one surah.
A scope is exactly one of those, never a combination — a juz scope spans every
surah in that juz, and a surah scope spans every juz of that surah.

## Reveal

One on-demand disclosure of an ayah's identifying information — its juz, its
surah, its ayah number, or the next ayah's text. Reveals are independent and
latch until the ayah changes.

## Recitation

The audio of one ayah, in Arabic, played on request from its own row. One
recitation plays at a time and it never reveals the ayah's text by itself. A
recitation is not a **Reveal**: playing it and revealing the text are
independent choices. Not the named list of blocks to read, which the mini app **Recitations** holds;
see [`recitations/spec.md`](./recitations/spec.md).

## App version

The semantic version of the web shell, and the only version the product shows.
It lives in `apps/web/package.json`, the changelog and the bundled changelog
record, and all three must agree. Until 4.0.0 ships it is a prerelease
(`4.0.0-beta.N`) and the interface marks it **beta**.

## Changelog

The newest-first record of every app version: its date and the changes shipped
in it. `CHANGELOG.md` is the human copy; `apps/web/app/data/changelog.json` is
the same record the app renders at `/changelog`.

## Announcement

A message an admin publishes at runtime for the notifications page: a title and
body per locale (Malay required), an optional link, and an optional expiry. Not
the same as a **Version notice**, which is derived from the changelog.

## Feedback

One message a reader submits from `/feedback`: a **kind** (bug, idea or
other), a title, a body and the context it was written in.
Feedback becomes a GitHub **issue**, filed by the server, so sending one needs
no GitHub account.

## Mosque

A place of congregational prayer in Brunei that the app lists: a **mosque**, a **surau** or a
**prayer hall** (balai ibadat). It has one of the four districts (Temburong
counts by itself here), a position and
**opening hours** (the same every day) once someone has added them, and at most one photo. It counts as
the government's until one of its editors says that it is **private**. One that is not
**active** (`hidden` in the database) is listed as such, without its activities, and is never
near.

## Activity

Something on at a mosque: on one day, or **weekly** from a first day. It starts at a time or
**after a prayer**. One activity on one day is an **occurrence**. Its text is the editor's own
and is never translated.

## Mosque editor

A signed-in Google account that may change the activities and photo of the mosques it was
given, and nothing else. Not an **Admin**.

## Suggestion

A mosque a reader misses and has sent in. It is not a **Mosque** until an **Admin** has checked
and saved it; until then only admins see it.

## Main editor

A **Mosque editor** who also adds and removes the other editors of that mosque: the imam of a
government mosque, or the owner of a private one. Only an **Admin** makes someone one. Called
`imam` in the code and the database, from when only imams could be.

## Editor request

A name, an email and documents of proof, sent in by the imam or the owner of a mosque to manage
its page. It is about a mosque, or about a **Suggestion** until that has become one.
It gives no access; an **Admin** approves or declines it, and until then only admins see it.

## Repetition

A text, or some words of it, recited more than once, with its target. Not a **Limit**, which
belongs to a reader's own zikir. See [`yasin-tahlil/spec.md`](./yasin-tahlil/spec.md).

## Paper

The background a long Arabic text is read on, with the ink that goes with it. Not the theme,
which colours the rest of the app.
