# Prayer Times — spec

- **Status:** active
- **Context:** core domain
- **Code:** `packages/core` (currently `packages/shared`, being split)
- **Depends on:** Data (port only)

## Purpose

Own every rule of Brunei prayer times: which districts exist, how each district
adjusts the default times, which prayers are shown, and how the user's district
selection is validated. Platform-agnostic, pure TypeScript. This is the thick
core that all shells render.

## Ubiquitous language

See [`../glossary.md`](../glossary.md). Owned terms: *District*, *Prayer*,
*Prayer times*, *Offset*, *Selection*.

> **Legacy parity.** The old app's rules are in
> [`../legacy/business-rules.md`](../legacy/business-rules.md) with dispositions
> in [`../legacy/parity.md`](../legacy/parity.md). OPEN-1 (prayer set) is
> resolved: eight entries, Imsak and Dhuha included. OPEN-5 (Isya vs isyak)
> keeps the canonical identifier `isyak`.

## Behavior

### Districts

- The system defines exactly three districts: Brunei & Muara (which covers
  Temburong), Tutong, Belait.
- The default district is Brunei & Muara.
- The legacy standalone Temburong value still resolves to Brunei & Muara.

### Offsets

- When the district is Tutong, add +1 minute to every default time.
- When the district is Belait, add +3 minutes to every default time.
- Otherwise add 0 minutes.
- Base times come from the MORA source (KHEU Brunei) and are stored as
  Brunei & Muara values; offsets are the only adjustment core makes.
- If an offset produces a time past midnight, wrap to the next day (or keep the
  clock value and flag the day rollover — see OPEN).

### Prayers shown

- The system exposes the eight entries in order: imsak, subuh, syuruk, doha,
  zuhur, asar, maghrib, isyak.
- `imsak`, `syuruk` and `doha` (Dhuha) are displayed but are not obligatory
  prayers.

### Selection

- When a selection exists and names a known district, use it.
- When no selection exists, or it names an unknown district, fall back to the
  default district and never throw.
- Persisting the selection is delegated to the Data port; core defines the
  contract, not the storage.

### Time math

- Prayer times are computed/stored for the default district and adjusted by
  offset. Core is the only place offsets are applied.
- Formatting for display is pure and locale-explicit; core returns
  display-ready values, shells do not re-format.
- Time formatting takes an explicit 12/24-hour choice and defaults to 24-hour.

### Dates

- The resolved day carries both calendars: the Masihi (Gregorian) date and the
  Hijri date.
- The Hijri date is the authoritative value supplied by the source (MORA
  `Tarikh`); core does not reinterpret it.
- When the source has no Hijri value, core derives one from the Gregorian date
  using the Umm al-Qura calendar for the active locale.
- Gregorian dates are formatted in core for an explicit locale, like times.
- The day name is formatted in core for an explicit locale, in long or short
  form.
- A day of the month formats in core for an explicit locale, without the month
  name.
- A compact day + short month label formats in core for chart axes.

### Hijri months and moon sighting

- A Hijri month has a **published start** (the Taqwim's date), a **start** (the
  one in force) and a **sighting**: moon seen, not seen, or not recorded.
- The crescent is looked for on the evening of the 29th of the month before.
  Seen, the new month starts the next day, so the old one had 29 days. Not seen,
  the old month completes 30 days and the new one starts a day later.
- A month with no recorded sighting keeps its published start, unless that would
  leave the month before it shorter than 29 or longer than 30 days; then it moves
  by the least that makes the length valid.
- Starts are always derived again from the published starts and the recorded
  sightings, so changing or clearing an answer gives the same calendar as never
  having entered it.
- Sightings are recorded for Ramadan, Syawal and Zulhijjah, the months the
  Taqwim marks as subject to the announcement.

### Important dates

- Core lists the important dates of a period from the Hijri months in force, so a
  moon sighting moves every date that hangs on it:
  - **by Hijri date** — 1 Muharram, Tasu'a and 'Asyura (9 and 10 Muharram),
    Maulud (12 Rabiulawal), Isra' Mi'raj (27 Rejab), Nisfu Syaaban (15 Syaaban),
    Ramadan (the whole month), Nuzul al-Qur'an (17 Ramadan), 'Idul Fitri
    (1 Syawal), the six days of Syawal (from 2 Syawal), 'Arafah (9 Zulhijjah),
    'Idul Adha (10 Zulhijjah) and Tasyriq (11–13 Zulhijjah);
  - **by Gregorian date** — New Year, National Day (23 February, numbered from
    1984), Armed Forces Day (31 May), His Majesty's birthday (15 July, numbered
    from 1946) and Christmas;
  - **by year, from the Taqwim** — Chinese New Year, school holidays and Istiwa' A'zham (the sun
    directly above the Kaabah, with its Brunei time). A year without an entry
    simply has none of these.
- Fasting is recommended on Tasu'a, 'Asyura, 'Arafah and the six days of Syawal,
  and forbidden on 'Idul Fitri, 'Idul Adha and Tasyriq.
- A public holiday that falls on a Friday or a Sunday, Brunei's weekend, is
  replaced by the next day that is neither weekend nor already a holiday. 'Idul
  Fitri has three days.
- A date is **tentative** while its month is subject to sighting, has no recorded
  sighting and has not started.
- The **next** important date is the first that starts today or later; school
  holidays never lead.
- The **countdown to Ramadan** gives the days left from the same day three calendar
  months before Ramadan until its eve, and is tentative until the sighting is
  recorded. A recorded sighting moves it. A Ramadan not yet in the Hijri months has
  no countdown.

### Trend ranges

- The trend chart is anchored on a Brunei date and shows one of three ranges:
  **week** (the Monday-first week containing the anchor), **month** (the whole
  Brunei calendar month), or **year** (the whole calendar year).
- A range resolves to inclusive ISO start and end dates.
- The anchor can step forward and back by one range (a week, a month, a year).
- A range is *current* when it has the same start as the range containing
  today.
- A chart value is *off-scale* when it differs from its entry's median over the
  range by more than 90 minutes; that is a data-entry error, not a seasonal
  change. The shell may hide off-scale values and must not invent replacements.
- Arabic-script locales (`ar`, `ms-Arab`) format times, dates and the Hijri
  date with Arabic-Indic digits; all other locales use Latin digits.

### Current and next entry

- "Now" is the Brunei wall-clock time (UTC+8), regardless of the device's
  timezone.
- The **current entry** is the last entry in the documented order (including
  `imsak`, `syuruk` and `doha`) whose time has passed today. Before the first
  entry there is no current entry for today's list: the active interval began
  yesterday with `isyak`.
- The **next entry** is the entry after the current one in the documented
  order, wrapping from `isyak` back to `imsak`; before `imsak` it is `imsak`.
- The **duration to next** is the clock difference from now to the next entry,
  wrapping past midnight. It is non-negative and less than 24 hours.

- `imsak`, `syuruk` and `doha` participate as time boundaries even though they
  are not obligatory prayers.
- Duration is resolved in core as a non-negative second count; the shell renders
  it with translated unit labels (all visible text stays in the locale files).
  Durations under one minute are shown in seconds; from one minute up to and
  including the near-time threshold (15 minutes) they show minutes and seconds;
  beyond it they show whole minutes (and hours when non-zero).

### The passed-entry window

- From an entry's exact time until 20 minutes after it, the day is in that
  entry's **passed window**: the shell reports how long ago it passed instead of
  the countdown to the next entry.
- Imsak never opens a passed window, because it sits only ten minutes before
  Subuh and would hide the Subuh countdown.
- At 20 minutes the window closes and the next-entry countdown returns.
- The window reports whole seconds, so the note ticks: under a minute it shows
  seconds alone, then minutes and seconds.

### Phase of the day and the daily list

- The day has four phases, resolved from the entries and "now": **dawn**
  (midnight until Subuh), **day** (Subuh until Asar), **evening** (Asar until
  Maghrib) and **night** (Maghrib until midnight).
- From Subuh until the end of Zuhur the daily list shows all eight entries in
  the documented order.
- From midnight until Subuh the list shows the day entries in order with
  today's own Imsak and Subuh moved to the bottom, marked `trailing` so the
  shell can separate them with a divider.
- From Asar onwards the list shows Zuhur, Asar, Maghrib and Isyak, and appends
  the **next day's** Imsak and Subuh at the bottom (`dayOffset` 1). Imsak,
  Subuh, Syuruk and Dhuha of the current day are not shown.
- Next day's rows carry that day's times (district-adjusted); they are null when
  the next day is unknown.
- The next-day rows are never the current entry; progress still tracks today's
  entries only.
- From Maghrib until midnight the Hijri date shown is the **next day's** Hijri
  date, because the Islamic day has already begun; the Masihi date stays
  today's.
- The **day strip** (`dayStrip`) is the daily list in time order: today's
  `trailing` Imsak and Subuh move to the front, and everything else keeps its
  place, so from Asar tomorrow's Imsak and Subuh still end it. Each entry
  carries a state: **current** (today's running entry), **next** (the entry the
  countdown runs to; from Isyak that is tomorrow's Imsak), **past** (today's,
  already reached, and not current) or **later**.

### Reminders

- Core resolves upcoming reminders for the next 24 hours: one 15 minutes before
  each prayer and one at the prayer's time. `imsak`, `syuruk` and `doha` are
  not obligatory prayers and get no reminder.
- Each reminder carries the prayer, the kind (`lead` or `due`), the event time,
  and the non-negative seconds from now (rolling past midnight).
- Reminders are ordered nearest first; core computes the schedule, the shell
  decides how to present it.

## Invariants

- Applying an offset is idempotent per input: same district + same base time =
  same adjusted time.
- Unknown district never yields undefined times; it yields the default.
- `imsak` is always present and comes first; `syuruk` is always ordered between
  subuh and zuhur; `doha` follows `syuruk` and precedes `zuhur`.
- Core imports nothing from shells or adapters.

## Acceptance criteria

- [ ] Selecting each of the three districts yields the documented offset.
- [ ] The legacy Temburong value resolves to Brunei & Muara.
- [ ] Tutong is exactly 1 minute later on every entry.
- [ ] Belait is exactly 3 minutes later on every entry.
- [ ] A missing selection resolves to Brunei & Muara.
- [ ] An unknown district resolves to Brunei & Muara and does not throw.
- [ ] The eight entries are returned in the documented order.
- [ ] `imsak` comes first; `syuruk` appears between subuh and zuhur; `doha`
      follows `syuruk`.
- [ ] Before imsak, there is no current entry for today and the next is imsak.
- [ ] Between entries, the current entry is the last one whose time has passed.
- [ ] The duration to the next entry wraps past midnight and is under 24h.
- [ ] An entry opens a passed window at its exact minute, reports whole seconds
      since, and closes at 20 minutes.
- [ ] Imsak opens no passed window.
- [ ] Duration is a non-negative second count under 24 hours.
- [ ] A duration under 60 seconds is reported in seconds.
- [ ] A duration from one minute to 15 minutes reports minutes and seconds.
- [ ] Reminders are scheduled 15 minutes before and at each of the five prayers.
- [ ] Imsak, Syuruk and Dhuha have no reminder.
- [ ] Reminder durations roll past midnight and are ordered nearest first.
- [ ] Gregorian dates format for an explicit locale.
- [ ] Times format in 24-hour by default and in 12-hour with an AM/PM marker
      when asked.
- [ ] The day name formats for an explicit locale, long and short.
- [ ] A day of the month formats alone, without the month name.
- [ ] A missing Hijri value falls back to the Umm al-Qura calendar.
- [ ] A value more than 90 minutes from its entry's median is off-scale.
- [ ] From midnight until Subuh the daily list moves today's Imsak and Subuh to
      the bottom (`trailing`), leaving the other six in order.
- [ ] From Subuh until Asar the daily list is all eight entries in order.
- [ ] From Asar it drops Imsak, Subuh, Syuruk and Dhuha and appends tomorrow's
      Imsak and Subuh at the bottom.
- [ ] From Maghrib the shown Hijri date is tomorrow's.
- [ ] Before Subuh the day strip starts with today's Imsak and Subuh; by day it
      is the documented order; from Asar it ends with tomorrow's Imsak and
      Subuh.
- [ ] The day strip marks past, current, next and later entries; from Isyak
      the next one is tomorrow's Imsak.

- [ ] A seen moon starts the month on the 30th day; an unseen one a day later.
- [ ] An unseen Ramadan moon leaves Syawal on its published date when Ramadan
      still has 29 days, and moves it when it would have 28.
- [ ] Clearing or reversing a sighting restores the published calendar.
- [ ] The 2027 important dates, days off included, match the printed Taqwim.
- [ ] A Ramadan moved by a sighting moves Nuzul al-Qur'an with it.
- [ ] The countdown to Ramadan opens three months before, ends on the eve and follows
      a recorded sighting.

## Interfaces

Names only; shapes finalized in code.

- `District` — union of the three district names.
- `PrayerName` — union of the eight entries.
- `PrayerTimes` — resolved times for a date + district.
- `Selection` — the persisted choice.
- `PrayerProgress` — current entry, next entry, duration to next, and the share
  (0..1) of the running interval already elapsed; 0 before the first entry.
- `displayPrayers` / `dayStrip` — the phase-aware daily list, and the same
  entries in time order with a past/current/next/later state each.
- `PrayerNotification` / `notificationSchedule` — upcoming lead and due
  reminders.
- `formatDate` / `formatHijriDate` / `formatWeekday` — locale-explicit date
  formatting.
- `monthOf` / `shiftMonth` / `monthDates` / `formatMonth` / `formatDayNumber` —
  month navigation and formatting for the monthly view.
- `shiftDate` / `rangeDates` / `formatShortDate` / `chartBounds` /
  `shiftChartDate` / `chartIsCurrent` / `chartMedian` / `isChartOutlier` —
  trend chart ranges, labels, and off-scale detection.
- `formatChartPeriod` — names the period a range covers, so every shell labels
  the selected week/month/year identically.
- `HijriMonth` / `applySightings` / `sightingDate` / `parseHijriDate` — the
  Hijri months in force and the evening each crescent is looked for.
- `ImportantDate` / `importantDates` / `nextImportantDate` — the period's
  important dates and the one coming up.
- Resolve selection → district; apply offset; format times.
- Resolve now → current/next entry and duration; format duration.

## Out of scope

- Fetching or caching data — Data context.
- Rendering — shells.
- The astronomy of computing raw prayer times if sourced remotely; core merely
  adjusts and formats. OPEN: if times are computed locally, this context owns
  the algorithm.

## Changelog

- 2026-10-04 — initial draft, extracted from `VISION.md`.
- 2026-10-18 — base times sourced from MORA/KHEU; core only applies district
  offsets.
- 2026-10-18 — resolve current/next entry and duration to next (Brunei clock,
  wraps midnight); format duration in core.
- 2026-10-18 — carry and format both Masihi and Hijri dates.
- 2026-10-18 — format the day name.
- 2026-10-18 — resolve duration in seconds; show sub-minute durations in
  seconds.
- 2026-10-18 — resolve reminder schedule: 15 minutes before and at each
  prayer.
- 2026-10-19 — add Dhuha (`doha`) as a displayed, non-reminding entry. Adds
  month navigation and formatting helpers.
- 2026-10-20 — expose Imsak (`imsak`) as the first displayed entry; it is a
  non-reminding time boundary like Dhuha.
- 2026-10-20 — add trend range helpers (week/month/year bounds, stepping, and
  compact axis labels).
- 2026-10-20 — detect off-scale chart values against the entry's median.
- 2026-10-31 — phase the daily list: all entries until Zuhur ends, then the
  remaining prayers plus tomorrow's Imsak and Subuh; show tomorrow's Hijri date
  from Maghrib.
- 2026-10-31 — add the 20-minute passed-entry window (Imsak excepted).
- 2026-11-10 — show seconds in durations from one minute up to the 15-minute
  near-time threshold, and report the passed-entry window in whole seconds.
- 2026-12-22 — add the day strip (`dayStrip`): the daily list in time order
  with a past/current/next/later state, for the summary.
- 2026-12-24 — `PrayerProgress` carries `elapsedShare`, for the day strip's line.
- 2026-12-27 — add Hijri months with moon sighting, and the important dates
  derived from them.
- 2026-12-27 — add the countdown to Ramadan.
- 2027-01-01 — add `moonWatch`, the month whose crescent is near; `formatNumber` takes decimals.
