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
- `/about`, `/changelog`, `/notifications` and `/feedback` are plain pages
  reached from the footer menu, each linking back to the app.
- Every page outside the home deck (`/about`, `/changelog`, `/download`,
  `/privacy`, `/notifications`, `/feedback`, `/tasbih`,
  `/quran-verse-challenge`, `/prayer-times` and `/prayer-times/graph`) shares
  one header organism. Its top nav row holds a menu button and the basmalah;
  below it come the page title, an optional intro, and an optional row of tabs.
  The menu is the same everywhere and offers **Settings** (theme, palette, time
  format, hand mode, language), **Home**, every page the footer menu reaches and
  **Privacy**. Settings therefore live on every page, not only in the deck's
  footer. Home opens `/`, the summary, with the reader's saved district. The header is flat and solid — the page colour with a single bottom rule, no
  card, no pill and no blur — and sticks to the top of the page, with no gap
  above it.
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
- **Day strip.** Under the hero, on the cement band, one stop per entry the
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
  `elapsedShare`). It renders on the wall, on the aurora
  and with the scene absent. The Today slide keeps the full list for readers
  who prefer the simpler look, and its district selector stays in the footer,
  within thumb reach. The slide is a surface for future additions
  (for example the nearest mosque); the simplified view leaves that room
  without adding them yet.
- **Summary backdrop.** It belongs to the deck, stands still behind the slides,
  and fades with a drag: full on the summary, gone on the others. Its drift pauses
  while it is hidden or a slide is moving, and it is not built until the summary
  is on screen or near. It is a wall split across two bands. The top 70%
  is a matte peach cement texture that carries the text; the bottom 30% is a
  glazed Islamic tile pattern. It is a Three.js scene (TresJS) with PBR
  materials: the cement uses `MeshStandardMaterial` and the tiles
  `MeshPhysicalMaterial` (metalness `0`, clearcoat), each carrying a base map,
  a normal map and one packed **AO + roughness** map (R = ambient occlusion,
  G = roughness) of the same source image. Every map of a material shares one
  UV transform, so a groove in the normal map sits on the same pixel as the
  feature it belongs to; base maps are sRGB, normal and AO/roughness maps
  linear. Tile roughness follows the material, not the colour: every glazed
  face is glossy and only the recessed grout is matte, and the AO channel
  darkens the grout the same way. There is no specular colour map — a glaze
  reflects the same amount whatever its colour. Every normal map is mean-balanced
  (its average X and Y are 0.5, within 0.01), so mirrored repeats join without
  alternating light and dark stripes.
  A wooden dado rail bridges the seam: a soft moulding, the front half of a
  squashed cylinder, standing proud of both planes along the whole width. Its
  grain runs along the moulding's length and its tile mirrors about its middle,
  so one edge mirrors into the next and the colour and roughness joins are
  invisible however many whole repeats the wall needs; the normal map's green
  channel is negated on the mirrored half so the bump keeps facing the same way
  rather than inverting. It carries base, normal and AO/roughness maps too, so the
  light catches its crown and it drops a thin shadow on the tiles just below it.
  Every band's normal map is registered to its own base image: the tiles' comes
  from the same 2752×1536 render as the colour, so each embossed line sits on
  the   line it belongs to. A directional
  light follows the day's own prayer times, not a fixed clock split: warm sun
  (`#ffe5b4`) arcs from syuruk to asar, held at its set position through dusk;
  cooler moon (`#a3c1ff`) takes over from maghrib (see **The wall by night**),
  with an ambient/hemisphere floor so neither band ever goes black. A second
  light, the glint, stands in for that same sun or moon's own reflection off
  the glaze: the lamp's arc swings far too wide of the camera's fixed axis for
  its highlight to ever be in frame, so the glint rests close to that axis
  instead and carries the lamp's colour. Both lights are fixed once computed
  for the moment — nothing sways them; swaying them by the device's tilt
  needed a permission prompt on iOS, so the reader got no reflection at all
  until they granted it. The scene renders on demand: it draws when the light
  changes, the size changes or the wall is still drifting, and costs no frames
  when idle.
- **Wall drift.** The camera never moves and nothing needs the device's
  motion permission any more: instead the whole wall drifts slowly and
  constantly to the left (`WALL_SCROLL_SPEED`, wall units a second), so the
  backdrop still reads as alive. A small pool of identical wall copies
  (`MIN_WALL_UNITS` or more, however many it takes to cover the visible width
  plus a spare on each side) sit edge to edge and drift together; `WallDrift`
  recycles each one from the back of the queue to the front the moment it has
  scrolled fully out of frame, so the same handful of meshes serve forever —
  none is ever created or destroyed after mount. Both bands tile across each
  copy's width rather than showing one cropped image: a tile is exactly as
  wide, in wall units, as it needs to be to show the texture's full height at
  that scale, so whole tiles join without stretching, the same technique the
  rail's grain already used. Because every copy tiles identically, the join
  between two pooled copies is just another tile boundary, never a seam. The
  tiles' own pattern is an authored-repeating mosaic, so a plain repeat tiles
  it losslessly; the cement is a photo with no such repeat, so it wraps
  mirrored instead (`MirroredRepeatWrapping`) — a texture always joins
  cleanly against its own reflection, whatever the photo looks like, where a
  plain repeat would show its unrelated other edge as a visible seam.
  `prefers-reduced-motion` (or no WebGL) still stops the whole scene from
  mounting at all, as before; `WallDrift` also honours the flag itself, laying
  the pool out once without ever starting the drift, for anywhere the scene
  is forced to mount regardless (a story, say).
- **Wall day/night split.** Driven by the day's own syuruk, asar, maghrib and
  subuh — never a fixed clock hour. Day is syuruk up to maghrib; night is
  everything else, so the two cover the full day with no gap. Within day, the
  sun's arc itself runs syuruk to asar, then holds at its set position for the
  rest of the afternoon into dusk; within night, the moon/lamp's arc runs
  maghrib to subuh, then holds at its set position through the rest of the
  pre-dawn dark. Before today's real times have loaded (or in a story),
  `DEFAULT_WALL_BOUNDS` stands in. The comparison runs on Brunei's own clock
  (`bruneiNow`), not the reader's device time zone, since the prayer times
  themselves are Brunei-local.
- **The wall by night.** The day's own prayer times decide *when* — not any
  app setting; once the clock passes maghrib, through to syuruk the next
  morning, the directional moon and its glint are set aside for one of two
  looks, the **night light**, which the reader does control (see **Night
  light**). Lit (the default for the early evening — see **Night light**'s
  schedule), it is a single hanging lamp: unlike the arc's directional light,
  the lamp has a real falloff — a distance cutoff and inverse-square decay —
  so it casts an actual pool of warm light rather than reaching the whole
  wall evenly; the ambient and hemisphere floor are turned down to match, so
  the frame's corners are deliberately left dim, and its own falloff is what
  catches the glaze's shine, so there is no separate glint light. Unlit (the
  default from late evening to dawn), the moon's own directional arc and
  glint come back exactly as they are by day — just the moon's own dim, cool
  colour from `wallLight()` — with a bluish, dim ambient and hemisphere
  standing in for the lamp's floor, so the wall reads as moonlit rather than
  merely dark. Unlit also darkens the cement enough that the lit look's dark
  text would disappear into it, so the text (and the chip/accent colours)
  switch to a light, cool palette over it instead (see
  `.dashboard.night-unlit` in HomeSummary.vue). `data-light` still reads
  `moon` at these hours either way: it names the time of day the clock
  picked, not which light rig renders it; `data-night-light` (`on`/`off`)
  names that choice.
- **Night light.** A reader setting, independent of the sun/moon timing: on
  or off, stored in a cookie (`wsb.nightLight`), absent by default so it
  follows its own schedule instead of the app's theme — on from maghrib
  (through isyak) until 10 PM, off from 10 PM until subuh, on again from
  subuh (`defaultNightLightOn` in background.ts) — until the reader picks an
  explicit side. It sits in the summary dock itself — the panel the
  summary's gear button opens, under the district row and above **Keep screen
  on** — not inside the footer's Settings panel. Has no effect by day. Computed once, in `layouts/home.vue`
  (one live Brunei-time clock, shared through `HomeDeckContext` as
  `nightLightOn`/`nightUnlit`) rather than separately per page.
- **Backdrop loading.** The two bands are painted first as a CSS fallback (flat
  gradient colours of the same textures, same 70/30 split, with a flat brown
  strip and a soft drop shadow standing in for the rail), server-rendered, so
  the text and the day paint immediately. The WebGL scene is client-only and
  arrives over that fallback; the scene and Three.js are their own lazy chunk,
  never part of the first-paint bundle, so nothing blocks on them. Without
  WebGL, under `prefers-reduced-motion`, or on a thin connection (Data Saver
  on, or an effective type of 3g or slower), the flat bands are the whole
  backdrop and no scene mounts. The scene mounts when the browser is idle after
  the first paint (`requestIdleCallback`, 2s at most), never in its way. The
  text always sits over the cement band in both looks. The summary's muted text
  (weekday, labels) is at least 84% of the lit text colour, so it keeps its
  contrast on the cement.
- **Backdrop choice.** The wall is the default. The settings panel in the
  summary dock (see **Summary menu**) offers **Background**: **Wall** or
  **Aurora**. Aurora is the earlier decorative backdrop (soft colour orbs and a
  faint lattice over the theme's own colours). The choice is stored in a cookie
  (`wsb.background`) and applied during SSR, so the first paint already uses the
  saved look; it is offered only on the summary slide, where it applies. A
  decorative backdrop carries no information in either look. **Night light**
  is a separate control in the dock — see **Night light**.
- **Summary menu.** The dashboard never shows the deck footer. Instead a
  floating menu button sits on the hand-mode side and opens a dock over the
  card holding the same footer the other slides use (district selector, share,
  settings). Escape or a tap outside closes the dock and returns focus to the
  button; opening it moves focus inside. Leaving the summary slide by swipe or
  dot closes it too. The button and the other slides' footer
  cross-fade in place as the deck moves.
- **Keep screen on.** The dock carries a **keep screen on** toggle, offered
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
- Resetting a non-zero count asks for confirmation first, so an accidental tap
  cannot wipe a running zikir; confirming resets to zero and cancelling leaves
  the count untouched.
- Tapping anywhere on the page also increments, except on the reset and
  decrement keys and on links. Space/Enter do the same from the keyboard.
- Every increment, decrement, and reset requests a short device vibration where
  `navigator.vibrate` exists; unsupported devices are unaffected. An increment
  that lands on the notification step uses a longer, repeating pattern instead.
- A notification step defaults to 100 and is editable on the page (whole number,
  stored on the device). When device notifications are on, every increment that
  lands exactly on a multiple of the step raises a notification: step 100 rings
  at 100, 200, 300…; step 33 rings at 33, 66, 99…. Zero never rings.
- The page offers the same device-notification switch as the menu: enabling it
  requests permission and turns on the shared `wsb.notifications` preference, so
  prayer reminders and tasbih milestones share one choice. A blocked browser is
  labelled, not silently ignored.
- The count and the step are stored on the device, so a reload or a later visit
  resumes where the user left off; reset stores zero.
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

### About page

- `/about` shows the running app version from the bundled changelog, marked
  **beta** while the version carries a prerelease suffix, and states the
  version the stable release will become.
- It links to the changelog, the notifications page, the other platforms and
  the privacy page, credits the data source, and links back to the app.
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
  **Notifications**, **Tasbih**, **Quran verse challenge**, **Other platforms** and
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
- The app's light/dark theme has no bearing on the summary's wall at all: not
  when it shows sun, moon or lamp (see **Wall day/night split**), nor the
  night light's own default (see **Night light**, which runs off a fixed
  schedule instead). The wall's own cement/tile colours stay fixed
  real-world colours regardless of theme.

### Data source

- Prayer times come from Supabase through the Data port; the device cache is
  read first (offline first). MORA is imported into Supabase monthly by hand and
  is never read by the app at runtime.
- With no Supabase configuration the app shows the unavailable state.
- A small, muted link to the MORA/KHEU Brunei `WaktuSembahyang` page sits at the
  top of the page, centred, labelled via translation keys.

### Admin pages

- The admin surface is split into four separate, non-indexed pages, none
  linked from the app UI:
  - `/admin` — prayer times, the default page.
  - `/admin/analytics` — the analytics dashboard.
  - `/admin/settings` — appearance, time format and language preferences.
  - `/admin/notifications` — publish and delete announcements.
- All pages share one shell (`layouts/admin.vue`): a left menu listing every
  admin page (prayer times, analytics, settings, notifications) plus a link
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
  "not authorized" state and no data.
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
  states what is collected, what is not, and the 90-day retention.
- The footer's Settings panel ends with the privacy entry, after the reload
  actions, behind a divider.

### Share

- The share button sits between the district selector and the menu button,
  squeezed into the same footer row.
- A tap copies a formatted plain-text summary and confirms the copy to the user
  (localized, announced via a live region).
- A press-and-hold (or right-click / ArrowDown) opens a small menu offering
  **formatted** (default) or **raw** text.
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
- Lazily loaded static assets — the wall textures and the Quran juz files — are
  cached on first use (cache first), so a slide or a juz the reader has already
  opened works offline too.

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
  indicator is hidden when idle.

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
- Surfaces that mimic a physical object keep fixed colours: the wall scene and
  its backdrop, the tasbih device and LCD, and near-black image-viewer scrims.
  The UI slop gate (`specs/testing/spec.md`) exempts them with `slop-ok:`.
- No glass blur on floating chrome or on the sticky header. The page background
  is a flat `--bg`: there is no decorative glow behind it.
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
- Only four things loop: the wall's drift (and the aurora), spinners, skeletons,
  and the next stop's ring in the last 15 minutes before it.
- With the night light off, the flat bands behind the wall darken too, so the
  light text reads before the scene arrives or without it.
- The home deck moves by hand, not by View Transition: the slides follow the
  finger 1:1 and settle on a spring with no bounce in under half a second, while
  the backdrop, top bar and footer stay put and fade.
- The first slide of a visit brings its blocks up one after another, once.
- Every other page change cross-fades through the browser's View Transitions. A
  browser without them swaps at once.
- Menus, the dock, scrims, the share menu and banners share the `sheet`, `pop`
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
- [ ] A tap outside the summary dock closes it and returns focus to its button.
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
- [ ] Share copies Brunei & Muara times, both dates, the district note, and the
      app URL.
- [ ] Share confirms the copy to the user.
- [ ] Press-and-hold on share offers formatted (default) and raw text.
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
- [ ] The summary backdrop defaults to the wall: a cement band over a tile band
      at a 70/30 split, with the prayer text over the cement, and a wooden rail
      covering the seam between them.
- [ ] The rail is lit by the same directional light as the wall and casts a
      thin shadow onto the tiles below it.
- [ ] The backdrop paints as flat CSS bands before any scene loads, and the
      summary text is readable with the scene absent.
- [ ] The scene mounts only on the client, never enters the first-paint bundle,
      and does not mount without WebGL or under `prefers-reduced-motion`.
- [ ] The wall's light is warm from syuruk to maghrib and cool the rest of the
      day, driven by the day's own prayer times rather than a fixed clock
      hour; both bands stay visible at every hour.
- [ ] The camera never moves, and nothing needs the device's motion
      permission: the whole wall instead drifts slowly and constantly to the
      left, from a small pool of recycled copies rather than one plane, with
      no gap or pop-in as a copy recycles and no visible seam where two
      copies join.
- [ ] By night (from maghrib to syuruk, per the day's own prayer times, not
      any app setting), with the night light on, the moon is replaced by a
      single hanging lamp; its falloff leaves the frame unevenly lit rather
      than reaching every corner.
- [ ] With the night light off, the wall instead shows the moon's own
      directional arc and glint (its reflection on the glaze), with a bluish,
      dim ambient standing in for the lamp's floor, and the summary's text
      switches to a light, cool colour so it stays legible over the darkened
      cement.
- [ ] The night light is on or off, stored in its own cookie, and absent by
      default so it follows its own schedule (on maghrib-10pm and
      subuh-syuruk, off 10pm-subuh) rather than the app's theme, until the
      reader picks an explicit side; the toggle lives in the summary dock itself
      (not inside its Settings panel), above Keep screen on. It has no effect
      by day.
- [ ] The summary shows the reader's chosen district, translated, near the
      weekday and date.
- [ ] The basmalah then the page dots sit in the same place on every slide, and
      the summary is always full screen.
- [ ] Today's card leads with the current entry and names the next one with its
      countdown; the timeline leaves the current one out; the slide closes with the data-source
      link.
- [ ] The summary settings offer **Background** (Wall / Aurora), default Wall,
      and the choice survives a reload with the first paint already using it.
- [ ] The background choice appears only in the summary dock, not on the other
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
- [ ] Tasbih notifications ring on every multiple of the step (100 by default).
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
- [ ] Every admin page (`/admin`, `/admin/analytics`, `/admin/settings`,
      `/admin/notifications`) carries a `noindex` robots meta tag and is
      reachable from the shared menu.
- [ ] The admin menu offers `/admin/settings`, which changes the theme, time
      format and language through the same controls and cookies as the app
      footer.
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
- [ ] The footer menu offers `/feedback`, which needs no sign-in and is
      reachable from `/about` too.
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
