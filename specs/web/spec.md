# Web shell — spec

- **Status:** draft
- **Context:** presentation
- **Code:** `apps/web`
- **Depends on:** Prayer Times (core), Data (port)

## Purpose

The PWA rendering surface. A thin shell over core: it reads state and draws it.
Owns no business logic, no offsets, no time math.

## Ubiquitous language

Uses core terms from [`../glossary.md`](../glossary.md). Owns none.

## Behavior

### Internationalization

- All user-facing text goes through `@nuxtjs/i18n` (Nuxt I18n, powered by Vue
  I18n). No literal UI strings in templates or components.
- Supported locales: English (`en`, default), Malay (`ms`, Latin script), Jawi
  Malay (`ms-Arab`) and Arabic (`ar`). A reader who has chosen a language keeps
  it (cookie below); the browser's language is not consulted.
- Message catalogues live in `apps/web/i18n/locales/<locale>.json`; every
  catalogue carries the same keys.
- Locale is switchable from the footer menu at runtime; the choice is stored in
  a cookie (`wsb.locale`) and restored on the next visit, including SSR.
- Arabic-script locales (`ms-Arab`, `ar`) render right-to-left (`dir="rtl"`)
  and use the self-hosted Noto Naskh Arabic webfont; Latin locales stay
  left-to-right. The font is served from `/fonts` under the SIL OFL.
- Dates and the Hijri date follow the active locale's script: Arabic-script
  locales show Arabic-script month, weekday and Hijri names even though the
  source's Hijri value is Malay in Latin script.
- Arabic-script locales render numbers, dates and times with Arabic-Indic
  digits (٠١٢٣٤٥٦٧٨٩), not Latin digits.
- Prayer names are translated labels, not domain data: core provides
  `PrayerName`; the shell maps it to a message key.
- Dates/times are formatted by core for the active locale; the shell renders
  the display-ready values.

### Display

- The main section is centered horizontally and vertically.
- The main section shows, in order: the day name, the Masihi and Hijri dates
  side by side, then the prayer times.
- There is no title or tagline in the UI.
- From Subuh until the end of Zuhur show all eight entries in order, labelled
  (Imsak, Subuh, Syuruk, Dhuha, Zuhur, Asar, Maghrib, Isyak). From midnight
  until Subuh show the six later entries in order and put today's Imsak and
  Subuh at the bottom under the dashed divider. From Asar show Zuhur,
  Asar, Maghrib and Isyak, then the next day's Imsak and Subuh at the bottom,
  labelled with their normal names. The rows are always on screen:
  while loading or unavailable their times render as a muted placeholder, so
  opening the app never shows a blank sheet.
- From Maghrib until midnight the Hijri date shown is the next day's; the
  Masihi date is unchanged.
- The current entry (core's `progress.current`) leads: it is the big one on the
  summary and on Today's card, named "Now". The next entry and its countdown
  ("<duration> left", from `next.countdown`) follow right under it. Before the
  day's first entry nothing is running, so the next one leads alone.
- For the first 20 minutes after an entry (Imsak excepted) the lead also says how
  long ago it began as a localized duration ("<duration> passed", or "just
  started" in its first seconds). The countdown stays on screen beside it.
- With 15 minutes or less left the next entry's line is emphasised: accent
  colour on the summary, heavier type on Today's card.
- Entries moved to the bottom — the next day's Imsak and Subuh after Asar, or
  today's own before Subuh — follow the rest of the list without a divider.
- The day's data state is one status line directly under the dates, with a
  spinner while loading or revalidating.
- Durations under one minute render in seconds; from one minute up to the
  15-minute near-time threshold they render minutes and seconds, so the
  countdown ticks; beyond that they render whole minutes (and hours when
  non-zero).
- The highlight and duration update while the app is open, without a reload.
- The whole day page fits the viewport without scrolling, at any screen size.
  The prayer-times table scrolls inside its own area, never the page.
- On non-mobile screens (768px and wider) the prayer-times table and the graph
  use the full width of the screen; the daily view keeps its compact centred
  column.
- The daily view maximises the prayer text: the entries share the space left
  between the header and the controls, with their labels and times scaled to the
  available height, but each row stops growing at 4.75rem and the list centres
  in what is left, so six entries on a tall phone are not stretched to fill it.
  A row never drops below 2.75rem; a short screen scrolls the list, not the
  page. The list is as wide as the footer under it.
- Notched phones: the viewport covers the whole screen (`viewport-fit=cover`)
  and the deck, the page frame, the sticky page header, the floating menu and
  the sheets pad themselves with `--safe-top|right|bottom|left`, so nothing sits
  under the notch or the home bar.
- Browser zoom is allowed: the viewport never forbids user scaling, so a reader
  who needs larger text can pinch-zoom or use the browser's text size
  (WCAG 1.4.4). Double-tap zoom stays off (`touch-action: manipulation`) so a
  quick second tap on a control never zooms the page.
- When data is unavailable, show an empty/offline state; never a blank crash.

### Pages

- The home is a deck of three slides the reader swipes between: **Summary**,
  **Today** and **Weekly**, in that order, wrapping at both ends. Each slide is
  its own route, so analytics counts it as its own page:
  - `/` — the dashboard slide, the app's home and base URL;
  - `/today` — the daily page (the app's original home);
  - `/week` — the weekly table.
- The three slides are one page with three addresses. One layout
  (`layouts/home.vue`) owns the day's data, the slides and everything that stays
  still behind and around them: the backdrop, the top bar (basmalah, then page
  dots), the footer and the update prompt. Moving between slides remounts none of
  them. The slide shown first builds first; its neighbours build in an idle
  moment, or when a drag begins. Slides off screen are `inert`.
- `/` **is** the summary: it renders the dashboard directly, with no redirect,
  so the base URL is what a browser saves for Add to Home Screen and what the
  installed app launches. Swiping or tapping a dot to the summary returns to
  `/`. `/summary` is an old address and redirects to `/` (query kept). The
  slide last viewed is not remembered: the app always opens on the summary.
  Older addresses keep working: `/?view=month` and a bare `/?month=YYYY-MM`
  open `/prayer-times`, `/?view=day` opens `/today`, and `district` carries
  over.
- Installing: the page declares itself a standalone web app for iOS
  (`apple-mobile-web-app-capable`, `mobile-web-app-capable`, a title and a
  `black` status bar), and the manifest
  carries `id` and `scope` of `/` beside `start_url: /`, so Add to Home Screen
  on iOS or Android opens the app full screen, without browser chrome, on the
  summary.
- The page indicator sits in the top bar: one dot per slide, the current one a
  longer pill, marked and named for assistive tech. Tapping a dot opens that
  slide, and the pill stretches between two dots as a drag moves.
- A horizontal drag moves the deck with the finger, the next slide beside this
  one, and wraps at the ends. On release it turns if the slide came 35% of the
  way across or the finger flicked (0.35px per ms); otherwise it springs back. A
  new swipe may catch a slide that is still settling. In a right-to-left locale
  the next slide is on the left. Swipes that start on a control do not navigate,
  and a downward pull still reloads.
- The left and right arrow keys turn the deck to that side, except where the
  focused control uses them.
- Every slide keeps the district in the address (`district=<district>`, only
  when it is not the default), so the footer, the share button and the weekly
  table always agree.
- **Prayer times** is a page with a header nav: **Table** and **Graph**. They
  are two separate routes so analytics counts them apart:
  - `/prayer-times` — the monthly table;
  - `/prayer-times/graph` — the prayer-times graph.
- Both prayer-times routes load on first visit as their own route bundles; the
  home slides do not ship the table or the chart code.
- The menu has a **Prayer times** entry that opens `/prayer-times`; the weekly
  slide also links straight to it ("all prayer times"). Both pages link back
  to the home and to each other through the header nav.
- `/about`, `/changelog`, `/notifications`, `/important-dates`, `/help` and `/feedback`
  are plain pages reached from the footer menu, each linking back to the app.
- Every page outside the home deck (`/about`, `/changelog`, `/download`,
  `/important-dates`, `/missed-fasts`, `/my-zikir`, `/help`, `/your-data`,
  `/privacy`, `/notifications`, `/feedback`, `/tasbih`,
  `/quran-verse-challenge`, `/yasin-tahlil`, `/doa`, `/recitations`, `/prayer-times` and `/prayer-times/graph`) shares
  one header organism. Its top nav row holds a menu button and the basmalah;
  below it come the page title, an optional intro, and an optional row of tabs.
  The menu is the same everywhere and offers **Settings** (theme, palette, time
  format, hand mode, language), **Home**, every page the footer menu reaches and
  **Privacy**. Settings therefore live on every page, not only in the deck's
  footer. Home opens `/`, the summary, with the reader's saved district. The header is flat and solid — the page colour with a single bottom rule, no
  card, no pill and no blur — and sticks to the top of the page, with no gap
  above it. On `/yasin-tahlil`, `/doa/<id>` and a recitation being read only its nav row and tabs stick; the
  title is part of the text.
- The deck's top bar carries the basmalah, centred, and the page dots under it,
  with no back link (the deck is home) and no rule. It is drawn once, above the
  slides, and takes the wall's text colours on the summary and the theme's on the
  others.
- The summary is always full screen, its backdrop behind the top bar; there is no
  separate fullscreen state to enter or leave.
- The basmalah is centred in both navs, whatever the hand mode and writing
  direction do to the controls on either side of it. The nav row always spans
  the full header width, so the menu lands on the real edge even where the page
  centres its content.
- `/tasbih` fits one viewport without scrolling: the device is the only
  flexible block and shrinks to the space left between the header and the
  controls.
- **Hand mode** (`right` by default, `left`) moves the menu controls to that
  hand's side: page header menus and the dashboard's floating menu sit on the
  right for right-handed readers and on the left for left-handed ones. It is
  stored in a cookie and applied as `data-hand` on the document, so the first
  paint already has the menu on the chosen side. The basmalah's centring never
  moves with it.
- The basmalah (`بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ`) appears in both navs.
  It is scripture, not copy: the same Arabic text renders in every locale and
  is never translated or localized.
- The Supabase client exists only in the browser. Nothing needs it to render,
  and its realtime layer requires a native `WebSocket`, which server runtimes do
  not always provide; `supabaseClient()` therefore returns `null` while
  server-rendering.
- Netlify builds on Node 22, the first release with a native `WebSocket`, so a
  dependency that touches it during the build cannot fail the deploy.
- Every route path is English. Locale only changes labels, never the address.
- The address carries each page's selection, and is updated in place
  (`replace`, no history entry) as it changes. Defaults stay out of the
  address, so the pages stay clean and shareable:
  - `district=<district>` when it is not the default Brunei & Muara;
  - `month=YYYY-MM` on `/prayer-times` while it shows another Brunei month;
  - `range=month` on `/prayer-times/graph` when the graph is not annual, and
    `date=YYYY-MM-DD` when its period is not the current one.
- Opening a link restores the selection it names; unknown or malformed values
  fall back to the defaults instead of erroring.
- The old `/trend` address redirects to `/prayer-times/graph`, and an old
  `/?view=month&month=…` address redirects to `/prayer-times`, keeping the
  query, so existing links keep working.

### Home slides

- **One family.** The three slides share the same side margins, a start-aligned
  heading in the same place and the same type steps. Space and type carry them;
  nothing sits in a box except Today's card.
- **Summary (`/`)** is the dashboard, a calm view: the day heading (weekday, both
  dates, the reader's chosen district translated, the loading/offline status) at
  the top; the **current** entry as the hero (a small "Now" label, its name very
  large, then its time and, while fresh, how long ago it began); then the next
  entry on one plain line ("Next <entry> <time>" and its countdown); then the day
  strip. Before the day's first entry the next one is the hero, labelled "Next",
  and there is no second line.
- **Countdown to Ramadan.** From three months before Ramadan the summary's heading
  says how many days are left, in the accent colour on the district's line. On the
  eve it says Ramadan starts tomorrow, or may start tomorrow while the moon sighting
  is not recorded. The rest of the year, on a phone on its side, and with no known
  Hijri months, there is nothing.
- **Three to five pages.** The summary turns up and down too: page one is the
  dashboard, the last page is **Special days**, this month's important dates, and before it
  stands **Mosques**, the nearest one and what is on (see
  [`../mosques/spec.md`](../mosques/spec.md)). In
  Ramadan, and from three days before a day planned to repay a missed fast, the **fasting page** stands
  right after the dashboard while it has something to ask or show. From seven days before a
  sighting evening until the month starts, the **moon page** stands before Mosques (see
  [`../moon-sighting/spec.md`](../moon-sighting/spec.md)). The rules below for page
  two hold for each later page in turn. A swipe up, the
  wheel, the down arrow or Page Down opens page two; the opposite goes back. The
  pages loop: going on from the end of page two brings page one in from below, as
  often as the reader likes. The wheel and the keys loop backwards too; a downward
  pull on page one does not, because it reloads the app. The page follows
  the finger and always comes to rest on one of the two (native scroll snapping).
  Two page dots stand at the side, on the reading-end margin: the dots of the top
  bar, stacked, whose pill changes place halfway; tapping one opens its page. The
  band's light and the ticking seconds hold still while a page turns. A
  button at the foot, over the pattern band, names the next page and turns to
  it; on the last page it names page one. The top bar, the backdrop, the menu button and this button stay still. Both
  pages keep `/` as their address, and leaving the slide returns it to page one,
  so Home always opens on the prayer times.
- **The fasting page** asks one question, until it is answered. In Ramadan: did you
  fast today, answered Fasted or Missed, with the month so far under it and a link
  to log earlier days when some are not logged. On a planned day: did you fast today,
  naming the year it repays, answered Yes or No. The answer is confirmed in its place
  with **Undo**, and after No with a note that the day is free again; both go when the reader
  leaves the page or the app. From then on nothing is asked until the next day that
  asks, also after a reload or when it was answered on `/missed-fasts`. Repayments
  planned for the next three days are listed under it, or alone when there is no
  question; with neither the page is not there. When it comes or goes while Home is
  open, a reader on another page stays there and one on the fasting page returns to page one. The
  rules are in [`../fasting/spec.md`](../fasting/spec.md).
- **This month's dates** are headed by the Gregorian month, and hold every
  important date that touches it, in date order: also a run that began earlier
  or ends later. Dates already over, days off included, stay, muted. The rows are those of
  `/important-dates`, in the background's own text colours, and a link under them
  opens that page. A long month scrolls inside page two. The month follows
  Brunei's clock. Loading shows skeletons, a month without dates says so, offline
  the last known dates stay with a note, and with nothing cached the page says so
  and offers a retry.
- **Day strip.** Under the hero, on the marble, one stop per entry the
  daily list shows, from core's `dayStrip`: the same phase-aware entries in time
  order (before Subuh today's Imsak and Subuh come first; from Asar tomorrow's
  Imsak and Subuh end the strip). Each stop shows its name and time. The
  running stop is the strongest mark, the next one is ringed and the rest are
  small. A thin line joins the
  stops, filled up to the running one. The
  strip is an ordered list: each stop reads as its name and time, and the
  running and next stops carry their state for assistive tech. Times are at
  least 0.85rem and the strip is at most 40rem wide; while loading,
  times render as the muted placeholder. Between two stops the line keeps
  filling by the share of the running interval already gone (core's
  `elapsedShare`). It renders on every pattern, on the aurora
  and with the scene absent. The Today slide keeps the full list for readers
  who prefer the simpler look, and its district selector stays in the footer,
  within thumb reach. The slide is a surface for future additions;
  the simplified view leaves that room without adding them yet.
- **Summary backdrop.** It belongs to the deck, stands still behind the slides,
  and fades with a drag: full on the summary, gone on the others. Its light holds
  still while it is hidden or a slide is moving, and it is not built until the
  summary is on screen or near. The reader picks one of four patterns, the
  mosaic wall or the aurora. Each pattern is a quiet wall behind the words, down to 70% of the
  height (`TEXT_SHARE`), and a drawn **pattern band** below it.
- **The patterns.** Original drawings, studied from photographs, not copies:
  - **Woven cloth** (`tenunan`): Brunei kain tenunan, drawn stitch by stitch. Gold
    thread, tall lozenges, flowers and an air muleh border, on dark grey by dark and
    ivory by light. A few loose flowers stand beside the words, never under them.
  - **Star screen** (`lattice`): the twelve-spoke star screens of Balai Khazanah
    Islam. White stone by light; by dark, green bronze (never near black) with a
    warm lamp glowing through its holes. The screen shows again, faintly, as
    relief in the wall above.
  - **Ceiling fans** (`kipas`): the scalloped ceilings of Jame' Asr Hassanil
    Bolkiah Mosque, white with gold edges, under the faint ribs of its dome. The
    night blue of the dark version is this app's own.
  - **Zellige tiles** (`zellij`): the app's first tile wall, redrawn. True
    ten-point stars in terracotta, turquoise, cobalt, green and amber between
    white straps, under a wooden rail, with plaster above. The plaster and the
    rail's wood are the app's own photographs; by dark the plaster is deep clay,
    the glazes darken and the straps turn brass.
- **The mosaic** (`mosaic`) is a whole wall: a marble **mihrab panel** carries the
  text, an **air muleh** frieze runs under it, and a field of eight-point star
  mosaic fills the rest, all edged in gold. Light is ivory marble with turquoise
  and green; dark is deep teal marble with blue, green and ivory (never near
  black). One pure function, `mosaicLayout` (`background.ts`), places every part
  for the scene and its flat CSS version: the panel ends at 70% of the height; at
  1016px and wider the frieze also climbs both sides. Its maps come from
  `apps/web/scripts/mosaic/bake.py`. It has its own scene over the whole screen;
  its light dims as it crosses the panel. It is the heaviest look, about 1.1 MB.
- **Band drawing.** One script (`apps/web/scripts/patterns/`) draws each design
  once and makes every map from that drawing: light and dark colour, normal, and
  packed roughness/metalness (G/B), so they line up exactly. Tiles repeat
  sideways without a seam, a tile stands on the screen's centre line, and it is
  scaled to the band's height but never below 80%; a low band crops its foot
  (`patternTile` in `background.ts`, and the same rule in CSS).
- **Band loading.** The flat drawing paints first, as a CSS background,
  server-rendered with the saved choice. A WebGL scene of the same drawing, in the
  same place, is client-only and fades in over the band alone, never behind the
  words. The scene and Three.js are their own lazy chunk, never part of the
  first-paint bundle. Only the chosen design in the current theme loads:
  under 450 KB of textures for a pattern. Without WebGL 2, under `prefers-reduced-motion`, or on a
  thin connection (Data Saver on, or an effective type of 3g or slower), the flat
  drawing is the whole backdrop and no scene mounts. The scene mounts when the
  browser is idle after the first paint (`requestIdleCallback`, 2s at most).
- **Band light.** Physically based: gold is metal; stone, plaster and dyed thread
  are matte, so white stays white; the dark cloth glows just enough to keep its grey. Three sources. A small
  built-in room of soft light panels is what gold reflects; it is made in the
  browser, not downloaded. The sun or moon follows the day's own syuruk, asar,
  maghrib and subuh, never a fixed clock hour, on Brunei's clock (`bruneiNow`):
  the sun (`#ffe5b4`) arcs from syuruk to asar and holds until maghrib, the moon
  (`#a3c1ff`) arcs from maghrib to subuh and holds until syuruk.
  `DEFAULT_WALL_BOUNDS` stands in until the times load. And one travelling light
  glides slowly along the band by itself and comes to a finger or a mouse, going
  back to its path 1.8 seconds after the last move; the room turns with it.
  Nothing needs the device's motion permission. It draws at most 30 frames a
  second, and none while paused or while the browser tab is hidden. On a device
  that cannot keep up it draws fewer pixels, then rests, lit but still.
- **Backdrop choice.** The star screen is the default. The summary sheet itself
  (see **Summary menu**), not the settings inside its menu, offers
  **Background**: **Star screen**, **Woven cloth**, **Ceiling fans**, **Mosaic**,
  **Zellige tiles** or **Aurora** (soft colour orbs and a faint lattice over the
  theme's own colours), each with a small picture of itself in the current theme. The choice is stored in a cookie
  (`wsb.background`) and applied during SSR, so the first paint already uses the
  saved look; a saved `wall`, the photographed
  tile wall, reads as the zellige, and any other unknown value as the default.
  It is offered only on the summary slide, where it applies. Each pattern brings
  its own text colours for light and dark, at least 4.5:1. A decorative backdrop
  carries no information in any look.
- **Summary menu.** The dashboard never shows the deck footer. Instead a
  floating menu button sits on the hand-mode side and opens a **bottom sheet**
  over a dimmed card, at every width: it rises from the bottom edge, touches it,
  and covers the menu button. It has no close button, only a drag handle at its
  top. Below that it holds the background choice, the toggles, and lowest, under
  the thumb, the same footer the other slides use (district selector, share,
  settings). A swipe down, a tap on the handle, Escape or a tap outside closes
  the sheet and returns focus to the menu button; opening it moves focus into
  the sheet. The handle is a button named Close, for a screen reader. A short drag springs back, and a swipe that starts on scrolled
  content scrolls it first. A swipe on the sheet or its scrim never reloads the
  page or turns a slide. On a short screen the background choice and toggles
  scroll while the footer row stays put. Leaving the summary slide by swipe or
  dot closes it too. On a wide screen the sheet is centred, and its menu opens
  from the sheet's foot, over it, and scrolls inside the screen, so no setting
  is ever cut off. The button and the other slides' footer cross-fade in place
  as the deck moves.
- **Dark mode.** The sheet carries a one-tap **Dark mode** toggle for the app's
  light or dark theme, the same choice as in Settings.
- **Keep screen on.** The sheet carries a **keep screen on** toggle, offered
  only where the Screen Wake Lock API exists. Turning it on requests a screen
  wake lock so the phone does not sleep while the dashboard is on show;
  turning it off releases the lock. The choice is remembered across visits; the
  browser may drop the lock (for example when the tab is hidden), so it is
  re-requested when the page becomes visible again. A refused request leaves
  the preference stored and the UI quiet. The toggle carries `aria-pressed` and
  a single label; while on it is marked primary.
- **Today (`/today`)** opens with the day heading: the weekday, large and
  start-aligned, with both dates and the loading/offline status under it. Below
  it is the one strong card, in the solid accent colour: the current entry
  and its time, a bar for the share of its interval already gone, then the next
  entry with its time and countdown. The other entries of the day strip follow
  as a timeline in time order, without boxes or rules: passed ones dimmed, the
  next one marked and labelled, later ones plain. The entry leading the card is
  not repeated in the timeline. The data-source link closes the page.
- **Weekly (`/week`)** is a table of one Monday-first week, transposed: prayer
  entries down the y axis and the week's days across the x axis, so a whole
  week reads without scrolling sideways. It has no box and no rules. Today is one
  soft rounded column with its date in a solid accent circle; the current entry is
  a solid accent pill; past days are muted.
- Each day column's header carries the Hijri day of the month in brackets
  under the Masihi day, e.g. `22` over `(12)` (the full Hijri date is the
  tooltip). A line under the table names the Hijri month or months the week
  covers once each, with the year (`Hijri: Jamadilakhir – Rejab 1448`). The
  source's Hijri date is used, with the Umm al-Qura calendar as the fallback;
  Arabic-script locales show it in their own script and digits.
- The weekly slide's heading is its week, with quiet arrows after it that step
  one week at a time; the title itself returns to this week. A step never leaves the slide.
  **All prayer times** is a plain link under the table. Rows are capped at 3.5rem,
  and its text scales with the width up to 0.95rem, so a desktop column is not
  12px type.
- The slide header names the week it shows (for example `2 Nov – 8 Nov`).
  Weeks read through the Data port (`readMonth`), so a week spanning two
  months reads both; cached days paint first and missing ones leave `—`.
- Week highlighting follows the deck's clock: at Brunei midnight the open slide
  moves to the new week instead of highlighting yesterday, and the current
  entry is resolved by core so the weekly and daily slides always agree.
- A slow earlier week read never replaces a newer one; the slide keeps the
  latest request's data.

### Monthly table (`/prayer-times`)

- The page header shows the back link, the title and a **Table / Graph** nav;
  the current page is marked as current.
- The table shows one row per day of the selected Brunei month with the eight
  entry columns, so the whole month is visible at a glance.
- A month that contains today opens with today's row centred in the table, not
  scrolled to the 1st; once per month shown, so a revalidation never moves the
  reader's scroll. The header shows full entry names ("Syuruk", "Maghrib"),
  never an ellipsis.
- The month selector lives in the page footer — previous/next arrows around
  the month name — and is the only way to change the month. Tapping the month
  name returns to the current month and is only offered when another month is
  shown.
- The table has no month header of its own; the selector names the month.
- Swiping horizontally does not change the month and does not navigate away
  from the table.
- Consecutive calendar weeks (Monday-first) alternate a visible row background
  so each week reads as a band; today's highlight still wins.
- Today's row is highlighted and its current entry is marked, matching the
  daily view.
- The table scrolls vertically inside the viewport; its date column stays
  visible while scrolling. The date column shows the day number and the short
  weekday name and the Hijri day in brackets (`(12)`, the full Hijri date as
  tooltip); the month name is omitted because the month selector already shows
  it. A line above the table names the Hijri month or months the shown month
  covers, with the year (`Hijri: Jamadilakhir – Rejab 1448`).
- The month is read through the Data port (`readMonth`); the shell formats the
  display-ready values with core.
- With no data the table shows the unavailable state; cached days render
  offline and mark the table stale.

### Prayer times graph (`/prayer-times/graph`)

- The graph plots the prayer entries as a line graph: the x axis is the date
  and the y axis is the time of day, with a line per entry.
- The range defaults to **year**; the page's footer offers **month** and
  **year** and steps backwards/forwards through the range. There is no week
  range on the page.
- The selected period is named above the chart — the month and year
  (`October 2026`) or the year alone (`2026`) — so the reader never has to
  infer it from the axis. It sits outside the stepper so a narrow screen cannot
  squeeze it.
- The range and its anchor are reflected in the address (`range`, `date`) as
  described under **Pages**.
- By default every entry is plotted. While all are shown, tapping a chip shows
  that entry alone; otherwise a chip toggles that entry in or out. Removing the
  last shown entry restores the default (all entries). A shown chip is neutral
  with its colour dot; a hidden one is dashed, dimmed and hollow, so eight chips
  are not eight accent outlines. Chips are at least 2.25rem tall.
- Days with no data leave a gap in the line rather than a false point.
- Values more than 90 minutes from their entry's median are off-scale data
  errors (a time near midnight typed into the wrong field, say). The chart
  offers one **Hide off-scale** toggle, shown only while such values exist,
  with a count; it is off by default so the error stays visible, and when on it
  renders those points as gaps rather than guessing a replacement.
- The chart is read through the Data port (`readMonth`) and is stale when any
  day in the range is missing; the offline state renders cached days.
- The chart is decorative to assistive tech; a visually hidden table carries
  the same values, with off-scale points replaced by an em dash when hidden.

### Notifications

- The menu offers a device-notification toggle. Enabling it requests browser
  permission; the choice is stored on the device.
- When enabled, the app raises one notification 15 minutes before each prayer
  and one at the prayer time. `syuruk` never notifies.
- Each reminder occurs exactly once: a reminder already shown is not raised
  again while the clock is still on its second, across a reload, or after the
  data revalidates. Fired reminders are remembered on the device.
- Notification titles and bodies are localised; the prayer time shown is the
  entry time for the selected district.
- Notifications use the service worker where available so they work while the
  installed PWA is running in the background. True background delivery without
  the app running is out of scope until a push backend exists.
- The toggle reflects the browser permission state: unsupported and blocked are
  shown as disabled/labelled states.

### Tasbih

- `/tasbih` is a page with a digital tasbih for zikir: a device drawn as SVG
  with a seven-segment LCD readout.
- The readout shows the count zero-padded to four digits (0–9999); the count
  never goes below zero and stops at 9999.
- The main round key increments by one. A reset key returns the count to zero;
  a decrement key subtracts one. Both side keys do nothing at their limits.
- Resetting a non-zero count asks first, or with several limits asks where to go, so an accidental tap
  cannot wipe a running zikir; confirming resets to zero and cancelling leaves
  the count untouched.
- Tapping anywhere on the page also increments, except on the reset and
  decrement keys, on links and in the menu. Those two keys take taps at least 2.75rem wide, so a near
  miss does not count. Space/Enter do the same from the keyboard.
- Every increment, decrement, and reset requests a short device vibration where
  `navigator.vibrate` exists; other devices are unaffected, except that an iPhone
  ticks through a native switch (`specs/tasbih/spec.md`). An increment
  that rings is felt as three pulses instead.
- Free counts, zikir with limits and what rings are in [`../tasbih/spec.md`](../tasbih/spec.md).
  The chosen zikir is picked in a native select; `/my-zikir` is reached from beside it.
- The page offers the same device-notification switch as the menu: enabling it
  requests permission and turns on the shared `wsb.notifications` preference, so
  prayer reminders and tasbih share one choice. A blocked browser is labelled, not
  silently ignored.
- The counts are kept on the device, so a reload or a later visit resumes where the user
  left off; reset stores zero.
- The menu panel has a **Tasbih** entry that opens `/tasbih`; it closes the
  menu. The page links back to the app and is fully localized (Malay first).

### Downloads

- `/download` is a page listing the app for other platforms. Each platform is a
  card with its name, a short description, a status (available / coming soon)
  and a download action when available.
- The browser extension and the VS Code extension are available: each action
  downloads the artifact attached to the latest GitHub release (repository
  `lordsayur/wsb`), with its own install note.
- The TUI is available: its card shows the `curl … | sh` install command in a
  terminal block with a copy button, its action opens the latest GitHub
  release, and its install note offers `npx wsb-tui` as the no-install
  alternative, plus a screenshot of the real day/month/trend interfaces
  (`apps/web/public/tui-screenshot.png`). The screenshot opens full size on
  click in a modal dialog: Esc, the close button or a click on the backdrop
  dismiss it, and clicking the image toggles a 1:1 zoom at that point. Because a
  wide panorama cannot be pinched on every device, the enlarged view is also
  scrollable and drag-pannable, so a phone can read the whole image. The CLI is not a separate card —
  `wsb now`, `--json`, `--month` and piped output are part of the TUI shell.
  Raycast is listed as coming soon.
- The VS Code card also offers a "Get it on the Marketplace" action that opens
  the extension's VS Code Marketplace listing; the download action stays.
- The menu panel has a **Other platforms** entry that opens `/download`; it
  closes the menu.
- The page links back to the app, credits the MORA/KHEU source, and is fully
  localized (Malay first).

### Notifications page

- `/notifications` lists, newest first, a version notice for every app version
  newer than the one this device last acknowledged, and every active
  announcement. Each row shows its kind, title, body, date and, when it has
  one, a link.
- A version notice links to `/changelog`; the row's body is the newest change
  and the remaining changes follow as a list.
- Announcement text renders in the reader's locale, falling back to Malay and
  then to any locale that was written.
- Opening the page records a seen mark (`wsb.notificationsSeen`: the instant
  and the running version) so the unread dot clears on the next visit; the rows
  stay on screen for the current visit.
- A device with no seen mark counts only the running version as one new
  version, not the whole history, and counts every active announcement.
- An expired announcement is never shown and never counted.
- A failed announcement read shows the version notices only; the page never
  errors and never blocks.
- With nothing new the page shows an empty state, not an error.

### Special days page

- Readers see **Special days** wherever this list is named (Malay: Hari istimewa).
  The domain term stays *important date*, and so does the address.
- `/important-dates` lists core's important dates from today to the end of the
  calendar data, grouped by Gregorian month, soonest first. Dates already past
  this year sit in a closed "Earlier this year" section at the end.
- The next important date leads the page with the days left to it ("Today",
  "Tomorrow", "In 5 days").
- Each row shows the day or the run of days, the weekday, the name, the Hijri
  date, and only the tags that apply: public holiday, fasting recommended,
  fasting not allowed, school holiday, and **subject to moon sighting** while the
  date is tentative. A holiday whose days off differ from the date itself names
  them. A few rows carry one line of explanation.
- Tabs narrow the list to public holidays, Islamic dates or school holidays; the
  lead does not change. The choice is in the address (`show=`), default out.
- The Hijri months are read from the device cache first, then refreshed. Offline
  the last known list stays, with a note; with nothing cached the page says so and
  offers a retry.
- A note under the list credits the Taqwim and says official announcements win.

### Missed fasts page

- `/missed-fasts` is short to read: one large number, what is left to repay, over the
  days to the next Ramadan (not during one); then the planned days waiting for an answer, if any; then
  one of two tabs. **Plan** holds the calendar, the graph and the days chosen.
  **Missed**, the first, holds the missed count of each year, a way to add one and the
  archive. It opens on Plan, or on Missed with nothing recorded and
  from Home in Ramadan. The rules are in [`../fasting/spec.md`](../fasting/spec.md).
- Dates are written short on screen; assistive tech gets them, their year and their
  status in full. Warnings are always written out.
- The year to repay is chosen from those with a day still to plan, in core's order;
  the first comes chosen, and the next takes over once its days are all planned. A
  single year is plain text. Days that cannot be picked
  are disabled. Every day mark is an icon as well as a colour.
- The list of days shows the next three planned and any that needs another day; a
  button shows them all.
- The calendar marks the first day of the next Ramadan and can be paged to it. A
  line under it names that day, marked **Expected** while it is tentative (subject to moon
  sighting) or estimated.
- Under the calendar one graph shows **Subuh** and **Maghrib** from the 1st of this
  month to the end of the next Ramadan, which is shaded. Its axis leaves out the
  hours between the two, with a marked break (and a note for assistive tech), so a change of minutes
  shows, on the same scale for both. A small table names today's time and that of
  1 Ramadan for each. It uses the
  saved district, named above it. Where the times stop early a note says after
  which day. It never holds up or blocks planning.
- A year whose dates can be marked shows its total and opens, one year at a time, to a
  calendar of that Ramadan, each day with its Masihi date, where a tap marks a day missed and another clears it, and
  to the number of missed days without a date. Any other year has its number in the row.
- During Ramadan its year is listed, before anything is recorded too, and is open.
- Adding a year starts it at one missed fast, or at none and open when its dates can
  be marked.
- A repaid year offers **Archive**. Archived years leave the list, and their days
  leave the list of days; they wait in a closed section under it, each with
  **Restore**. The calendar keeps their days marked.
- The page says where everything is saved: on this device only, or also in the
  reader's connected cloud, with the sync status in the header. It says when it could not
  be saved.
- With nothing recorded it asks for the first year; later the choice of year is
  folded behind **Add year**.

### Guides

- Each module with controls that are easy to miss has a short guide of its own: Home,
  Missed fasts, the monthly table, the graph, Special days, Moon sighting, Eclipses, Tasbih, My zikir, the Quran verse
  challenge and Your data. There is no tour of the whole app. The steps are listed in
  `apps/web/app/utils/guides.ts`, their sentences in the catalogues.
- A step dims the page, lights one real control and says in one sentence what it is
  for. **Back** and **Next** move, **Skip** ends it and the last step has **Done**. The left and
  right arrows move in reading direction and Escape skips. A tap on the dimmed page does nothing, and the
  page's own keys and swipes rest until the guide ends.
- It starts by itself the first time its module is ready to use, once. Skipping, finishing and leaving all
  count as seen, which is kept on this device only. It does not start by itself over an open menu
  or dialog, on a link to one place on the page, or where the device keeps nothing.
- A control added to a page after its guide shipped is a step marked as new. Who saw the
  guide before is shown that step alone, once, labelled **New**.
- News of a new feature is told the same way on Home, once, to anyone who saw Home's
  guide before: the menu is lit, one sentence says what is new, and **Show me** opens its page.
  Who has already seen the feature's own guide or new step is not told again. After
  **Show me**, news not reached yet waits for the next visit to Home; skipping or finishing
  ends it all.
- A first visit gets the full guides and no news. New steps wait while the update notice is
  shown, and one whose control is not on screen stays unseen. The full guide holds them too.
- The **?** in the page header starts it again; on Home that is **Show guide** in the menu.
- A step whose control is not on screen is left out. A guide may open another tab of its page and
  returns to the reader's own; it never changes what the reader saved.
- The install banner waits while a guide runs. Leaving the page closes the guide.
- A link with `?guide=<id>` starts that page's guide once the page is ready, seen or
  not, and then drops out of the address. Any other value does nothing.
- The library, `driver.js`, loads only when a guide starts, and works offline.

### Help page

- `/help` lists every guide with its page's name, icon and one line on what it covers.
  Choosing one opens the page and starts its guide, as often as the reader likes.
- It ends with a link to `/feedback`.

### Your data page

- `/your-data` shows what the mini apps keep on the device and saves or restores a
  backup, and connects the reader's own cloud, as in
  [`../personal-data/spec.md`](../personal-data/spec.md). It is reached from
  every menu and from Missed fasts. Once a cloud is connected, sync comes first.

### About page

- `/about` shows the running app version from the bundled changelog, marked
  **beta** while the version carries a prerelease suffix, and states the
  version the stable release will become.
- It links to the changelog and the privacy page and credits the data source, once.
  What the menu already offers is not repeated.
- No component hard-codes a version string.

### Changelog page

- `/changelog` renders every bundled changelog entry, newest first, with its
  version, localized date and changes, and marks the entry for the running
  version.

### Footer

- The footer shows the district selector on the left, filling the available
  width, a share button, and a menu button on the right. All three are aligned
  on one row and share the same height.
- The district selector is an inline radio group: one segmented button per
  district, with the current district highlighted. Segments are sized by their
  label, so "Brunei dan Muara" stays on one line. Left/Right arrows move
  between the options. It has no visible group label; its accessible name
  carries the "District" label instead.
- The menu button opens a panel with **Settings**, **Prayer times**,
  **Special days**, **Missed fasts**, **Mosques**, **Notifications**, **Tasbih**, **Yasin and
  tahlil**, **Selected doa**, **Recitations**, **Quran verse challenge**, **Other platforms**, **Your data**, **Help** and
  **About**; it closes on Escape, on a tap outside it, or after choosing an
  action. Below 40rem (a phone) the menu, in the footer and in the page header
  alike, is a **bottom sheet**: it rises from the bottom edge over a dimmed
  scrim, spans the width, rounds its top corners, pads the home bar, and gives
  every item at least 2.75rem of height. From 40rem it is a popover beside its
  button.
- **Notifications** opens `/notifications` and carries a dot while something is
  unread, with a screen-reader label saying so.
- **About** opens `/about`; **Feedback** opens `/feedback` with the
  current page as `?from=`.
- Settings is a second panel reached from the menu, with a back entry. It
  contains the theme controls, the time-format choice, the language selector,
  the notification toggle, and the "reload data" and "reload app" actions.
  Escape returns to the menu, then closes.
- "Reload data" refetches the day from the source.
- "Reload app" reloads the page.
- Icons come from Nuxt Icon (`@nuxt/icon`, Lucide set): the menu, share,
  steppers, theme modes, notifications, downloads, and reload actions all use
  them, marked decorative when a text label is present.

### Time format

- Times render in 24-hour form by default; settings offer **24-hour** and
  **12-hour** choices, the latter showing an AM/PM marker.
- The chosen format applies everywhere times are shown or shared: the prayer
  rows, share text, and notifications.
- The choice survives a reload through a cookie (`wsb.timeFormat`) and is
  applied during SSR.
- Formatting stays in core (`formatTime` takes a `TimeFormat`); the shell only
  supplies the choice.

### Theme

- The app has two colour modes: **dark** (default) and **light**. The menu
  contains a mode toggle showing both options with the active one pressed.
- The default primary colour is yellow. The menu offers a set of preset
  palettes plus a custom palette chosen with a colour input; choosing a custom
  colour selects the custom palette automatically.
- The primary colour drives surfaces, borders, accents and the current-entry
  highlight through CSS custom properties; no component hard-codes a palette
  colour.
- The mode, palette id, and custom colour survive a reload, stored in cookies
  (`wsb.theme`, `wsb.palette`, `wsb.palette.custom`), and are applied during
  SSR so there is no flash of the wrong theme.
- The browser `theme-color` follows the active primary colour.
- Theme controls are labelled via translation keys; palette names are
  translation keys.
- The app's light/dark theme also picks the summary wall's materials (see
  **Wall themes**); the time of day only moves and warms its light.

### Data source

- Prayer times come from Supabase through the Data port; the device cache is
  read first (offline first). MORA is imported into Supabase monthly by hand and
  is never read by the app at runtime.
- With no Supabase configuration the app shows the unavailable state.
- A small, muted link to the MORA/KHEU Brunei home page sits at the top of the
  page, centred, labelled via translation keys.

### Admin pages

- The admin surface is split into eight separate, non-indexed pages, none
  linked from the app UI:
  - `/admin` — prayer times, the default page.
  - `/admin/moon-sighting` — record moon sightings.
  - `/admin/analytics` — the analytics dashboard.
  - `/admin/settings` — appearance, time format and language preferences.
  - `/admin/notifications` — publish and delete announcements.
  - `/admin/mosques` — mosques and their activities (see
    [`../mosques/spec.md`](../mosques/spec.md)).
  - `/admin/recitations` — the texts of Yasin, tahlil and the doa (see
    [`../yasin-tahlil/spec.md`](../yasin-tahlil/spec.md#editing)).
  - `/admin/menu` — which mini apps the menu offers.
- A mosque editor, a main one too, is offered only `/admin/mosques` and `/admin/settings`. Any
  other page shows them nothing and leads to `/admin/mosques`, and the function refuses them.
- All pages share one shell (`layouts/admin.vue`): a left menu listing every
  admin page (prayer times, moon sighting, mosques, recitations, menu, analytics, settings, notifications)
  plus a link
  back to the app, and the signed-in account's email with **Sign out** at the
  top right. The menu marks the current page and gains an entry per new admin
  page without touching the pages themselves.
- The shell is the only scrolling container: the document itself does not
  scroll, so long tables scroll inside the content area rather than moving the
  menu and account. At narrow widths the left menu becomes a horizontal bar.
- Signed out, every page offers **Sign in with Google** (Supabase Auth) and
  nothing else. The OAuth redirect returns to the page that started it.
- Authorization belongs to the `admin` Edge Function (Data context): a
  signed-in account whose email is not in `admin_allowlist` sees a
  "not authorized" state, no menu and no data, unless it is a mosque editor.
- All strings are translation keys, including result messages and all entry
  names.

### Admin prayer times

- An authorized admin picks a month, imports that Brunei month from MORA, and
  sees the month as a table with **one row per day**: the date, the Hijri date,
  and one editable time cell per stored entry (Imsak, Subuh, Syuruk, Dhuha,
  Zuhur, Asar, Maghrib, Isyak).
- Stored data is the Brunei & Muara base times; the district is not shown and
  not editable. Other districts stay a frontend offset in core.
- Cell edits are staged locally: changing a time marks the cell as pending and
  shows a count of unsaved changes. Nothing is written until the admin presses
  **Save**, which upserts every staged entry in one request; **Discard** clears
  the staged edits without writing. A blank cell drops its staged edit.
- Every import, list and update goes through the `admin` function; the shell
  never writes to Supabase directly and never holds a service-role key.

### Admin moon sighting

- `/admin/moon-sighting` lists each coming month subject to sighting (Ramadan,
  Syawal, Zulhijjah), and one that started in the last 30 days so a wrong answer
  can be put right.
- Each names the evening the crescent is looked for and offers **Moon seen** and
  **Not seen**, each stating the first day it leads to. The recorded answer is
  marked, and **Clear answer** returns to the published date.
- The buttons are disabled before that evening's date, with the date they open.
- An answer changes dates for every reader, so it asks for confirmation first. The
  `admin` function decides; the page shows the calendar it returns.

### Admin menu

- `/admin/menu` has a switch for each mini app: prayer times, special days, missed fasts,
  mosques, moon sighting, eclipses, tasbih, Yasin and tahlil, selected doa, recitations and the Quran verse challenge. A switch saves
  at once; when that fails it goes back and says so. Admins only.
- A hidden mini app is in neither menu, its guides are not on `/help`, and news of it is not
  told, nor counted as seen, until it is back. Its pages still open by address, and links
  inside other pages stay. Everything else on the menu cannot be hidden.
- The app reads the list once per visit, after its first paint, and keeps it on the device for
  the next visit and for offline. Without a list, or with a broken one, all are shown.

### Admin analytics

- `/admin/analytics` shows totals and previous-period change, a daily views
  series, top pages and event counts, and locale/device/referrer splits, over
  7, 30 or 90 days.
- The page reads production rows by default through the `analytics_stats` RPC;
  a toggle includes preview and development rows. A signed-in non-allowlisted
  account gets no data even if it calls the RPC directly.
- With no rows the page shows an empty state, not an error.

### Admin settings

- `/admin/settings` reaches the reader's own display preferences from the
  admin shell: the theme controls (mode, palette, custom colour), the time
  format, and the language selector. It sits behind the same Google sign-in
  gate as the other admin pages, so its content appears only for an allowlisted
  admin.
- The controls write the same cookies as the app footer's Settings panel, so a
  change here is a change in the app too. There is no second copy of the
  settings state.
- Notifications, reload data, reload app and privacy stay app-level actions in
  the footer's Settings panel; the admin page shows preferences only.

### Analytics

- The web shell records one `pageview` per route change, client-side only; SSR
  records nothing and the server never sees a visitor.
- A dev build always tags its events `development`, whatever the configured
  environment says, so a test build can never pass for production traffic.
- The plugin is a no-op when the environment is `development` (which a dev
  build always is) or when the Supabase URL or anon key is missing.
- A deliberate local test opts in with `NUXT_PUBLIC_ANALYTICS_DEV=1`.
- Only allowlisted `props` are sent: `month` for `/prayer-times`, `range` for
  `/prayer-times/graph` (`month` or `year`), `district` when it is not the
  default. Unknown query keys are dropped and the path is sent without its
  query string. The table and the graph are separate paths, so each view is
  counted on its own.
- `/admin` is never recorded: the client skips it and the database rejects it.
- No cookie, IP address, account id, user agent or full URL is collected. The
  session id lives in `sessionStorage` and dies with the tab.
- A failed send is dropped; nothing is queued or retried. The request uses
  `keepalive` so a page unload does not lose it.
- `/privacy` is a localized page linked from the footer menu (Settings) that
  states what is collected, what is not, and the 90-day retention. It names the cloud a
  reader can sync through, what is kept there, and how to stop or delete it. It says that
  the map service sees the reader's IP address and the area looked at.
- The footer's Settings panel ends with the privacy entry, after the reload
  actions, behind a divider.

### Share

- The share button sits between the district selector and the menu button,
  squeezed into the same footer row.
- A tap (or Enter, Space, ArrowDown) opens a small menu offering **image**,
  **formatted** text or **raw** text. A tap elsewhere or Escape closes it.
- A text choice copies the plain-text summary and confirms the copy to the user
  (localized, announced via a live region).
- **Image** is a 1080×1350 PNG made on the device, handed to the system share
  sheet. Where files cannot be shared it is downloaded and the status says so;
  closing the sheet says nothing. It is drawn as the menu opens; its code and
  drawings load then, never with the prayer times.
- The image holds the basmalah, day name, Hijri and Masihi dates, the eight
  Brunei & Muara base times (Imsak, Subuh and Maghrib in the accent), the
  district adjustment note and the app address, in the reader's language, time
  format and writing direction. It is the whole day's timetable, so its Hijri
  date is that day's own and does not move on at Maghrib.
- It stands on the reader's chosen Home design in the current theme, in that
  design's ink: the flat wall and pattern band, not the lit 3D scene. Mosaic and
  aurora are simplified. A drawing that cannot load leaves the wall plain.
- The summary includes the day name, both the Masihi and Hijri dates (each on
  its own line), the eight Brunei & Muara base times, and the district adjustment
  note ("add 1 minute for Tutong, 3 minutes for Belait").
- The title names the app only; the district appears once, on its own line.
- Formatted text separates the sections with blank lines; raw text is a dense
  single block with `|`-separated dates and no blank lines.
- The times always use the Brunei & Muara base entries, regardless of the
  selected district.
- The app's own URL always closes the summary.
- The URL is the running origin at click time, never hard-coded, so dev
  (routeup) and production (Netlify) each share their own address.

### Link previews

- Every page carries localized Open Graph and Twitter `summary_large_image`
  metadata so a pasted link previews as a rich card.
- All metadata URLs (canonical, `og:url`, image) derive from the request origin;
  none are hard-coded, so previews work on routeup, Netlify, and any deployment.
- The preview image is a static 1200×630 PNG (`/og-image.png`) matching the app's
  palette, with localized alt text.
- `og:locale` follows the active locale (`ms_BN`, else `en_US`).
- Canonical and `og:url` name the current route, not the site root, so each
  home slide previews and canonicalises as itself even though `/` redirects.

### District selection

- The district selector lives in the footer.
- When the user picks a district, call core to persist it and re-render.
- The selection is stored on the device and restored on the next visit.
- The displayed times always reflect the current selection.
- Brunei & Muara covers Temburong; a legacy Temburong selection renders the
  Brunei & Muara times.
- **District prompt.** When the reader's position is known (specs/mosques/spec.md,
  Position) and is in another district than the selected one, Home asks in a banner
  whether to change. It never asks for the position and never changes by itself.
  - **Change** selects that district as the selector does.
  - **Not now** is remembered on the device for that district, until another district is
    selected. Selecting one on Home while elsewhere counts as "Not now" for where they are.
  - One banner at a time: it waits for a guide, the update and the install prompt.

### Offline

- When offline with cached data, render normally.
- When offline with no cache, render the empty state gracefully.
- The app ships as an installable PWA (manifest, icons, standalone display,
  app-shell precache) so it loads without a network after the first visit.
- Pages are server-rendered, so no page HTML exists to precache. The build
  therefore prerenders one client-only **app shell** (`/__shell`, `ssr: false`)
  and precaches it with the bundles. The service worker answers every page
  navigation from the network first; when the network fails or takes more than
  4 seconds, it serves the shell instead, and the app boots on the address the
  reader asked for and renders that route from the device cache. This holds for
  every route, visited or not, and for a cold start of the installed app.
  `/api/*` is never answered by the shell.
- Lazily loaded static assets — the patterns' and the mosaic's drawings and the Quran juz files — are
  cached on first use (cache first), so a slide or a juz the reader has already
  opened works offline too.
- **Coming from the old app.** Until 4.0.0 another app lived at this address and
  kept itself on the device with its own worker, `/service-worker.js`. That address
  now serves a worker that deletes the old copy, removes itself and reloads the
  page, so a returning reader, installed or not, lands on this app without doing
  anything. The district they had chosen there is kept. The file stays for good.

### First paint

- Offline first means cached times paint immediately on open: no full-page
  loading state when the device already has data.
- While cached data revalidates against the source, show a small inline
  updating hint beside the data; never hide the times or the header.
- The full loading state appears only when there is genuinely no cached data to
  show. A failed revalidation keeps the cached data on screen.
- The prayer-times table and graph follow the same rule using their cached
  month.

### Updates

- The service worker registers in `prompt` mode: a new build never takes over
  silently while the app is open.
- When a new service worker is waiting, show a visible, accessible update
  prompt ("reload" / "later"), localized via translation keys.
- Reload activates the waiting worker and reloads the page.
- Dismissing hides the prompt for the current session without forcing a reload.
- The browser checks for updates periodically (hourly) while the app is open.

### Install

- A visitor who arrives in the browser is prompted to install the app as a PWA.
- Where the browser can install natively (`beforeinstallprompt`), the prompt's
  action triggers the browser's own install dialog.
- Where it cannot prompt natively (iOS Safari), the action opens localized
  add-to-home-screen steps instead.
- The prompt never shows once the app runs installed. That is read from the
  page itself — `display-mode` standalone/fullscreen/minimal-ui, or iOS's
  `navigator.standalone` — not from the stored dismissal, because an iOS
  home-screen app has its own storage and would otherwise nag on first open.
  It also never competes with the update prompt: a waiting update wins the bottom of
  the screen.
- Dismissing the prompt remembers the choice on the device, and the prompt does
  not return on later visits.
- An "install app" entry stays in both menus (the deck footer's menu and every
  other page's header menu) while the app is not installed, so a reader who
  dismissed the prompt can install later.
- Every string is a translation key in all four locales.

### Pull to refresh

- Pulling down from the top on a touch device shows a resisted pull indicator
  ("pull down to reload" → "reloading…") and reloads the app past the
  threshold.
- The gesture is ignored on form controls, links and buttons, and the
  indicator is hidden when idle. A touch that is already scrolling the page never
  becomes a pull, and page two of Home goes back to page one first.

### Design system

- `app/assets/css/theme.css` is the one source of visual values. Components
  read its tokens and never carry a raw value for them: radius
  (`--radius-sm|md|lg|xl|pill`), spacing (`--space-1`..`--space-6`), type
  (`--text-xs`..`--text-xl`, `--text-hero`), page measures (`--measure-reading`,
  `--measure-wide`, `--measure-deck`), and the semantic colours `--danger`,
  `--danger-fg`, `--success` and `--surface-alt`, each defined per colour mode.
- A custom property a component reads must be declared somewhere; an undeclared
  one silently falls back and is a bug.
- `PageShell` (atom) is the page frame for every static page: one `main` with a
  `reading` (default) or `wide` measure. Pages do not hand-roll it.
- `Banner` (molecule) is the fixed bottom banner; the update and install prompts
  wrap it, and `raised` lifts it above the deck's floating menu.
- `.visually-hidden`, `.spinner` and `@keyframes spin` are global utilities.
- Required copy (labels, messages) is a required prop, so a forgotten string is
  a type error rather than English leaking into a Malay UI.
- Surfaces that mimic a physical object keep fixed colours: the pattern band and
  its wall, the tasbih device and LCD, and near-black image-viewer scrims.
  The UI slop gate (`specs/testing/spec.md`) exempts them with `slop-ok:`.
- No glass blur on floating chrome or on the sticky header. The page background
  is a flat `--bg`: there is no decorative glow behind it.
- **Page colour.** `--bg` is the wall colour of the backdrop chosen for Home, without its
  pattern, in the current theme (`pageColour`, `background.ts`), so leaving Home changes the
  page and not the mood. It is in the server's markup. Surfaces, borders and muted text are
  mixed from it, and text stays at 4.5:1 or better in every look and palette. The aurora has no
  wall: its page is the theme's own with a little of the accent.
- Further tokens in `theme.css`: safe-area insets (`--safe-top|right|bottom|left`),
  motion (`--dur-fast`, `--dur-base`, `--ease-out`), stacking
  (`--z-header|popover|banner|fab|sheet`) and elevation (`--elev-1`, `--shadow`).
  `prefers-reduced-motion` shortens every transition and animation globally.
- `--accent-text` is the accent used as text: the accent itself in dark mode,
  darkened towards `--fg` in light mode. `--primary` is for fills and borders,
  never for text on a surface.
- `.skeleton` is the one loading placeholder block; a table loads as skeleton
  rows of its own row height, with the loading text kept for assistive tech.
- Touch targets: page dots and banner actions are 2.75rem; step buttons, chips and menu items are at least 2.25rem; the
  sheet's items 2.75rem.
- The basmalah has its own `Basmalah` font face, the Naskh Regular subset to
  its glyphs (about 9 KB), so Malay and English readers never download the full
  81 KB face; the Arabic-script locales load the full face for the rest of
  their text.
- From 768px the deck keeps a centred `--measure-deck` column with larger
  padding and a taller `--control-h`; the summary stays full-bleed at every
  width. The slides stay stacked; side-by-side slides are out of scope.
- The current entry's accent bar is one logical `border-inline-start`, so it
  needs no right-to-left override.

### Motion

- Motion explains a change: where a slide came from, what opened, what was
  counted. It is never decoration on its own.
- Movement uses `transform` and `opacity`, with the duration tokens
  (`--dur-fast` for state, `--dur-base` for surfaces, `--dur-slow` for slides
  and progress) and `--ease-out`. The page dot's pill is the one exception.
- Only four things loop: the band's travelling light (and the aurora), spinners, skeletons,
  and the next stop's ring in the last 15 minutes before it.
- The home deck moves by hand, not by View Transition: the slides follow the
  finger 1:1 and settle on a spring with no bounce in under half a second, while
  the backdrop, top bar and footer stay put and fade.
- The first slide of a visit brings its blocks up one after another, once.
- Every other page change cross-fades through the browser's View Transitions. A
  browser without them swaps at once.
- Menus, the summary sheet, scrims, the share menu and banners share the `sheet`, `pop`
  and `fade` transitions in `theme.css`; they leave faster than they arrive, and
  a leaving surface takes no taps.
- When the current entry changes, the summary's hero name swaps in place. The 3D
  wall fades in over its CSS bands once its base textures have loaded.
- Every tasbih count presses the main key, whichever way it was counted; a
  milestone adds one ring.
- Under `prefers-reduced-motion` none of this moves: page changes are instant and
  every animation and transition ends at once.

### Components (atomic design)

- Atoms/molecules are pure and prop-driven (prayer name, time text, district
  chip, icon; prayer row; district selector).
- Organisms compose them (prayer-time list, header/settings).
- Templates are layouts with slots, no data.
- Pages wire a template to core state.
- Every atom, molecule and organism ships with Storybook stories covering
  default, loading, error and edge values. Stories double as tests via `play`
  functions run headless in CI.
- The wall's stories (`HomeBackdrop`) opt into the real client-only slot
  (`parameters.clientOnly`), so the Three.js scene mounts in the browser test
  instead of only its CSS fallback. `WallMorning` and `WallNight` pin the
  scene's light with a fixed `hour`, so the sun and moon looks are identical on
  every run.

### Keyboard

- The app is usable without a pointer: every control is a native button, link,
  select or input, in DOM order, with a visible focus ring.
- A skip link is the first focus stop and moves focus to the main content.
- The prayer-times page nav is one tab stop: arrow keys move between entries,
  Home/End jump to the ends, and the current entry is marked.
- Menu, share menu and chart legend behave the same way: one tab stop, arrow
  keys walk the items, Home/End jump, Escape closes and returns focus to the
  trigger.
- The monthly table's scroll area is focusable so keyboard users can scroll it;
  it carries an accessible label.
- Focus never moves without a user action; closing a panel returns focus to the
  control that opened it.
- Shortcut keys never fire while focus is in a text field or over a menu.

## Invariants

- No domain rule is implemented in the shell. If a rule appears here, move it to
  core.
- No Supabase/vendor import in the shell; it talks to the Data port.
- Every user-facing string is a translation key. A hard-coded visible string is
  a bug.
- English is the default locale; every key exists in `en` and `ms` before it ships.
- A component without stories is unfinished.

## Acceptance criteria

- [ ] While a finger drags, the slide and its neighbour follow it and the backdrop
      and top bar stay still; a short slow drag springs back, a flick turns, and
      a second swipe counts while the first is settling.
- [ ] A dot tap and the arrow keys use the same movement; reduced motion swaps at
      once. Nothing in a slide off screen can take focus.
- [ ] Moving between slides does not rebuild the wall.
- [ ] Each page dot is a 44px target with a visible focus ring.
- [ ] A tap outside the summary sheet closes it and returns focus to its button.
- [ ] The summary sheet touches the bottom edge, with the district selector and
      menu button lowest in it, and shows no close button.
- [ ] A swipe down on the summary sheet closes it; a short drag springs back.
- [ ] A tap on the scrim closes the page menu's sheet.
- [ ] Accent-coloured text reaches 4.5:1 on its surface in both themes for the
      default palette.
- [ ] The weekly and monthly tables load as skeleton rows, and assistive tech
      still hears the loading text.
- [ ] The day strip's line moves on between stops as the interval passes.
- [ ] Every tasbih count presses the main key.
- [ ] Loading renders the eight named entries for the default district with
      placeholder times, Imsak and Dhuha included.
- [ ] From Asar the list shows the four remaining prayers plus tomorrow's Imsak
      and Subuh.
- [ ] From Maghrib the Hijri date is tomorrow's.
- [ ] The day name is shown above the Masihi and Hijri dates.
- [ ] The Masihi and Hijri dates render side by side.
- [ ] The main section is centered and has no title or tagline.
- [ ] The footer has the district selector, share button, and menu button.
- [ ] A text choice copies Brunei & Muara times, both dates, the district note, and the
      app URL.
- [ ] Share confirms the copy to the user.
- [ ] Tapping share offers image, formatted and raw text.
- [ ] Image shares a PNG of the day's times on the chosen Home design and theme,
      or downloads it where files cannot be shared.
- [ ] Pulling down past the threshold reloads the app.
- [ ] `/` renders the summary directly (no redirect) and the app always opens
      on it; `/summary` redirects to `/`; swiping or tapping to the summary
      shows `/` in the address bar.
- [ ] The page head carries the iOS standalone meta tags and the manifest has
      `id`, `scope` and `start_url` of `/`, so Add to Home Screen from `/`
      installs a full-screen app.
- [ ] A horizontal swipe moves to the next/previous slide and wraps at both
      ends; swiping over the district selector does not navigate.
- [ ] `/`, `/today` and `/week` are separate addresses, so analytics
      records three separate pages.
- [ ] The summary's hero is the current entry with its time; the next entry and
      its countdown sit on a line under it. Before the day's first entry the
      next one is the hero.
- [ ] The summary's day strip lists the daily list's entries in time order:
      before Subuh today's Imsak and Subuh come first, and from Asar tomorrow's
      Imsak and Subuh end it. Passed, running and next stops are marked, and
      the strip reads as an ordered list of names and times.
- [ ] The summary backdrop defaults to the star screen: the text sits on a quiet
      wall that ends at 70% of the height, over the pattern band.
- [ ] The chosen pattern paints as a flat drawing, in the current theme, before any
      scene loads, and stays when the scene never comes.
- [ ] The scene mounts only on the client, never enters the first-paint bundle,
      and does not mount without WebGL 2 or under `prefers-reduced-motion`.
- [ ] The app's theme picks the drawing's colours and the text colours; the day's
      own prayer times decide sun or moon, whatever the theme.
- [ ] The travelling light moves by itself and follows a finger or a mouse, with
      no motion permission, and draws no frame while the band is paused.
- [ ] The text keeps at least 4.5:1 on every pattern, in both themes.
- [ ] The day strip clears the band without scrolling from 320×568 up.
- [ ] Swiping up on the summary, the wheel, the down arrow, Page Down and the foot
      button each open this month's special days; the opposite returns.
- [ ] The countdown to Ramadan shows only in the three months before it, and the day
      strip still clears the band at 320×568 with it.
- [ ] The side dots mark the page on show, open a page on a tap
      and never cover a word.
- [ ] A flick turns the page every time, also with the lit band on show and while a
      countdown ticks in seconds.
- [ ] Going on past the end of page two lands on page one, again and again, with no
      visible jump. The up arrow or the wheel on page one opens page two, and a
      downward pull there still reloads.
- [ ] While today's fast is not answered, and in the three days before a planned day, the summary has three pages, on other days two;
      swipes, the wheel, the keys, the dots and the loop work the same with both.
- [ ] Each guide starts once by itself, again from its button, and leaves saved data as it was.
- [ ] Who saw a guide before is shown only its new steps, and Home's news, each once;
      a first visit is shown no news.
- [ ] Every guide starts from `/help`, also when seen; a reload does not start it again
      and Back returns to `/help`.
- [ ] With the keyboard alone a guide can be read, left and finished, and focus returns to
      where it was.
- [ ] Once answered, today's question is gone from Home for good; Undo brings it back
      as it was.
- [ ] A day logged on Home shows in that year's count on `/missed-fasts`.
- [ ] The Subuh and Maghrib graph matches `/prayer-times` for the same day and district.
- [ ] Missed fasts, plans and logs survive a reload and are sent nowhere.
- [ ] A flick through a long month stops at its end before it goes on to page one.
- [ ] Page two lists every important date touching the current Brunei month, the
      ones already over muted, and links to `/important-dates`.
- [ ] A sideways swipe on page two still turns the slide, a downward pull there
      goes back to page one instead of reloading, and the slide is on page one
      again when the reader comes back to it.
- [ ] Page two's words end above the pattern band and keep at least 4.5:1 on every
      background, in both themes.
- [ ] The summary shows the reader's chosen district, translated, near the
      weekday and date.
- [ ] The basmalah then the page dots sit in the same place on every slide, and
      the summary is always full screen.
- [ ] Today's card leads with the current entry and names the next one with its
      countdown; the timeline leaves the current one out; the slide closes with the data-source
      link.
- [ ] The sheet itself shows **Background**, one tap from Home
      (Star screen / Woven cloth / Ceiling fans / Mosaic / Zellige tiles / Aurora),
      default Star screen,
      and the choice survives a reload with the first paint already using it.
- [ ] The background choice appears only in the summary sheet, not on the other
      slides' footers.
- [ ] The weekly table puts the eight entries down the y axis and seven days
      across the x axis, marks today's column, and names its week.
- [ ] The weekly header shows each day's Hijri day in brackets, and a line under
      the table names the Hijri month(s) of the week.
- [ ] The monthly table's date column shows each day's Hijri day in brackets,
      and a line above the table names the Hijri month(s) of the month.
- [ ] The weekly footer steps one week and returns to this week without
      leaving the slide.
- [ ] Rapid week stepping never leaves the table showing a different week's
      data than its header.
- [ ] Each route is canonical to itself; `/` is never the canonical target of a
      slide.
- [ ] The menu's Prayer times entry opens `/prayer-times`; both page tabs work
      and the old `/trend` address redirects to the graph.
- [ ] `/prayer-times` and `/prayer-times/graph` are separate routes, so
      analytics records them as separate pages.
- [ ] The table's month selector steps months in the footer and returns to the
      current month.
- [ ] The address reflects the district, month, graph range and anchor, and
      opening such a link restores it; malformed values fall back.
- [ ] The graph names the selected period above the chart for every range.
- [ ] The graph page does not scroll horizontally at 390px wide.
- [ ] No admin form scrolls sideways from 320px wide, also where the browser gives date and
      time inputs a wide size of their own, as an iPhone does.
- [ ] Each prayer-times route is its own route bundle; the day page ships
      neither.
- [ ] The graph plots one line per entry with date on x and time on y.
- [ ] The graph range defaults to year and offers month and year.
- [ ] Every entry is plotted by default; tapping a legend chip filters to it.
- [ ] Days without data leave a gap in the graph line.
- [ ] Off-scale values are flagged and one toggle hides or shows them; the
      toggle only appears when such values exist.
- [ ] Every control is reachable and operable with the keyboard alone.
- [ ] Arrow keys move within the prayer-times nav, both menus and the chart
      legend; Escape closes a panel and restores focus.
- [ ] The eight daily entries scale to fill the space between header and
      controls without scrolling.
- [ ] The footer month selector steps to the previous/next month and back to
      this month; the district selector and share button are absent there.
- [ ] The month table lists every day of the selected month with all eight
      entries.
- [ ] Today's row and its current entry are highlighted in the month table.
- [ ] Consecutive Monday-first calendar weeks alternate a visible row
      background band.
- [ ] A pasted link exposes absolute Open Graph and Twitter image metadata.
- [ ] The menu opens Settings, Tasbih, and Other platforms.
- [ ] The tasbih count increments from any page tap, except the reset and
      decrement keys and links.
- [ ] The decrement key stops at zero; reset returns to zero; the count caps at
      9999.
- [ ] Resetting a non-zero count asks for confirmation; cancelling keeps it.
- [ ] Increment, decrement, and reset request a vibration where supported, with
      a distinct pattern on each milestone.
- [ ] The tasbih count and step survive a reload.
- [ ] The free count rings on every multiple of the step (100 by default).
- [ ] Other platforms opens `/download`; the extension and TUI cards link to
      the latest GitHub release artifacts; Raycast is marked coming soon.
- [ ] The TUI card shows the terminal install command and copies it on demand,
      and shows the interface screenshot.
- [ ] Clicking the screenshot opens it in a modal; Esc, close and a backdrop
      click dismiss it.
- [ ] Clicking the enlarged image toggles 1:1 zoom; the enlarged view scrolls
      and pans by drag, so it is readable on a narrow screen and needs no pinch.
- [ ] The VS Code card links to the Marketplace listing and still offers the
      `.vsix` download.
- [ ] Settings opens the theme controls, time format, language, notifications,
      reload data, and reload app.
- [ ] 24-hour time is the default; 12-hour adds an AM/PM marker everywhere.
- [ ] The chosen time format survives a reload.
- [ ] Dark mode is the default; the toggle switches between dark and light.
- [ ] The default primary colour is yellow.
- [ ] Choosing a preset palette recolours the UI; a custom colour picks the
      custom palette.
- [ ] The chosen mode, palette, and custom colour survive a reload.
- [ ] A browser visitor is prompted to install the app; the action opens the
      native install dialog where available, or add-to-home-screen steps on iOS.
- [ ] Dismissing the install prompt hides it for later visits, and an "install
      app" entry remains in both menus while the app is not installed.
- [ ] The install prompt never shows once installed (standalone `display-mode`
      or iOS `navigator.standalone`), and yields to the update
      prompt while a new build waits.
- [ ] Reload data refetches from the source; reload app reloads the page.
- [ ] The data source link renders at the top of the page, small and muted.
- [ ] The chosen district survives a reload.
- [ ] In another district than the chosen one, Home offers to change it; "Not now"
      survives a reload; nothing is offered between Temburong and Brunei & Muara.
- [ ] The chosen locale survives a reload.
- [ ] Exactly one entry leads on each slide, and the summary and Today always name
      the same one.
- [ ] Choosing a district updates the times and the address even when the page
      was opened with a different `?district=` link, and the choice survives a
      reload.
- [ ] From midnight until Subuh the day's Imsak and Subuh sit at the bottom of
      the list.
- [ ] For 20 minutes after an entry the lead shows how long ago it began beside
      the countdown's line, and Imsak is skipped.
- [ ] The loading / updating / offline status renders under the dates.
- [ ] The next entry's line is emphasised with 15 minutes or less remaining.
- [ ] Revalidating shows the spinner and updating hint in the separator above
      the card.
- [ ] Next day's Imsak and Subuh are separated by a dashed divider.
- [ ] Enabling notifications requests permission and persists the choice.
- [ ] Notifications fire at each prayer and 15 minutes before; syuruk never
      notifies.
- [ ] A reminder that already fired raises no second notification, even while
      the clock stays on its second, after a reload, or after a data refresh.
- [ ] A duration under 60 seconds renders in seconds.
- [ ] A duration from one minute to 15 minutes renders minutes and seconds.
- [ ] The passed-entry note reads as a duration plus "passed" and ticks in
      seconds.
- [ ] The page fits the viewport without scrolling.
- [ ] The viewport does not forbid pinch-zoom (no `user-scalable=no`, no
      `maximum-scale`); `touch-action: manipulation` stops double-tap zoom.
- [ ] The highlight and duration refresh as time passes.
- [ ] Selecting Tutong shifts every entry +1 minute versus default.
- [ ] Selecting Belait shifts every entry +3 minutes versus default.
- [ ] A legacy Temburong selection renders Brunei & Muara times.
- [ ] Offline with cache renders the last known good times.
- [ ] Opening the app with cached data shows the times immediately, with only a
      small inline updating hint during revalidation.
- [ ] Offline without cache renders an empty state, not a crash.
- [ ] A device that still holds the app from before 4.0.0 opens this one by itself,
      with the same district, and is offline-ready afterwards.
- [ ] With the service worker active and the network off, opening any route —
      visited or not, including `/` — boots the app shell and renders that route
      instead of a browser error page.
- [ ] A page request that stalls for more than 4 seconds is answered by the
      shell, never left hanging.
- [ ] The MORA/KHEU source link is visible and localized.
- [ ] A waiting service worker shows a localized reload prompt.
- [ ] Reload activates the waiting worker; "later" leaves the app running.
- [ ] Every shared component has stories covering default/loading/error/edge.
- [ ] Default locale is `en`; switching to `ms` re-renders all visible text, and
      a saved choice still wins over the default.
- [ ] Switching to `ar` or `ms-Arab` re-renders all text in Arabic script and
      flips the layout to right-to-left.
- [ ] Arabic-script locales render in the Noto Naskh Arabic webfont.
- [ ] Dates and Hijri dates render in Arabic script for `ar` and `ms-Arab`.
- [ ] Times, dates and durations render with Arabic-Indic digits for `ar` and
      `ms-Arab`, while Latin locales keep Latin digits.
- [ ] The chosen Arabic-script locale survives a reload.
- [ ] No visible literal strings exist outside the locale files.
- [ ] A missing `ms` key fails the check before shipping.
- [ ] `/admin` signed out shows only the Google sign-in action, with the admin
      menu and no account panel until signed in.
- [ ] A signed-in non-allowlisted account sees the not-authorized state with no
      records.
- [ ] An allowlisted admin imports a month and sees one row per day, with the
      eight entries as editable time cells and no district column.
- [ ] The admin menu switches between `/admin` and `/admin/analytics` without
      losing the session, and the signed-in email sits at the top right with a
      working sign out.
- [ ] A tall month table scrolls inside the content area while the menu and the
      account stay fixed.
- [ ] Editing one cell stages it, shows the pending count, writes nothing until
      **Save**, and then reloads the month with the new value; **Discard**
      clears staged edits.
- [x] A mini app switched off on `/admin/menu` is gone from both menus and `/help` on the next
      visit, also offline, its page still opens, and switching it on brings it back.
- [ ] Every admin page (`/admin`, `/admin/moon-sighting`, `/admin/analytics`,
      `/admin/settings`, `/admin/notifications`) carries a `noindex` robots meta tag and is
      reachable from the shared menu.
- [ ] The admin menu offers `/admin/settings`, which changes the theme, time
      format and language through the same controls and cookies as the app
      footer.
- [ ] `/important-dates` leads with the next date, lists the rest by month, and
      keeps past dates in a closed section.
- [ ] A tentative date says it is subject to moon sighting; a confirmed one does
      not.
- [ ] `/important-dates` shows the last known list offline, and a retry when
      nothing is cached.
- [ ] A moon sighting cannot be recorded before its evening; recording one asks
      for confirmation and shows the new dates.
- [ ] A route change records one `pageview` with the route path and no query
      string.
- [ ] With `import.meta.dev`, environment `development`, or missing Supabase
      config, no pageview is sent.
- [ ] Only allowlisted `props` are sent; unknown query keys are dropped.
- [ ] Visiting any admin page records nothing.
- [ ] `/admin/analytics` renders totals, a daily series and the splits for
      production, and an empty state with no rows.
- [ ] The analytics panel's toggle includes preview and development rows.
- [ ] `/privacy` is reachable from the footer menu and fully localized.
- [ ] `/notifications` lists a newer version notice and an active announcement,
      and the footer's notification entry shows an unread dot until the page is
      opened.
- [ ] An expired announcement never appears in `/notifications`.
- [ ] `/about` shows the bundled version and marks it beta while it is a
      prerelease.
- [ ] `/changelog` renders every entry newest first and marks the running
      version.
- [ ] `/admin/notifications` publishes and deletes announcements behind the
      admin gate.
- [ ] `/about` and `/changelog` carry no hard-coded version string.
- [ ] No component carries a raw radius or a non-theme colour outside the
      documented physical surfaces; `pnpm slop` is clean.
- [ ] Above 768px the deck is a centred column, not a stretched phone layout,
      while the summary stays full-bleed.
- [ ] The footer menu offers `/feedback`, which needs no sign-in.
- [ ] Every non-deck page shows the same header: one menu whose items include
      Home, one `h1` title, and the tabs on the prayer-times pages.

## Interfaces

None published. Consumes core and the Data port.

## Out of scope

- Business logic — core.
- Backend access — Data adapter.
- Additional shells (extension, TUI/CLI) — their own specs when built.

## Changelog

- 2026-10-04 — initial draft, extracted from `VISION.md`.
- 2026-10-18 — show the MORA/KHEU data source link on every render.
- 2026-10-18 — installable PWA with a prompted reload when a new build waits.
- 2026-10-18 — highlight the current entry and show the duration to the next,
  refreshed live.
- 2026-10-18 — show both Masihi and Hijri dates.
- 2026-10-18 — remove the header; center the main section; move district and
  language controls into a two-section footer with a menu.
- 2026-10-18 — show sub-minute durations in seconds; fit the page to the
  viewport with no scrolling.
- 2026-10-18 — move the data source link to the top of the page, smaller and
  muted; maximize the district selector.
- 2026-10-18 — add a share button that copies Brunei & Muara times, the district
  adjustment note, and the live app URL.
- 2026-10-18 — localized Open Graph/Twitter metadata and a 1200×630 preview
  image for rich link cards.
- 2026-10-18 — share text carries the Hijri date, breathing room, and a
  hold-for-raw-text option; pull down to reload the app.
- 2026-10-18 — dark/light mode toggle (dark default), yellow primary colour,
  preset and custom palettes, persisted in cookies and applied during SSR.
- 2026-10-18 — footer controls share a baseline; district label removed;
  Temburong folded into Brunei & Muara, leaving three options.
- 2026-10-18 — add a Settings panel for theme, time format, language, and
  notifications; add 12/24-hour time rendering.
- 2026-10-18 — opt-in device notifications 15 minutes before and at each
  prayer; next-prayer duration turns primary with 15 minutes left.
- 2026-10-19 — add the non-indexed `/admin` page: Google sign-in gated by the
  Data context's allowlist, monthly MORA import, and per-record time edits via
  the `admin` Edge Function.
- 2026-10-18 — add an Other platforms downloads page; the browser extension
  installs from the latest GitHub release.
- 2026-10-19 — add Arabic (`ar`) and Jawi Malay (`ms-Arab`) locales with an
  Arabic-script webfont, right-to-left layout, and Arabic-script dates.
- 2026-10-19 — add horizontal swipe navigation and a monthly prayer table; show
  Dhuha in both views.
- 2026-10-20 — move month navigation into the footer, replacing the district
  selector and share button while the monthly view is open.
- 2026-10-20 — show Imsak as the first entry in the day, month and share views.
- 2026-10-20 — maximise the daily prayer text, disable zoom, add wrapping pages
  with top page indicators, and band the month table by calendar week.
- 2026-10-20 — add a trend chart page: prayer times over date, week/month/year
  range, per-entry filtering.
- 2026-10-20 — paint cached times immediately on open and show only a small
  inline hint while revalidating.
- 2026-10-20 — full-width month and trend views on non-mobile screens.
- 2026-10-20 — add a Hide off-scale toggle to the trend chart and make the app
  keyboard-first.
- 2026-10-20 — add a `/tasbih` page: SVG digital tasbih with increment (whole
  page), decrement, reset, and vibration.
- 2026-10-20 — adopt Nuxt Icon (Lucide) for menu, controls, and actions.
- 2026-10-20 — mark the VS Code extension available on the downloads page with
  its own `.vsix` link and install note.
- 2026-10-21 — add a Marketplace action to the VS Code card, keeping the
  `.vsix` download.
- 2026-10-21 — make the district selector an inline radio group, squeezed into
  the footer row beside the share and menu buttons.
- 2026-10-21 — keep the eight prayer rows and their names on screen while the
  day loads, with muted placeholder times, so the first open is never blank.
- 2026-10-21 — add tasbih milestone notifications on every multiple of a
  device-stored step (default 100), sharing the prayer notification preference.
- 2026-10-21 — persist the tasbih count and step, vibrate distinctly on each
  milestone, and confirm before resetting a non-zero count.
- 2026-10-22 — move the trend chart to its own `/trend` page opened from the
  menu, so the main page does not ship the chart; keep the day and month on one
  cached month, and mirror the view and selection in the address.
- 2026-10-22 — mark the TUI available on the downloads page with the
  `curl … | sh` install note and the `npx wsb-tui` alternative.
- 2026-10-22 — show the TUI install command in its card with a copy button.
- 2026-10-22 — drop the separate CLI card; `wsb now` and the piped/JSON modes
  belong to the TUI shell.
- 2026-10-22 — the TUI card shows a screenshot of the day, month and trend
  views, generated from the TUI renderer.
- 2026-10-22 — the TUI screenshot opens in a click-to-zoom modal that needs no
  pinch gesture: 1:1 zoom on click, plus scrolling and drag-panning.
- 2026-10-22 — name the selected period beside the trend stepper.
- 2026-10-22 — move the trend period caption above the chart so it does not
  crowd the stepper on a phone, and clip the hidden a11y table so it stops
  widening the page.
- 2026-10-24 — record cookieless pageviews client-side, gate them to
  production, and surface the aggregates in an `/admin` panel; add `/privacy`.
- 2026-10-25 — split `/admin` into prayer times (`/admin`, one row per day,
  district removed) and `/admin/analytics`.
- 2026-10-31 — move the next-prayer countdown from above the list to directly
  below the highlighted current entry.
- 2026-10-31 — phase the daily list (all entries until Zuhur ends, then the
  remaining prayers plus tomorrow's Imsak and Subuh) and roll the Hijri date to
  tomorrow from Maghrib.
- 2026-10-31 — redesign the countdown as a NextPrayer card with an interval
  progress bar; separate next-day rows with a divider.
- 2026-10-31 — merge the countdown into the next entry's row: countdown strip
  above the name/time, no duplicate prayer name or "next" label, and the
  updating hint moves into the strip.
- 2026-10-31 — show the next entry as one card ("until <entry>" plus its time)
  in place of its row, separated from the current entry by a line that carries
  the refresh spinner.
- 2026-10-31 — move today's Imsak and Subuh to the bottom from midnight until
  Subuh; split the next-entry card into a small countdown line above the name
  and time.
- 2026-10-31 — one type size for every entry including the next one, larger
  countdown, no dashed dividers, and the day's status line moved under the
  dates.
- 2026-10-31 — stop highlighting the next entry (only the countdown turns
  yellow), move the progress bar above the countdown, and fix the district
  selector snapping back to the district named in the link.
- 2026-10-31 — report the passed entry for 20 minutes after its time (Imsak
  excepted) in place of the next-entry countdown.
- 2026-10-31 — merge the countdown into the current entry's row as a second
  line, drop the separate card, the progress bar and the repeated prayer name.
- 2026-11-01 — move the countdown line under the next entry's row instead of the
  current one.
- 2026-11-01 — put the countdown and passed notes inline beside the time instead
  of on a second line.
- 2026-11-02 — move the monthly table off `/` onto its own `/prayer-times` page
  with a **Table / Graph** header nav, move the chart there as
  `/prayer-times/graph`, default the graph to the year with month/year ranges,
  give every route an English path, and redirect `/trend` to the graph so each
  view is counted separately in analytics.
- 2026-11-02 — split the home into three swipeable slides (summary, today,
  weekly), each its own route so analytics counts them apart; `/` reopens the
  last viewed slide from a cookie.
- 2026-11-04 — add `/admin/settings`, reachable from the admin menu, reusing
  the footer's theme, time-format and language controls and their cookies.
- 2026-11-04 — admin pages are four now: prayer times, analytics, settings and
  notifications.
- 2026-11-04 — add `/about` (running version, beta marker, links), `/changelog`
  (the bundled record) and `/notifications` (version notices plus admin
  announcements, with an unread dot in the menu).
- 2026-11-04 — add `/admin/notifications` to publish and delete announcements.
- 2026-11-04 — the app version and changelog come from one bundled record; see
  [`../release/spec.md`](../release/spec.md).

- 2026-11-04 — add `/feedback`, filed as a GitHub issue by the server so no
  GitHub account is needed; linked from the footer menu and `/about`.
- 2026-11-10 — show seconds in the countdown for the last 15 minutes (and in the
  passed-entry note), and phrase the note as "<duration> passed".
- 2026-11-10 — mount the real Three.js wall in Storybook behind a
  `clientOnly` opt-in, and split the wall into `Wall Morning` and `Wall Night`
  stories lit by a fixed hour.
- 2026-11-11 — add the wooden dado rail over the cement/tile seam: a shadow
  casting box with wood grain and normal maps, with a matching CSS strip in the
  fallback.
- 2026-11-12 — the rail becomes a flattened half-cylinder moulding with a
  seam-free grain tile; every material gains its roughness map, and all maps of
  a material now share the base map's UV transform so they stay aligned.
- 2026-11-13 — the tiles gain a specular colour map, and their normal map is
  regenerated so it registers to the colour render: each embossed grout line
  now sits on the line it belongs to instead of a shifted copy.
- 2026-11-13 — the summary is always full screen: its card is the whole
  viewport and carries the basmalah and the page dots at its own top edge like
  the other slides, so the fullscreen action is gone. The daily and weekly
  slides read basmalah, then page dots, then the data-source note.
- 2026-11-23 — prompt browser visitors to install the PWA (native prompt, or
  iOS add-to-home-screen steps), remember a dismissal, and keep an install
  entry in both menus so installing later is still possible.
- 2026-11-28 — design system: radius, spacing, type and semantic colour tokens;
  `PageShell` and `Banner` primitives; a centred deck column on desktop; the UI
  slop gate keeps it that way.
- 2026-12-21 — offline: a prerendered client-only app shell is precached and
  answers any page request the network cannot (it was never served before: the
  precache held no HTML, so every offline navigation failed); locale messages
  and the lazily loaded wall and Quran assets are cached for offline use.
  Mobile-first pass: pinch-zoom allowed; safe-area insets; Today rows with a
  fixed rhythm, countdown under the name, raised current row, tinted next row;
  weekly slide with one control row; monthly table opens on today; menus are
  bottom sheets on phones; flat solid page header; neutral graph chips; no
  specular map; scene mounts when idle and skips thin connections; announcements
  read over plain fetch (no `supabase-js` on the deck's path); basmalah font
  subset.
- 2026-12-22 — the night light control moves out of the footer's Settings panel into the summary dock itself, above Keep screen on.
- 2026-12-22 — the summary leads with the next entry, shows the running one as
  a "Now" chip, and gains a day strip of the daily list in time order. The
  Today slide and its footer district selector stay as they are.
- 2026-12-24 — motion: directional slide turns, animated menus, dock, banners
  and hero, a wall that fades in, a day strip that fills continuously, and a
  tasbih key that presses. Fixes: 44px page dots with a focus ring, the dock and
  the page menu close on an outside tap, `--accent-text` for readable accent text
  in light mode, skeleton tables, and the week's dates shown whole on a phone.
- 2026-12-24 — the home redrawn, clean and minimal: a deck that follows the finger
  over a still backdrop and top bar (this replaces the directional turns above),
  Today as one accent card and a timeline, a Weekly table without boxes, and a
  summary with one large hero. Arrow keys turn the deck.
- 2026-12-24 — the current entry leads on the summary and on Today's card, with the
  next one and its countdown under it; both notes may show at once.
- 2026-12-25 — the summary's wall becomes a choice of patterns (woven
  cloth, star screen, ceiling fans, zellige) and a mosaic wall, each drawn in a
  light and a dark version and lit in 3D by a light that follows a touch. The cement wall, its
  drift, its rail and the night light go.
- 2026-12-27 — add `/important-dates` and `/admin/moon-sighting`; the data-source
  link points at MORA's new site.
- 2026-12-27 — the summary turns up and down, with page dots at the side: page two
  is this month's important dates. The two pages loop. Readers now see them as
  **Special days**. The
  heading counts down to Ramadan from three months before.
- 2026-12-27 — 4.0.0 moves to `wsb.netlify.app` and retires the app that lived there.
- 2026-12-28 — the retired beta address, `wsb-next.netlify.app`, redirects to
  `wsb.netlify.app` with the path, query and district, and removes the beta's
  service worker (`netlify/wsb-next/`).
- 2026-12-29 — add `/missed-fasts`, and a fasting page on Home in Ramadan and on
  planned repayment days.
- 2026-12-30 — add `/mosques`, a mosque page on Home and `/admin/mosques`.
- 2026-12-31 — the summary's floating dock becomes a bottom sheet: district and menu lowest, a swipe down closes it, no close button.
- 2026-12-31 — share can make an image of the day's times; a tap now opens the
  menu, replacing press-and-hold.
- 2027-01-01 — every page takes the colour of Home's backdrop; the dark woven cloth is dark
  grey instead of black.
- 2027-01-01 — add `/admin/menu`, to show or hide each mini app.
- 2027-01-01 — add `/yasin-tahlil` and `/doa`; Home's news of missed fasts makes room for it.
- 2027-01-01 — add `/moon-sighting` and a moon page on Home; Home's news of syncing makes
  room for it.
- 2027-01-01 — add `/recitations`.
- 2027-01-01 — add `/eclipses`; Home's news of mosques makes room for it.
