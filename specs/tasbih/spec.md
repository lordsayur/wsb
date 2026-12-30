# Tasbih — spec

- **Status:** active
- **Context:** core domain
- **Code:** `packages/core/src/zikir.ts` (rules), `apps/web` (`/tasbih`, `/my-zikir` and the
  counts on the device)
- **Depends on:** Personal data, which keeps the list of zikir

## Purpose

Count zikir: freely, or a zikir the reader set up, whose limits follow one another without
a look at the screen between them.

## Ubiquitous language

- **Free count** — a plain count with no end.
- **Zikir** — a name and one or more limits, in order.
- **Limit** — a name and how many times to recite it.
- **Sample** — a zikir that ships with the app.

## Behavior

### Counting

- `/tasbih` starts at the free count. The reader picks a zikir from the list above the
  device, and the choice is remembered on the device.
- The free count goes from 0 to 9999. It rings at every multiple of its step, 100 unless
  changed; zero never rings.
- With a zikir chosen the page shows the limit being counted, the count out of its target
  and, with several limits, which part it is.
- The count that reaches a limit rings, and the next limit starts at zero at once, so its
  name can be read. Ringing is a ring on the key and three quick pulses, and a
  device notification when those are on: the limit, then the next one. The page takes its
  own notification back after 5 seconds, again after 35, before the next one, and when it is
  opened or returned to; a browser that cannot do so keeps it. Others are left alone.
- Every count asks for a short vibration. An iPhone has none on the web, so there a native
  switch lies invisible behind the page and each tap flips it, which ticks where the system
  allows. It allows one tick for each tap and none by script, so that tick is the same at a
  limit. Without either, counting is the same.
- A name in Arabic letters is shown in the face of the Quran verses, in its own direction.
- After the last limit the zikir is **complete** and further counts do nothing until
  **Start again** or a reset.
- Subtracting at the start of a limit goes back to the last count of the one before.
- A reset offers the start of the limit being counted, the start of the one before and the
  beginning. Places that are the same are offered once. With only the beginning to go to it
  asks first, unless the zikir is complete. **Start again** goes to the beginning.
- Each zikir keeps its own place when another is chosen. When its limits change, the place
  stays within the new ones.
- A chosen zikir that no longer exists gives way to the free count.

### My zikir

- `/my-zikir` lists the samples, then the reader's own, oldest first. Each can be counted,
  edited or deleted; deleting asks first. Saving returns to the list, which says so.
- A name has up to 60 characters. A zikir has 1 to 20 limits of 1 to 9999. A single limit
  may go without a name and then shows the name of its zikir; among several each needs one.
- 50 zikir can be kept in all.
- The samples are **Tahlil** (100) and **Zikir Fatimah** (سُبْحَانَ اللهِ 33, الْحَمْدُ لِلّٰهِ 33,
  اللهُ أَكْبَرُ 34, in Arabic in every language). Their own names follow the app's language
  until edited. A deleted sample does not
  come back.

### What is kept where

- The list of zikir is personal data: it is backed up and synced, one entry for each. An
  unedited sample is not stored and a deleted one is stored as deleted.
- Counts, the zikir chosen and the step stay on the device. They are in no backup and are
  never synced.

## Invariants

- Counting sends nothing.
- A count saved by an earlier version stays the free count.

## Acceptance criteria

- [ ] Zikir Fatimah goes 33, 33, 34, rings three times and stops at complete.
- [ ] Subtracting steps back over a limit.
- [ ] Reaching a limit gives three pulses and one notification, which is gone after 5
      seconds where the browser allows; a prayer notification stays.
- [ ] A reset goes to each place it offers, and cancelling keeps the count.
- [ ] A tap counts once, with the switch and without it.
- [ ] Fast tapping over a limit loses no count.
- [ ] A zikir added, edited or deleted on one device reaches the other.
- [ ] Counting starts no sync.
- [ ] A zikir without a name or with a number out of range is refused, and the page says so.

## Interfaces

`Zikir`, `ZikirBook`, `ZIKIR_SAMPLES`, `parseZikir`, `listZikir`, `removeZikir`, `zikirData`,
`zikirPosition`, `limitReached`, `resetChoices`.

## Out of scope

- Adding up counts from several devices, and a history of what was counted.

## Changelog

- 2026-12-30 — initial spec: zikir with limits; the counts stay on the device.
- 2026-12-30 — the notification at a limit is taken back; a reset can go back one limit.
