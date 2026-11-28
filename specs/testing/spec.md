# Testing — spec

- **Status:** active
- **Context:** cross-cutting (not a bounded context)
- **Code:** `packages/core`, `packages/data`, `apps/web`
- **Depends on:** Core, Data, Web specs

## Purpose

Make the acceptance criteria in the context specs executable, and make
components testable without booting Nuxt. TDD applies to core; stories are the
component tests.

## Behavior

### Unit tests

- Domain logic (core) and the data port are tested with Vitest in node.
- Tests reference the spec they cover.
- Core is written test-first.

### Component tests (Storybook)

- Every atom, molecule and organism has a co-located `*.stories.ts`.
- Stories cover default, loading, error and edge states.
- Interactive stories use a `play` function with `userEvent`, `expect` and `fn`.
- Stories run headless in Chromium via Vitest browser mode and
  `@storybook/experimental-addon-test`.
- `pnpm test` runs unit + story suites; a failing story fails the suite.
- Components must not depend on the Nuxt runtime. Shell dependencies are
  injected; stories provide fakes.

### UI slop gate

`pnpm slop` (`scripts/slop.mjs`, rules in `scripts/slop-rules.mjs`) scans
`apps/web/app/**/*.vue` and the locale files, prints `path:line: rule — message`
and exits 1 on any finding. CI runs it before the tests. The guidance behind it
is the vendored `no-ui-slop` skill (`.agents/skills/no-ui-slop/`).

| Rule | Flags | Fixable |
| --- | --- | --- |
| `off-scale-radius` | a raw `border-radius` instead of a `--radius-*` token | yes |
| `off-token-colour` | a hex, `rgb()` or `hsl()` literal (neutral black and white scrims are fine) | no |
| `undefined-token` | `var(--x)` where `--x` is declared nowhere | no |
| `decorative-chrome` | `backdrop-filter` and `conic-gradient` | no |
| `emoji-as-icon` | an emoji in markup or a locale value | no |
| `placeholder-copy` | lorem ipsum, bare "Submit"/"Get started", filler words, stacked `!`, repeated em dashes in locale values | no |
| `missing-state-story` | a component with a `loading`, `busy` or `error` prop that no story sets | no |

- `pnpm slop:fix` rewrites only fixable findings; judgement calls stay report-only.
- The wall scene files are exempt from colour rules (their colours match the
  photographic textures). Anything else needs a `slop-ok: <reason>` comment on
  the line, the line above, or in its rule block, and the reason is required
  reading in review.
- `scripts/slop-rules.test.mjs` pins each rule and asserts the repository is clean.

## Invariants

- No story reaches the network.
- A component without stories is unfinished.
- A behavior change without a spec and test change is a bug.

## Acceptance criteria

- [x] `pnpm test` runs core, data, and the web unit + story suites.
- [x] Selecting Belait in the app yields +3 minutes on every entry.
- [x] A story asserts the district selector emits a selection.
- [x] A story asserts the eight rows render in order.
- [x] A story asserts the offline state renders with cached rows.
- [x] `pnpm slop` finds no raw radius, off-theme colour, undeclared token, glass
      blur, emoji icon, filler copy or unexercised state prop in the web app.
- [ ] CI runs typecheck, tests (including stories) and build on every PR.

## Changelog

- 2026-10-18 — initial, pipeline-first.
- 2026-11-28 — add the UI slop gate.
