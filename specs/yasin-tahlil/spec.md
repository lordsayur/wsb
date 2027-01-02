# Yasin and tahlil — spec

- **Status:** active
- **Context:** core domain
- **Code:** `packages/core/src/recitation.ts` (rules), `packages/data/src/recitation`
  (text), `apps/web` (`/yasin-tahlil`)
- **Depends on:** Quran Ayat (the corpus the ayahs are copied from), Tasbih (how a count
  is kept within its target)

## Purpose

Read Yasin, tahlil and their prayers from beginning to end, the way it is done in Brunei,
and count each repetition without leaving the text.

## Ubiquitous language

- **Part** — Yasin, Doa Yasin, Tahlil or Doa Tahlil.
- **Block** — one thing to recite: ayahs, or a text of the booklet.
- **Repetition** — a block recited more than once, with its target.
- **Place** — the block or ayah the reader has reached.
- **Draft** — a text an admin has saved and readers do not see.

## Behavior

### The text

- Wording, order and counts follow Takaful Brunei's booklet *Yaasin, Tahlil Arwah dan
  Doa-Doa Pilihan* (2019), pages 2–43, which the page names. What it recites before and
  after Surah Yasin belongs to the Yasin part.
- Ayahs, also the parts of them that are recited, come from the app's Quran corpus and are
  shown in the same face as the Quran verse challenge. Each ends with its number.
- The basmalah that opens a surah stands on its own line.
- Arabic only. Titles and controls follow the app's language.
- Where the booklet has a wording for a man and one for a woman, both show, each labelled,
  with dots for the name.

### Reading

- `/yasin-tahlil` is one page. The header's nav row stays at the top with the **outline** of
  the four parts under it; the title scrolls away. The outline marks the part being read and
  jumps to one.
- **Aa** in the header opens how the text looks, with the text still in sight:
  - five sizes of the Arabic text. Changing it keeps the line being read where it is.
  - the **paper**: the same colour as Home's backdrop, sepia, white, green, grey, night, or a colour of the reader's own. Each
    paper has a soft ink of at least 7:1; for an own colour the ink is chosen, never below
    4.5:1. Until one is picked it follows Home.
- The paper colours the whole page with its header and menus, and no other page. Size and
  paper are kept in a cookie (`wsb.reading`), so the first paint has them.
- A faint rule runs under every line of Arabic text and follows its size.
- A text that the booklet prints as one paragraph is one paragraph, repetitions included, and
  one block in the editor unless it goes from free text to ayahs.
- The place is remembered. The next visit opens at the top and offers to continue from
  it; nothing scrolls unless asked.
- The booklet's text is part of the page's own bundle, so it is there at once and offline.

### Counting

- Each repetition has a counter: a small pill with the count and the target. For a
  **sentence** it follows the last word, in the line. For a **passage** with
  a title of its own, such as a surah, it stands below it. What repeats is tinted: the words
  of a sentence, or the whole passage with its basmalah.
- A tap on the pill or on the tinted words counts, and the words flash. Scrolling from them,
  or holding them to select text, counts nothing. Holding the pill, a right click or the down arrow opens a menu with **minus
  one** and **reset**; the tap that ends a hold counts nothing. That reset does not ask.
- The pill keeps its size from the first tap to the last and never makes a line taller, so
  counting never moves the page. At the target it is filled, shows a tick, and further taps
  do nothing.
- Each tap asks for a short vibration, and for a longer one at the target. An iPhone instead
  ticks, as in [`../tasbih/spec.md`](../tasbih/spec.md), for a tap that counts on the pill or
  on the words; the tick at the target is the same.
- From the first count on, the header has **reset all counts**, in the place of the guide
  button, so nothing moves. It asks, then clears this page's counts and stays at the line being
  read. A doa's page has it too. Each page clears only its own counts.
- **Start again**, at the end of the text, asks, then clears the page's counts and the place.
- Counts last for the day they were made. They stay on the device and are separate from
  `/tasbih`.

### Editing

- `/admin/recitations` lists the four parts, the twelve doa and the doa admins added, each
  with how it stands: as in the booklet, edited, hidden, or with a draft. Admins only; a
  mosque editor is refused.
- A text is a list of blocks, changed in the editor that readers have for their own; see
  [Blocks](../recitations/spec.md#blocks). Admins also set a block's label and what follows an
  ayah, and name or hide a doa. The four parts are always shown.
- An ayah is chosen by surah and number. What is stored is the reference, never its words;
  the function refuses a block that has both.
- What the booklet quotes in the corpus' own spelling is such a reference (Doa Yasin:
  37:180–182, Doa Tahlil: 89:27–30), shown with a star or nothing in place of the numbers.
  Where the booklet spells or adapts an ayah in its own way it is ordinary text.
- **Save draft** changes nothing for readers. **Publish** puts the draft in place of what they
  had. **Preview** shows it as they will see it. **Discard** drops the draft. **Restore booklet
  text** fills the editor with the original, to be saved and published like any change.
- A change made from an older version than the one stored is refused, so one admin never
  overwrites another unseen.
- The booklet's texts are Arabic script only; an admin's own doa takes any writing. Up to 12,000 letters to a block and 300 blocks to a text; a
  count is 1 to 1000. Invisible characters and doubled spaces are taken out.
- A reader gets the bundle's text first, then the device's copy of what is published, then a
  refresh. Once the page has been scrolled a refresh waits for the next visit, so the text
  never changes under the reader.
- A published text that cannot be read whole, for a missing ayah too, counts as none: the
  booklet's shows. Ayahs the bundle lacks are kept on the device with the text.
- A block keeps its id when it moves, and a new one gets an id of its own, so counts and the
  place stay with their words.

## Invariants

- No ayah is typed by hand: each is the corpus' text or a run of whole words from it.
- Counting and reading send nothing.

## Acceptance criteria

- [x] Yasin runs from ayah 1 to 83, and every ayah equals the corpus.
- [x] The repetitions are 11, 21, 21; 3, 3; 3, 3, 3, 3, 100, 2, 33, 33, 10, 2; and 3.
- [x] A count stops at its target and at zero.
- [x] Counts are gone the next day; the place stays.
- [x] The pill keeps its size from the first tap to the last, and a hold counts nothing.
- [x] A tap on a repeated sentence or passage counts one; a hold, a scroll and a tap on other
      text count none.
- [x] Every paper reads at 7:1 or better, and any own colour at 4.5:1.
- [x] The largest text needs no sideways scrolling on a phone.
- [x] All sixteen booklet texts come back from storage unchanged.
- [x] A draft is readable by admins only, and nobody writes the table directly
      (`scripts/check-text-access.mjs`).
- [x] A stale save or publish is refused and changes nothing.
- [x] Typed ayahs, Latin letters and ayahs that do not exist are refused.
- [x] A broken published text leaves the booklet's in place.

## Interfaces

`RecitationPart`, `RecitationBlock`, `RecitationVerse`, `stepRepeat`, `repeatDone`,
`paragraphs`; `RECITATION`, `RECITATION_TEXTS`, `RECITATION_ATTRIBUTION`; `TextContent`,
`validateText`, `toBlocks`, `toTexts`, `fetchTextRows`.

## Out of scope

- Rumi, translation and recitation audio.
- Names of the deceased.
- Older versions of an edited text: only the booklet's and the published one are kept.
- The booklet's twelve selected prayers: [`../doa/spec.md`](../doa/spec.md). The rest of it.

## Changelog

- 2027-01-01 — initial spec.
- 2027-01-01 — add Editing: every text can be changed from `/admin/recitations`.
- 2027-01-01 — a tap on the repeated words counts, and repeated passages are tinted too.
- 2027-01-01 — a surah's ayahs stand under its name; the editor is shared with readers.
- 2027-01-01 — reset all counts from the header; the paper follows Home until one is picked.
