# Recitations — spec

- **Status:** active
- **Context:** core domain
- **Code:** `packages/core/src/recitation.ts` (repeating), `packages/data/src/recitation`
  (`text.ts` blocks, `own.ts` a reader's own), `apps/web` (`/recitations`)
- **Depends on:** Yasin and tahlil (how a text is read and counted), Quran Ayat (the corpus),
  Personal data (keeping and syncing)

## Purpose

Put together a recitation of one's own from ayahs and free text, read it like Yasin and
tahlil, and hand it to someone else.

## Ubiquitous language

- **Recitation** — a named list of blocks, read from top to bottom.
- **First-party recitation** — one the app brings: Yasin and tahlil, the twelve doa, and the doa
  admins add. It has the same blocks and the same editor as a reader's own.
- **Own recitation** — one a reader made, or kept after someone shared it.
- **Block** — ayahs of one surah, or free text, with an optional title; or a heading.
- **Heading** — a block that only names what follows it, until the next heading.

## Behavior

### Blocks

- One editor serves readers and admins. A recitation takes up to 300 blocks; they can be added,
  moved and deleted.
- A block has an optional title and a type:
  - **Quran**: a whole surah, or a range of its ayahs. What is kept is the reference, never the
    words. Above it stands which surah and ayahs it is: under the title when there is one, else
    under the name of the surah. It can be turned off for the block. A block that starts at ayah 1
    opens with the basmalah, except Al-Fatihah and At-Tawbah.
  - **Free text**: up to 12,000 letters. In own recitations and admins' own doa it may be in any
    writing, and each line runs the way of its own. The booklet's sixteen texts stay Arabic.
  - **Heading**: one line of up to 120 letters in any writing, with no title, repeat or label. Not
    offered in Yasin and tahlil, whose four parts are its outline.
- Switching the type and back loses nothing while the editor is open.
- **Repeat** is one of three: not at all, the whole block, or some of its words. A count is 1 to
  1000, and one is no repetition.
- Words are chosen with two taps, the first and the last; an ayah's number takes the whole ayah.
  A block can have several, which never overlap: a new one replaces those it touches. They stay on
  their words while the text around them is edited, and go when other ayahs are chosen.
- Repeated words are read inside their paragraph, tinted and with a counter after the last one, as
  the booklet's repeated sentences are.
- Labels (for a man, for a woman) and what follows an ayah are offered to admins only.

### Headings

- A recitation or doa with a heading has the **outline** of Yasin and tahlil under the header: its
  headings in order, the one being read marked. Before the first heading none is marked.
- A tap goes to the heading and marks it, also when it is too near the end to reach the top.
- More headings than fit scroll sideways, and the marked one stays in sight.
- A heading is kept as text with a mark, so an app from before headings shows it as free text.

### Own recitations

- `/recitations` lists the reader's own, newest first, then the first-party ones.
- `/recitations/read?id=` reads one, with paper, size, counters and reset as in
  [`../yasin-tahlil/spec.md`](../yasin-tahlil/spec.md). `/recitations/edit` makes or changes one.
  It needs a name. Leaving with unsaved changes asks first.
- They are personal data: kept on the device, in the backup file, and in the reader's own Google
  Drive when it is connected. See [`../personal-data/spec.md`](../personal-data/spec.md). Each is an
  entry, so two devices can change different ones.
- Ayahs the bundle lacks are fetched and then kept for offline. Without them the page says so and
  offers to try again; a text is shown whole or not at all.

### Sharing

- **Share** opens the phone's share sheet with a message, or copies it where there is none; **Copy
  as text** always copies it. The message has the name, a link and how to import it. The whole
  recitation is in the link, compressed, after the `#`, so no server receives it.
- Once the link is longer than a chat message takes, **Share** sends the message as a small text
  file.
- **Import** on `/recitations` takes the pasted message, the link or its code alone, or that file.
  A link opens in the browser, which on an iPhone keeps its data apart from the installed app, so
  pasting is how a recitation gets into the app. In a browser the shared page says so and offers
  the text to copy.
- `/recitations/shared#…` shows what was sent, says that nobody checked its text, and offers to
  keep it. Keeping makes a separate copy: later changes by either side do not reach the other. One
  already kept is offered to open instead.
- A link that is cut short, damaged or unfolds without end is refused with a reason. What arrives
  passes the same checks as what is typed.

## Invariants

- No ayah is typed by hand or carried in a link as words.
- An own or shared recitation reaches neither our server nor analytics; its id is in the query,
  which analytics drops.

## Acceptance criteria

- [x] Splitting a block at its repeated words loses no word and no line.
- [x] Repeated words stay on their words when text is put in, changed or taken out around them.
- [x] A heading keeps its words and nothing else, and no paragraph carries on from it.
- [x] An own recitation comes back unchanged from storage, a backup and a link.
- [x] Two made on two devices are both there after merging.
- [x] A cut, changed or endless link shows a reason and keeps nothing.
- [x] Opening a shared link sends its content to no one.
- [x] The booklet's texts still refuse Latin letters.

## Interfaces

`RepeatedWords`, `addRepeat`, `moveRepeats`; `TextBlock.title`, `TextBlock.section`, `TextBlock.repeats`, `textWords`;
`OwnRecitation`, `recitationData`, `packRecitation`, `unpackRecitation`, `sameRecitation`.

## Out of scope

- A public gallery, or editing one recitation together.
- Translation or audio of the ayahs.
- Repeating a group of blocks as one.

## Changelog

- 2027-01-01 — headings, and the outline they make.
- 2027-01-01 — import by pasting, and copy as text.
- 2027-01-01 — initial spec.
