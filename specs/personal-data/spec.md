# Personal data — spec

- **Status:** active
- **Context:** supporting domain
- **Code:** `packages/core/src/personalData.ts` (rules), `packages/data/src/cloud.ts` (the
  reader's cloud), `apps/web` (device storage, `/your-data`, `server/api/cloud`)
- **Depends on:** Fasting, Tasbih, Mosques and Recitations, which describe their own data

## Purpose

Keep what a reader records in the mini apps safe: on the device first, and in a
backup file they can carry to another one, and, if they choose, in their own Google
Drive or OneDrive, which keeps their devices in step. A mini app describes its data once and
gets saving, backup and sync with it.

## Ubiquitous language

- **Personal data** — what a reader records in a mini app: missed fasts, the zikir they set
  up, their favourite mosques, their own recitations.
  Settings such as the theme and the district are not personal data.
- **Entry** — the smallest part that changes by itself, such as one logged day. It has a
  value and the time it last changed. A removed entry is kept, without its value, as
  **deleted**.
- **Backup** — one file with the entries of every mini app.
- **Online copy** — the app's folder in the reader's own cloud, with one file per device
  and one that names the copy.

## Behavior

### Entries

- A mini app says how its data becomes entries and back. What does not read as valid is
  dropped entry by entry.
- Saving gives a new time only to the entries that changed. The time is always later than
  the one before, whatever the device clock says.
- Two copies are **merged** entry by entry: the later change wins, a deletion included.
  The order of merging never changes the result.
- Data saved before entries existed is taken over as it was, as older than any change made
  since. The old copy goes only once the new one is saved.

### Device

- Everything is kept on the device and works offline. A change in one tab shows in the
  others.
- When saving fails the reader is told, and the data lasts until the app is closed.

### Backup

- `/your-data` names each mini app with something recorded, and what it holds.
- **Save a backup** downloads one readable file with the live entries. The page says to
  keep it private. With nothing recorded it is disabled.
- **Open a backup** first shows when it was saved, what is in it and how many items it
  would add or change. Nothing changes until the reader chooses **Restore**.
- Restoring never deletes. An item missing on the device comes back, also one deleted
  since; an item on both keeps the later change.
- A file that is not a backup, is damaged, or comes from a newer version of the app is
  refused with a reason. Entries of a mini app this version does not know are ignored.

### Sync

- Off until the reader connects **Google Drive** or **OneDrive** on `/your-data`, one at a
  time. A cloud is offered only when its sign-in is set up on the server.
  General text names no cloud, so it holds whichever are offered; the privacy page names
  each one and changes when another is set up.
- The app asks for its own folder alone: the hidden app folder of Google Drive, or its
  folder under Apps in a personal OneDrive. It does not ask for a name or an email.
- Data goes straight between the browser and the cloud. The server only trades sign-in
  codes and tokens. It stores none; the lasting sign-in is encrypted in a cookie that page
  code cannot read. The page gets a key that lasts about an hour, kept in memory.
- Each device writes only its own file, then reads and merges all of them, so two devices
  cannot overwrite each other. Nothing is written when nothing changed.
- A connected device syncs when the app opens, soon after an edit, on coming back to the
  app and when the connection returns. An edit still waiting is sent at once on leaving
  the app; a phone may cut that short, and then it goes on coming back.
- While `/my-zikir`, missed fasts or `/your-data` is on screen and online, it also looks for
  changes from other devices every 20 seconds. No other page does.
- Those pages say whether the device is in step: **Syncing** from an edit until it is
  sent, **Synced**, **Offline**, or **Not synced** when it needs attention. The regular look
  does not show unless it finds a problem. Only a problem is read out.
- The page says when it last synced and what stopped it: offline, signed out, cloud full,
  a newer app elsewhere, or a failure. None of these changes the data on the device.
- **Disconnect** forgets the sign-in on this device and keeps the data. The permission is
  not withdrawn at the provider, which would sign out the reader's other devices.
- **Delete online copy** asks first, then deletes every file and disconnects. Another
  device finds the copy it joined gone, says so and puts nothing back until the reader
  connects it again.
- A damaged file is passed over; its own device writes it again.

## Invariants

- Personal data and lasting sign-ins never reach page logs, server logs or analytics. An
  arrival from a provider's sign-in page is not recorded as a referrer.
- Personal data is never sent to our server.
- Restoring the same file twice changes nothing the second time.
- The rules are pure: the time is passed in.

## Acceptance criteria

- [ ] Merging gives the same result in any order, and once or twice.
- [ ] Changes to different dates on two copies are both kept; on the same date the later
      one wins.
- [ ] A deleted entry stays deleted after merging with an older copy, and comes back when
      restored from a backup.
- [ ] A change made on a device whose clock is behind still wins over the entry it changed.
- [ ] Missed fasts saved by an earlier version are still there.
- [ ] A backup restored on an empty device gives the same data.
- [ ] A damaged file, any other file and a newer version's file are refused and change
      nothing.
- [ ] Two devices edited offline end up the same once both have synced, deletions included.
- [ ] Two devices left open side by side follow each other without a tap.
- [ ] A change follows the reader who switches at once from one device to another.
- [ ] After the online copy is deleted no device puts its data back by itself.
- [ ] A reply to a sign-in this browser did not start, or one too late, connects nothing.
- [ ] A sign-in cancelled, ended or without the permission says so and keeps the data.
- [ ] Without any cloud set up `/your-data` shows no sync.
- [ ] With storage full or blocked the reader is told.

## Interfaces

`PersonalData<T>`, `Entries`, `stampEntries`, `mergeEntries`, `restoreEntries`,
`liveValues`, `parseEntries`, `cleanEntries`, `createBackup`, `parseBackup`. `CloudFolder`, `joinCopy`, `syncCopy`,
`deleteCopy`. `GET /api/cloud`, `GET /api/cloud/<provider>/connect` and `/callback`,
`POST /api/cloud/token` and `/disconnect`.

## Out of scope

- Settings, caches and which guides were seen.
- Work and school Microsoft accounts.

## Changelog

- 2027-01-01 — own recitations.
- 2026-12-31 — favourite mosques.
- 2026-12-29 — initial spec: entries, merging, and a backup file, and sync through the reader's own cloud.
