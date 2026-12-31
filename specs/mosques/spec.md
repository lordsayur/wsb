# Mosques — spec

- **Status:** active
- **Context:** core domain
- **Code:** `packages/core/src/mosques.ts`, `packages/data/src/mosques.ts`,
  `supabase/functions/admin/mosques.ts`, `supabase/functions/suggest`, `apps/web`
- **Depends on:** Prayer Times, Data

## Purpose

Help a reader find a mosque in Brunei and see what is on there: the nearest one first, today
and in the coming days. Each mosque's own people keep its activities up to date.

## Ubiquitous language

See **Mosque**, **Activity** and **Mosque editor** in [`../glossary.md`](../glossary.md).

- **Occurrence** — one activity on one day.
- **Close by** — within 25 km of the reader, in a straight line.
- **Away** — more than 150 km from every mosque: the reader is not in Brunei.

## Behavior

### Activities

- An activity is on one day, or weekly on the weekday of its first day, up to an optional
  last day. Single days of a weekly one can be called off; they are then not shown.
- It starts at a time, or after Subuh, Zuhur, Asar, Maghrib or Isyak. Never both, never
  neither. An end time is optional and comes after the start.
- One after a prayer is ordered by that prayer's time on that day, in the mosque's district.
  When the device does not have that day's times, a usual time stands in for the order only.
- It is over at its end, or two hours after its start when it has none. What is over is not
  shown. Days follow Brunei's clock.

### Favourites

- A star adds a mosque to the reader's favourites, or takes it out: in the list, on the
  mosque's page and on the map card. It needs no account.
- Favourites are personal data (see [`../personal-data/spec.md`](../personal-data/spec.md)):
  kept on the device, in the backup, and in the reader's own cloud when they connected one.
- One that is not active is not shown, and is a favourite again when it is.
- When the device cannot save them, the reader is told.

### Home

- The summary's **Mosques** page shows today and the next three days.
- A mosque without a position is never the nearest nor close by.
- With a position, the nearest favourite within 25 km leads, and a closer mosque is named
  below it. Without such a favourite the nearest mosque leads.
- The leading mosque shows its name (which opens its page), small photo, distance, place, **Directions** and its activities by day; then **Also close by**, at
  most five activities from the other mosques close by, favourites first and then the
  nearest, in time order. When there is
  none close by, that part is not there.
- Without a position, or away: the button **Use my location** (not when away, which is said
  instead), and at most five activities: at favourites first, then in the reader's chosen
  district. Brunei-Muara
  includes Temburong, as it does for prayer times.
- Loading shows skeletons. Offline, the last known data stays with a note. With nothing
  saved the page says so and offers a retry.

### Pages

- `/mosques` lists every active mosque, favourites first under their own heading: nearest first with a position, otherwise
  by name. A search finds every word typed in the name or the place, whatever the
  apostrophes and case. A district narrows it and is kept in the address (`area`).
- A mosque without a position shows no distance and comes after the others, by name.
- It leads to `/mosques/add` for a mosque that is missing.
- It credits OpenStreetMap, whose licence asks for it.
- Tabs switch between **List** and **Map**; the choice is kept in the address (`view=map`).
- `/mosques/<slug>` shows the photo, or a drawing of a mosque and that there is none yet, the type, the place, the
  distance when known, **Directions**, and the activities of the next 30 days with their
  details. Without a position it says that is not added yet, and has no **Directions**. An
  unknown address says the mosque is not in the list.
- The app's own words are translated. Names and activities are shown as written.

### Photos

- A mosque has one photo at most. One that is not our own carries its author, licence and
  source, and its page says **Photo:** with the author linked to the original and the licence
  to its terms. Home and the map card lead to that page. A new photo, or none, clears them.
- The first photos are from Wikimedia Commons, under Creative Commons licences; the list is
  `supabase/seed/mosque-photos.json`. Photos from a web search are not used: they belong to
  whoever took them.

- A small copy (240 px), named after the photo, stands beside a mosque's name on Home and on
  the map card, so that neither downloads the full one. Where it is missing the full photo
  is used, and the drawing where there is none.

### Map

- The map shows one dot for each mosque the search and the district leave, and the reader's
  own dot once they used **Use my location**. Mosques close together are one dot with their
  number; tapping it moves closer until they part.
- A favourite is a larger dot with a star. It never joins a group, lies on top, and has its
  name at every distance.
- Tapping a dot shows a card: photo or drawing, name (which opens its page), hours, distance
  and place.
- Mosques without a position are not on it. A line says how many, and leads to the list.
- It has the app's own colours and follows the theme and the accent while it is open.
- The map library and the map data are downloaded only when the map is opened. When they
  cannot be, the page says so, offers a retry and leads to the list.
- The map cannot be used without seeing it, so everything on it is in the list too.
- Map data comes from OpenFreeMap. OpenFreeMap, OpenMapTiles and OpenStreetMap are credited
  under it, as they ask.

### Opening hours

- A mosque has one opening and one closing time, the same every day, or none yet. Closing
  comes after opening. Its page and Home's nearest mosque show them with **Open now** or
  **Closed now**, on Brunei's clock. Without hours nothing is said about them.
- It is open from the opening minute until the closing one. A closing time of 23:59 lasts to
  the end of the day.

### Directions

- **Directions** opens a sheet to choose the map app: Google Maps, Apple Maps or Waze. On
  Android, **Other app** hands over to the phone's own chooser. It asks every time.
- The sheet closes by its handle, a swipe down, Escape, a tap outside, or a choice.

### Suggestions

- On `/mosques/add` anyone can suggest a mosque, without an account: its name, type and
  district, and if they like its place and a map link or how to find it. Nothing about the
  sender is asked or kept.
- As the name is typed, up to three listed mosques that match are shown, so none is sent twice.
- At most 30 are taken in an hour, and 200 may wait. After that the form says to try later.
- Admins see them on `/admin/mosques`. **Review** opens the mosque form filled in, beside the
  reader's own words; saving it adds the mosque and the suggestion goes. **Delete** drops it.

### Position

- It is first asked for when the reader taps **Use my location**. Once that worked, the
  device remembers that they use it, and the next visit finds them without a tap, also
  where the browser does not tell whether it is allowed. The browser may still ask.
- Where the browser says it is allowed it is read without asking, unless they stopped it.
- **Stop using my location**, on the list, forgets the position and stays off until they tap
  **Use my location** again. A refusal in the browser forgets that they use it.
- When it was looked up without a tap and not found, the button is shown and nothing is said.
- Back on screen after 15 minutes or more, it is looked up again.
- The district around a position is that of the two nearest mosques. Both must be within
  25 km and in the same prayer-time district, or it is not known. Home offers it
  ([web](../web/spec.md), District selection).
- Refused and not found are each explained, and can be tried again.

### Admin

- `/admin/mosques` is for admins and mosque editors. An editor with one mosque goes straight
  to it.
- For their mosques, editors add, change and delete activities, call off or put back a day
  in the next 35, set or remove the photo, and set or clear the opening hours.
- Admins do so for every mosque, and also add one, change its name, type, district, place and
  position, make it active or not, and add or remove its editors by Google account email.
- A mosque is active from the start. One that is not active, and its activities, are not
  shown to readers. The list marks it.
- A position is optional, and the list marks the mosques without one. Half a position, or one
  outside Brunei, is refused.
- The address of a mosque never changes after it is made, so shared links keep working.
- A photo is made smaller on the device (1280 px, about 250 KB) before it is sent, with its
  small copy. Those it replaces are deleted.
- The first list comes from `supabase/seed/mosques.sql`. What could not be confirmed is in it
  without a position, for an admin to add. Loading it again changes nothing that is there.

## Invariants

- The reader's position is never stored, sent to us or recorded in analytics. The link to
  a map app carries the mosque alone. The map service sees which area is looked at, never
  the position.
- The browser never writes to the tables. Every write goes through the `admin` function.
- Deny by default: an editor reaches the mosque actions only. The mosque of an activity is
  read from its stored row, never taken from the request.
- Who the editors are is never public.
- A mosque that is not active and its activities are never public. Nor is a suggestion.
- The `suggest` function is open to anyone and can only add a suggestion.

## Acceptance criteria

- [ ] A weekly activity repeats across the end of a year, stops after its last day, and
      skips a day called off and only that day.
- [ ] After-prayer activities fall between the timed ones around that prayer.
- [ ] Home leads with the nearest mosque, leaves out what is over, and lists at most five
      others within 25 km.
- [ ] Without a position, and away, Home goes by the chosen district.
- [ ] Refusing the position leaves the page usable and says why.
- [ ] Offline, `/mosques` and Home show the last known data with a note.
- [ ] The device's storage never holds the position, only whether the reader uses it.
- [ ] After one tap, a reload finds the reader without another. After stopping or refusing,
      a reload does not look.
- [ ] No district is named at a border, outside Brunei, or without two mosques close by.
- [ ] Directions offers three map apps, and a fourth choice on Android only.
- [ ] An editor is refused every other action, and every change to another mosque
      (`scripts/check-mosque-access.mjs`).
- [ ] The public can read neither editors, suggestions nor mosques that are not active, and can write
      nothing but a suggestion.
- [ ] A mosque without a position is listed last by distance and is never the nearest.
- [ ] Open and closed change at the exact minute; half the hours, or closing before opening,
      is refused; saving a mosque's details leaves its hours alone.
- [ ] A photo that is not our own names its author and licence; a new photo clears them.
- [ ] Favourites lead the list, the map and Home, survive a reload, and come back from a
      backup.
- [ ] On Home a favourite more than 25 km away does not lead.
- [ ] Home downloads no full-size photo that has a small copy.
- [ ] The map leaves out mosques without a position and says how many there are.
- [ ] Opening Home or the list downloads neither the map library nor map data.
- [ ] A map that cannot load leads to the list.
- [ ] A suggestion is seen by admins only, and becomes a mosque only when one saves it.

## Interfaces

- Core: `favouriteMosques`, `activityOccurrences`, `isOver`, `nearestMosques`, `distanceKm`, `mosqueDigest`.
- Data: `fetchMosqueRows`, `toMosques`, `toActivities`, `validateActivity`, `validateMosque`,
  `validateSuggestion`.
- `admin` actions: `mosques.list`, `activity.save`, `activity.delete`, `activity.cancel`,
  `photo.upload`, `photo.set`, `hours.set`; for admins `mosque.save`, `suggestion.delete`, `editor.add`,
  `editor.remove`.

## Out of scope

- Reminders, sign-ups, several photos and an offline map.
- Mosques in the extension, VS Code, Raycast and terminal shells.

## Changelog

- 2026-12-30 — initial version.
- 2026-12-31 — Directions asks which map app to open; a mosque may be shown without a
  position; readers suggest missing ones; opening hours; active or not; photos from
  Wikimedia Commons with their credit; a map; favourites; small photos on Home;
  the use of the location is remembered.
