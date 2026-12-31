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

- It may have one image, the same on every day of a weekly one. Its small copy stands beside
  it, on the mosque's page and on Home. A tap opens the whole image, uncropped, and another
  enlarges it. The full image is downloaded only then. One that cannot load is left out.

### Favourites

- A star adds a mosque to the reader's favourites, or takes it out: in the list, on the
  mosque's page and on the map card. It needs no account.
- Favourites are personal data (see [`../personal-data/spec.md`](../personal-data/spec.md)):
  kept on the device, in the backup, and in the reader's own cloud when they connected one.
- One that is not active stays a favourite, last among them, and does not count on Home.
- When the device cannot save them, the reader is told.

### Home

- The summary's **Mosques** page shows today and the next three days.
- A mosque without a position is never the nearest nor close by.
- With a position, the nearest favourite within 25 km leads. Without such a favourite the
  nearest mosque leads. One that is not active is never near, and nothing on there is shown.
- The leading mosque shows its name (which opens its page), small photo, distance, place, **Directions** and its activities by day; then **Also close by**: the
  next two nearest within 25 km, each with its small photo and distance, so three in all; and at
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

- `/mosques` lists every mosque, favourites first under their own heading: nearest first with a position, otherwise
  by name. A search finds every word typed in the name or the place, whatever the
  apostrophes and case. A district narrows it and is kept in the address (`area`).
- A mosque without a position shows no distance and comes after the others, by name.
- One that is not active says so and comes last in its part, whatever its distance. Its page
  says so in place of hours and activities, and nobody can ask to manage it.
- Above the list and the map, a link leads to `/mosques/add` for a mosque that is missing.
- It credits OpenStreetMap, whose licence asks for it.
- Tabs switch between **List** and **Map**; the choice is kept in the address (`view=map`).
- `/mosques/<slug>` shows the photo, or a drawing of a mosque and that there is none yet, the type, the place, the
  distance when known, **Directions**, and the activities of the next 30 days with their
  details. Without a position it says that is not added yet, and has no **Directions**. An
  unknown address says the mosque is not in the list.
- The app's own words are translated. Names and activities are shown as written.

### Photos

- On its page the photo leads, right under the name: from edge to edge on a phone, as wide
  as the text elsewhere, 4:3 and at most 60% of the screen's height. The way back to the
  list is on its corner, on a plain ground; the name is not written over it. Its credit is
  right below. Without a photo the drawing stays small.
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
- One that is not active is a dimmed dot, and its card says so.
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
  district, and if they like its place, a pin on the map, its opening hours, whose it is
  (the government's unless they say so), a photo, and a map link or how to find it. Nothing about the
  sender is asked or kept, unless they tick that they look after it: then it carries a
  request to manage it, as below, and both are kept or neither.
- **Pin on the map** opens a full-screen map with the pin fixed in its middle; the map moves
  under it, and a tap moves there. It opens at the pin there is, else where the reader is when
  the app knows, else at the chosen district. **Use my location** goes to where they stand.
  Listed mosques are on it. A spot is taken only in Brunei and zoomed in until buildings show,
  and is kept to about a metre. When the map cannot load, the form can still be sent.
- The photo is drawn anew on the device (1280 px, with a small copy, 1 MB together), so that
  it does not tell where it was taken. It waits where only admins can open it, through a link
  that works for ten minutes, and is public only once an admin adds the mosque with it.
- As the name is typed, up to three listed mosques that match are shown, so none is sent twice.
- At most 30 are taken in an hour, and 200 may wait. After that the form says to try later.
- Admins see them on `/admin/mosques`. **Review** opens the mosque form filled in, with the pin,
  the hours, the owner and the photo, beside the reader's own words. All of it can be changed,
  and the photo left out. Saving it adds the mosque and the suggestion goes. **Delete** drops
  it. Either way no private copy of the photo stays.
- A request with a suggestion is shown beside it. Once the mosque is added it waits under its
  **Editors**, to be decided apart. Deleting the suggestion deletes it with its documents.

### Main editors and editors

- The one to ask is the **imam** of a government mosque, or the **owner** of a private one.
  The proof is the letter of appointment as imam, or proof of ownership. An admin checks that
  it fits.
- Every mosque counts as the government's until one of its editors says that it is private,
  under **Details**. For one that counts as the government's the form asks for the letter, and
  adds that a private one needs proof of ownership instead; for a private one it asks for that
  alone. Of a mosque that is only suggested it goes by what they chose in the form.
  With no mosque chosen it names both.
- Readers are not told whose a mosque is, as it may only be assumed. Saying it gives no rights.
- A mosque's page ends with a link for them. It opens `/mosques/request-editor` with that
  mosque chosen; another can be chosen there.
- It asks for a name, the email of a Google account and, if they like, how to check. No
  account is needed, and asking gives no access. It says who sees it and how long it is kept.
- It needs 1 to 3 documents of proof: photos or PDFs, 5 MB in total, known by their content
  and not their name. Photos are made smaller on the device (2000 px, about 900 KB). A send
  that fails keeps the form and the files, and nothing of it stays on the server.
- The answer is the same for one who asked before or is an editor already; asking again is
  another entry. At most 30 are taken in an hour, and 50 may wait.
- Admins see the requests first on `/admin/mosques`. **Approve** makes them a main
  editor of that mosque, removes all their requests for it and opens **Editors**, where the
  requests for that mosque stand too; **Make main editor** there does the same. **Decline** deletes that one. Both ask first, and both delete the
  documents for good.
- The documents are private. An admin opens one through a link that works for ten minutes.
- A main editor of a mosque adds and removes its editors under **Editors**, at most 10. They cannot
  add, change or remove a main editor, themselves included, and see neither requests nor documents.
  An editor cannot add others.
- Only an admin makes someone a main editor or an ordinary editor again. A mosque may have
  several main editors, who are listed first. Whoever is added by hand is an editor; adding one who is there
  already changes nothing. Editors stay when their main editor goes.
- The app sends no email. **Email the link**, beside each editor, opens the sender's own email
  app with the mosque's editor link written.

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

- `/admin/mosques` is for admins and mosque editors. It lists their mosques; an editor with
  one mosque goes straight to it.
- The list is searched by name or place, the way the readers' list is, and narrowed to the
  mosques without a location, a photo or hours, or not active, each with its count. A row
  says what its mosque lacks. The readers' suggestions stand above it.
- A chosen mosque is in the address, so the browser's Back returns to the list as it was
  left. Its parts are tabs: **Activities**, first; **Details**, with the photo, the hours,
  whose it is and, for admins, the mosque's own details; and, for admins and main editors, **Editors**. What was typed
  stays when the tab changes.
- **Copy editor link** copies the address of a chosen mosque and nothing else: no search and
  no tab. It gives no access; that is given under Editors. Where copying is blocked, the
  link is shown instead.
- Whoever has to sign in first still arrives at the mosque of the link. Its id waits in the
  tab's session storage, once, as Google returns only to addresses on a fixed list.
- Adding or changing an activity shows its form alone.
- An activity's image is sent when the activity is saved, made smaller on the device
  (1600 px, about 400 KB, so a poster can be read). When that fails nothing is saved, and
  the form keeps both. The image that is replaced or removed, and that of a deleted
  activity, is deleted with its small copy. It is kept apart from the mosque's own photo.
- When the server refuses someone, the page asks again who they are and what they look after,
  and closes what is no longer theirs: a mosque, **Editors**, or all of it.
- Every save is answered at the bottom of the screen. A failure stays until it is closed.
- Leaving a mosque or the page with unsaved changes asks first.
- **I'm at the mosque** fills in the position the device gives, and says how exact it is.
  Outside Brunei it is not used. **Pin on the map** is the same as for readers. Nothing is kept
  until it is saved.
- For their mosques, editors add, change and delete activities, call off or put back a day
  in the next 35, set or remove the photo, set or clear the opening hours, and say
  whether the mosque is the government's or private.
- Admins do so for every mosque, and also add one, change its name, type, district, place and
  position, make it active or not, give a new one its hours and owner at once, and add or remove its editors by Google account email.
- A mosque is active from the start. One that is not active is still listed, marked so;
  its activities are not shown to readers.
- A position is optional. Half a position, or one outside Brunei, is refused.
- The address of a mosque never changes after it is made, so shared links keep working.
- A photo is made smaller on the device (1280 px, about 250 KB) before it is sent, with its
  small copy. Those it replaces are deleted.
- The first list comes from `supabase/seed/mosques.sql`. What could not be confirmed is in it
  without a position, for an admin to add. Loading it again changes nothing that is there.

## Invariants

- The reader's position is never stored, sent to us or recorded in analytics. The link to
  a map app carries the mosque alone. The map service sees which area is looked at, never
  the position. The one exception is their own doing: a spot they pin and send is the mosque's,
  also when they stand there.
- The browser never writes to the tables. Every write goes through the `admin` function.
- Deny by default: an editor or main editor reaches the mosque actions only. The mosque of an activity is
  read from its stored row, never taken from the request.
- Who the editors are is never public. A main editor sees those of their own mosque.
- Who is a main editor is read from the stored rows, never taken from the request.
- The activities of a mosque that is not active are never public. Nor is a suggestion,
  its photo, or a request to be an editor.
- The `suggest` function is open to anyone and can only add a suggestion or a request.

## Acceptance criteria

- [ ] A weekly activity repeats across the end of a year, stops after its last day, and
      skips a day called off and only that day.
- [ ] After-prayer activities fall between the timed ones around that prayer.
- [ ] Home leads with the nearest mosque, leaves out what is over, and lists at most five
      others within 25 km.
- [ ] A mosque that is not active is on the list, last, and on the map, and never on Home.
- [ ] Home names three mosques at most, none twice.
- [ ] Without a position, and away, Home goes by the chosen district.
- [ ] Refusing the position leaves the page usable and says why.
- [ ] Offline, `/mosques` and Home show the last known data with a note.
- [ ] The device's storage never holds the position, only whether the reader uses it.
- [ ] After one tap, a reload finds the reader without another. After stopping or refusing,
      a reload does not look.
- [ ] No district is named at a border, outside Brunei, or without two mosques close by.
- [ ] Directions offers three map apps, and a fourth choice on Android only.
- [ ] An editor, and a main editor, is refused every other action, every change to another mosque,
      the analytics, and the tables themselves (`scripts/check-mosque-access.mjs`).
- [ ] An editor says whose their own mosque is, and no other; the public cannot, and saving the
      details leaves it. The form then asks for the proof that fits.
- [ ] A main editor adds and removes the editors of their own mosque only, loses that at once when
      removed or made an editor, and cannot touch a main editor. An editor can do none of it.
- [ ] Someone removed while the page is open loses it at the next refusal; removed from one
      mosque of two, they keep the other.
- [ ] The public can read neither editors, requests, suggestions nor the activities of
      mosques that are not active, and can write nothing but a suggestion or a request.
- [ ] A mosque without a position is listed last by distance and is never the nearest.
- [ ] Open and closed change at the exact minute; half the hours, or closing before opening,
      is refused; saving a mosque's details leaves its hours alone.
- [ ] A photo that is not our own names its author and licence; a new photo clears them.
- [ ] Favourites lead the list, the map and Home, survive a reload, and come back from a
      backup.
- [ ] On Home a favourite more than 25 km away does not lead.
- [ ] On a phone the photo touches both edges, nothing scrolls sideways, and it does not show
      beside the header while scrolling.
- [ ] Home downloads no full-size photo that has a small copy.
- [ ] The map leaves out mosques without a position and says how many there are.
- [ ] The hours, the owner and the photo of a suggestion arrive in the admin's form and on the
      mosque. The public and editors can never open the photo before that, and nothing of it is
      left when it is refused, deleted or left out.
- [ ] A pin arrives with the suggestion and fills in the admin's form. Half a pin, or one
      outside Brunei, is refused; without one it is sent as before.
- [ ] Opening Home, the list or a form downloads neither the map library nor map data.
- [ ] A map that cannot load leads to the list.
- [ ] On the admin page a mosque is found by part of its name or place; Back returns to the
      same search, filter and row.
- [ ] The copied editor link holds the mosque only. Opened signed out, it leads to that mosque
      after signing in, once; an editor of another mosque does not see it.
- [ ] Leaving with unsaved changes asks; after saving it does not. Changing the tab keeps them.
- [ ] An activity's image opens whole from its small copy, and only then is it downloaded.
- [ ] A path of another mosque, or of a mosque's own photo, is refused as an activity's
      image. Saving without naming an image keeps the one there is.
- [ ] A request gives no access until it is approved, then to its own mosque only. A mosque
      that is not active is refused.
- [ ] Its documents cannot be listed, opened or added by the public or an editor, and none is
      left once it is decided or when sending fails.
- [ ] A suggestion with a request is kept whole or not at all. The request gives no access when
      the mosque is added, only when approved, and leaves with a deleted suggestion.
- [ ] A suggestion is seen by admins only, and becomes a mosque only when one saves it.

## Interfaces

- Core: `favouriteMosques`, `activityOccurrences`, `isOver`, `nearestMosques`, `distanceKm`, `mosqueDigest`.
- Data: `fetchMosqueRows`, `toMosques`, `toActivities`, `validateActivity`, `validateMosque`,
  `validateSuggestion`, `validateApplicant`, `validateEditorRequest`, `validateProofs`, `proofType`.
- `admin` actions: `mosques.list`, `activity.save`, `activity.delete`, `activity.cancel`,
  `photo.upload`, `photo.set`, `hours.set`, `owner.set`; for admins and main editors `editor.add`, `editor.remove`; for
  admins `mosque.save`, `suggestion.delete`,
  `request.delete`, `request.proof`.

## Out of scope

- Reminders, sign-ups, several photos and an offline map.
- Mosques in the extension, VS Code, Raycast and terminal shells.

## Changelog

- 2026-12-30 — initial version.
- 2026-12-31 — Directions asks which map app to open; a mosque may be shown without a
  position; readers suggest missing ones; opening hours; active or not; photos from
  Wikimedia Commons with their credit; a map; favourites; small photos on Home;
  the use of the location is remembered; the admin page is searched, in tabs, and warns
  about unsaved changes; an activity may have an image; people may ask to be an editor,
  with documents of proof; imams and owners ask, also for a mosque they suggest, and add
  their own editors, and lose at once what is no longer theirs; editors say whether a
  mosque is private; its spot is pinned on a map; a
  suggestion holds all the details, with a photo.
