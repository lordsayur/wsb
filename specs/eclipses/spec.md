# Eclipses — spec

- **Status:** active
- **Context:** core domain
- **Code:** `packages/core/src/eclipse.ts` (`@wsb/core/eclipse`), `apps/web` (`/eclipses`)
- **Depends on:** nothing; the web shell shares its formatting with Moon sighting

## Purpose

Let people understand how an eclipse of the moon or the sun happens, by moving through a real
one in 3D, and tell them what Brunei will see of it.

## Ubiquitous language

Umbra, penumbra and eclipse kinds: see [`../glossary.md`](../glossary.md).

## Behavior

### The calculation

- Every eclipse from 2026 to 2050, anywhere on Earth, with its kind, its greatest moment and
  its stages. Of the moon: into the penumbra, into the umbra, wholly in it, greatest, and out
  again. Of the sun: the penumbra on the Earth, the umbra (or the middle of a ring eclipse) on it,
  greatest, and off again.
- For Brunei: from when until when it is seen with the moon or the sun above the horizon,
  when it is deepest there, and how much of the disc is then covered. An eclipse is **clear**
  when that is 3% or more. Brunei is one place, Bandar Seri Begawan: across the country the
  times differ by seconds.
- The shadow at any minute is given in Earth radii at right angles to the sunlight.

### The page, `/eclipses`

- Opens on the next clear eclipse, whichever body it is of. The reader picks the moon or the
  sun, then an eclipse from a list or by stepping. Only clear ones are listed until the reader asks for the rest. Body
  (`body=sun`), eclipse (`date=2028-07-22`, its day in Brunei) and the longer list (`all=1`)
  are kept in the address; what it opens on by itself stays out of it.
- It answers first: the kind, the day, and what Brunei sees and when. A total or ring eclipse
  that is only partial from Brunei says so. Every eclipse of the sun
  carries a warning never to look at it without eclipse glasses.
- **The scene** shows the sun, the Earth and the moon with umbra and penumbra, in 3D. Only
  distances along the sunlight are shortened, and the sun is shrunk; the Earth, the moon, the
  width of the shadows and the moon's place across them are true to size, so it touches the shadow at
  the calculated minute. The page says so. The umbra on the Earth is never drawn thinner than
  0.03 Earth radii. The Earth is turned as it is at that minute, with Brunei marked from near by.
- The reader turns the scene by dragging, and picks the whole view, the view along the shadow
  or a close one. Dragging on it, up and down too, never scrolls
  the page; it takes at most 65% of the screen's height, so there is always page left to scroll by.
- **Full screen:** a button on the scene lets it take the whole screen, with the time and play
  under it, the views and what is happening. Where the browser allows, its own bars go and a phone turns sideways; elsewhere, as on an
  iPhone, it covers the page. The same button, Back or Escape leaves it, at the same minute.
- The timeline runs from ten minutes before the first stage to ten after the last, opens at
  the greatest, plays and stops at the end. Each stage is a button with its time. One sentence
  says what is happening. Nothing plays by itself.
- **Seen from Brunei** shows the disc at the same minute, up being up, with the share covered
  and the height. Below the horizon it says so and shows no disc.
- **Why not every month?** shows the 13 full (or new) moons around the eclipse at their true
  height over the shadow, the moon's tilted path through the chosen one, and how far it misses.
- Without WebGL, and until the scene is there, a flat drawing shows the same.
- The scene, its library and its pictures load only on this page. It works offline once
  opened; without the pictures the balls are plain.

## Invariants

- The scene, the sentence and the view from Brunei are always of the same minute.

## Acceptance criteria

- [x] Kind and greatest moment match NASA's decade tables, within a minute.
- [x] Stages match published times and lengths within two minutes.
- [x] The umbra of 2 August 2027 is greatest at 25.5° N 33.2° E.
- [x] Brunei sees 47% of the sun covered on 22 July 2028, and all of it on 20 April 2042.
- [x] An eclipse during which the moon sets ends for Brunei at moonset.
- [x] Dragging the time changes the sentence and the view from Brunei.

## Interfaces

`eclipsesOf`, `comingEclipse`, `stageAt`, `shadowAt`, `viewAt`, `passesAround`.

## Out of scope

- A page on Home, and notifications before an eclipse.
- A map of the path of a total eclipse; other places than Brunei.
- Eclipse prayer times.

## Assets

`apps/web/public/eclipse/`: the Earth is NASA's Blue Marble (Visible Earth 57752), the moon
NASA's CGI Moon Kit (SVS 4720), both scaled down. NASA is credited on the page.

## Changelog

- 2027-01-01 — initial spec.
