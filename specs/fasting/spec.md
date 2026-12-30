# Fasting — spec

- **Status:** active
- **Context:** core domain
- **Code:** `packages/core` (rules), `apps/web` (view and device storage)
- **Depends on:** Prayer Times (Hijri months in force)

## Purpose

Keep count of the Ramadan fasts a reader missed, year by year, and plan the days
to repay them before the next Ramadan. During Ramadan the reader logs each day,
and what they log becomes what they owe.

## Ubiquitous language

Terms from [`../glossary.md`](../glossary.md): **Missed fast**, **Repayment**,
**Hijri date**, **Moon sighting**.

## Behavior

### Missed fasts

- A reader records missed fasts for any Hijri year up to the latest Ramadan
  begun: a number (0–30), with no need to know which days.
- From Ramadan **1448** on, the dates missed can be marked too, from its first day.
  Marking and the number can be used together; earlier years take only a number.
- In Ramadan each day so far can be logged as **fasted** or **missed**, changed,
  or cleared. Any year whose dates can be marked can be corrected later: a tap
  marks a day missed, another clears it. A day not logged counts as neither, and is
  shown as not logged. A day to come cannot be logged.
- The year's missed count is its days logged as missed plus the days entered
  without a date, at most 30. Neither part changes the other: a reader who recalls a
  date marks it and takes one off the number. The number never brings the count
  below the days logged as missed, nor below the days already repaid.
- A logged day that a moon sighting later places outside that Ramadan stops
  counting.
- A year with nothing recorded can be removed.
- A year whose missed fasts are all repaid can be **archived**, and restored. Its
  records stay, and its dates stay taken. While it owes a fast again it is not
  archived.

### Repayments

- A repayment is one date that counts towards one year, which the reader chooses.
  A date holds one repayment at most.
- The order to repay in is the latest Ramadan begun, due before the next one, then
  the other years from the oldest. It holds only years with a day still to plan, and
  it is a suggestion: the reader may choose any of them.
- Today or a later date is **planned**. A past date is recorded as **repaid**.
- A planned day is repaid only when the reader confirms it, from that day on.
  Answering that they did not fast frees the date.
- What is left for a year is its missed count less the days repaid, never below
  zero. A year never has more days planned than left; when its count drops, its
  latest planned days go.
- Repayment days run from the day after the latest Ramadan to the eve of the next.
  1 Syawal and 10–13 Zulhijjah cannot be picked, because fasting is forbidden, and
  neither can any day of Ramadan.
- Planned days from tomorrow to three days ahead are **upcoming**, soonest first.
- A planned day that a moon sighting moves onto a day that cannot be fasted is
  flagged for another day, and is never asked about or listed as upcoming.

### Dates

- Hijri dates come from the Hijri months in force. Outside the months known, and
  on a possible 30th of the last one, they come from the Umm al-Qura calendar and
  are **estimated**. The rules work with no Hijri months at all.
- A Ramadan is named by its Hijri year with the Masihi year beside it, or both
  Masihi years when it crosses New Year: 1447 (2026), 1419 (1998/1999).
- The next Ramadan's first day is **tentative** until its moon sighting is recorded.
- The dates of a past Ramadan can be marked only while its month is known. An
  estimated one could be a day out, so only its number can be entered.

### Storage

- Everything is stored on the device. Nothing recorded here is sent to us, and analytics
  sees only that the page was opened. It goes to the reader's own cloud only if they
  connect one.
- It is kept, backed up and restored as [personal data](../personal-data/spec.md).
- Stored data that does not read as valid is dropped entry by entry; it never
  breaks the page.
- Two copies merged can plan more days than a year has left; its latest planned days go.
- When saving fails the reader is told.

## Invariants

- No repayment counts twice, or towards two years.
- The core rules are pure: today's date and the Hijri months are passed in.

## Acceptance criteria

- [ ] Logging a missed day raises that year's count by one; changing it to fasted
      lowers it again.
- [ ] Ramadan 1447 takes only a number; 1448 takes dates from its first day, and still
      does once 1449 has begun.
- [ ] Two dates marked and a number of 3 make 5 missed; changing one part leaves the
      other as it was, and together they stop at 30.
- [ ] The number entered for a year stays at or above its logged and repaid days.
- [ ] Days planned for one year leave another year's balance alone.
- [ ] A planned day changes the balance only once confirmed, and a declined one is
      free again.
- [ ] A year with 2 days left takes 2 planned days and no third.
- [ ] Lowering a year's count drops its latest planned days first.
- [ ] Ramadan, 1 Syawal, 10–13 Zulhijjah and the days past the next Ramadan's eve
      cannot be picked.
- [ ] A sighting that moves 1 Syawal onto a planned day flags it.
- [ ] The next Ramadan is tentative before its sighting is recorded and not after.
- [ ] With no Hijri months the next Ramadan is estimated and says so.
- [ ] A day planned 3 days ahead is upcoming; 4 days ahead, today or confirmed is not.
- [ ] Ramadan 1419 is named with both 1998 and 1999.
- [ ] Owing 1444, 1446 and 1447 in 1448 before Ramadan, the order is 1447, 1444,
      1446; once every day of 1447 is planned it starts at 1444.
- [ ] Only a fully repaid year can be archived; clearing one of its days brings it
      back.
- [ ] Corrupt stored data yields the valid entries, or an empty log.

## Interfaces

`FastingLog`, `parseFastingLog`, `setMissed`, `removeYear`, `setArchived`, `logDay`, `ramadanDays`,
`toggleRepayment`, `answerRepayment`, `yearBalances`, `repaymentStatus`, `repaymentOrder`,
`ramadans`, `ramadanMasihiYears`, `upcomingRepayments`, `hijriDayOf`, `canRepayOn`.

## Out of scope

- Fidyah, and rulings on who must repay or how.
- Reminders for planned days.

## Changelog

- 2026-12-29 — initial spec: missed fasts by year, planned repayments, the Ramadan
  log, and the dates missed from Ramadan 1448 on.
