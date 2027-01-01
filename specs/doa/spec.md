# Selected doa — spec

- **Status:** active
- **Context:** core domain
- **Code:** `packages/data/src/recitation/doa.ts` (text), `apps/web` (`/doa`, `/doa/<id>`)
- **Depends on:** Yasin and tahlil (blocks, and how a long text is read)

## Purpose

Find one of the prayers commonly read in Brunei and read it in comfort.

## Behavior

- The twelve prayers of the chapter *Doa-Doa Pilihan* in Takaful Brunei's booklet (2019),
  pages 69–107, in its order: Kanzul ‘Arasy, Peliharakan Sultan dan Negara, Selamat,
  Kesyukuran, Lepas Jamuan, Tolak Bala, Hajat, Nisfu Sya‘ban, Akhir Tahun, Awal Tahun,
  Istikharah and Penutup.
- Admins can change or hide them and add doa of their own, which follow the twelve, oldest
  first. See [Editing](../yasin-tahlil/spec.md#editing). An own doa has a name in Malay and
  optionally in the other languages, which show the Malay one without, and its page does not
  name the booklet.
- `/doa` lists them by name. `/doa/<id>` shows one, and at its end offers the list and the
  next prayer. An unknown or hidden id goes
  to the list; for an id that is not the booklet's only after the published ones were read.
- A prayer is read like Yasin and tahlil: same paper, size, rules and counters, all shared.
  See [`../yasin-tahlil/spec.md`](../yasin-tahlil/spec.md).
- Wording follows the booklet, its Jawi words in the Sultan's prayer included. Two spellings
  differ: the long *a* of *al-akhirah* and *al-akhir*, printed like a short one, is written
  out, and the small linking nun is left out.
- Arabic only: the booklet's meanings, virtues and instructions are left out. One stays, in
  the app's language: what to say in Doa Hajat for someone else's need.
- The booklet's text is part of the page's own bundle, so it works offline. An admin's own doa
  needs a connection once.

## Acceptance criteria

- [x] All twelve are there in order, each from its basmalah.
- [x] Kanzul ‘Arasy has its 102 lines.
- [x] An unknown or hidden id opens the list.
- [x] An own doa opens by its address, also offline after the first time.

## Interfaces

`DOA`, `DOA_TEXTS`, `DOA_IDS`, `DoaId`.

## Out of scope

- Meanings, rumi and audio.
- The booklet's wirid, ratib, salawat and sunat prayers.

## Changelog

- 2027-01-01 — initial spec.
- 2027-01-01 — admins can edit, hide and add doa.
