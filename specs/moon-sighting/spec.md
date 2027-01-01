# Moon sighting — spec

- **Status:** active
- **Context:** core domain
- **Code:** `packages/core/src/moon.ts` (`@wsb/core/moon`), `moonWatch` in
  `packages/core/src/calendar.ts`, `apps/web` (`/moon-sighting`, a page on Home)
- **Depends on:** Prayer Times (Hijri months in force, districts)

## Purpose

Show where the new crescent will stand over Brunei at sunset, whether it can be seen, and so
when the next Hijri month may start, before the evening comes.

## Ubiquitous language

Ijtimak, sighting evening, sighting site, visibility criterion and moon sighting: see
[`../glossary.md`](../glossary.md).

## Behavior

### The calculation

- At sunset at a site: the sun and the moon, their distance apart (elongation), the lit share
  of the moon and which way its lit edge points. Altitude is the apparent one, bent by the
  air; elongation is the one seen from the site. Measured from the Earth's centre instead, two
  months of the 2027 Taqwim come out a day early.
- The criterion is met when the moon is at least 3° high and at least 6.4° from the sun. Met at
  one site is met.
- The sighting evening is the 29th of the month before, by the calendar in force; outside it,
  by the calculation itself.
- The start shown is the recorded announcement's, else the Taqwim's, else the calculated one,
  and the reader is told which. Ramadan, Syawal and Zulhijjah also say they are subject to the
  official announcement until it is recorded.
- Any month from 1440 to 1500 H can be asked for, with or without the stored calendar.

### The page, `/moon-sighting`

- Opens on the next month to start. The month (`month=1449-9`) and the site (`site=`) are kept
  in the address; the next month and the site of the reader's district stay out of it.
- It answers first: the month, the day it starts and what that rests on, then whether the
  crescent can be seen and why not.
- **The simulation** is the western sky, true in direction and height; the sun and the moon are
  drawn larger, and it says so. The sky darkens with the sun. A line marks 3°. Beside it the crescent is drawn
  large, as thick as it is lit (never thinner than a hairline) and turned as it stands.
- The reader picks one of four evenings, from the one before the sighting evening to two after
  it, and drags through the time, from before sunset until both have set. **Sunset** and
  **Moonset** jump there. Play runs through the evening and stops at its end. Height, distance and lit
  share follow.
- **Full screen:** a button on the sky lets it take the whole screen, with the time and play
  under it. Where the browser allows, its own bars go and a phone turns sideways; elsewhere, as on an
  iPhone, it covers the page. The same button, Back or Escape leaves it, at the same minute.
- Each site is listed with its sunset, moonset, height, distance, minutes above the horizon and
  whether it meets the criterion.
- Degrees are shown with one decimal, cut off and never rounded up, so 6.39° does not
  read as enough.
- It says that it is a calculation, that it knows nothing of the weather and that official
  announcements take precedence.
- It works offline; without the stored calendar it calculates.

### Home

- From seven days before a sighting evening until the day before the month starts, for every month, a
  page of the summary shows the month, the days left, the sky at sunset, height and distance
  against the criterion, and the expected start, with a link to the page.
- After the evening of a month subject to sighting it stays until the announced start.
- It is not there without the stored calendar, or when admins took the mini app off the menu.
- The astronomy library loads only when that page is due or `/moon-sighting` is opened.

## Invariants

- A prediction never changes a date anywhere else in the app.
- A recorded sighting is never contradicted by the start shown.

## Acceptance criteria

- [x] The Survey Department's table for 19 March 2026 is met: ijtimak to the minute, sunset and
      moonset within a minute and a half, height and distance within 0.2°.
- [x] The criterion gives all 14 starts of the Taqwim from Rejab 1448 to Syaaban 1449.
- [x] Every month from 1440 to 1500 H has 29 or 30 days.
- [x] Home's page opens seven days before the evening and goes when the month starts, later
      after an unseen moon.
- [x] Dragging the time moves the sun and moon and changes the figures.
- [x] A moon below the horizon is said to be, not given a height.

## Interfaces

`SIGHTING_SITE_IDS`, `DISTRICT_SITE`, `skyAt`, `eveningAt`, `conjunctionOf`,
`calculatedStart`, `moonForecast`, `comingMonth`, `stepMonth`; `moonWatch`.

## Out of scope

- A world map of where the crescent can be seen (next).
- Eclipses: see [`../eclipses/spec.md`](../eclipses/spec.md).
- Weather, and sightings reported by readers.
- Recording the announcement: see [`../web/spec.md`](../web/spec.md), *Admin moon sighting*.

## Changelog

- 2027-01-01 — initial spec.
