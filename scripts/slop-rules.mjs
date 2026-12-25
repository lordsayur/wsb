// specs/testing/spec.md — UI slop rules. Pure: text in, findings out. The CLI in
// slop.mjs owns files, exit codes and --fix; this module owns what counts as
// slop, so the rules are testable without touching the repository.

/** Radius steps in px, mirroring --radius-* in theme.css (pill is >= 100). */
export const RADIUS_STEPS = [
  ['sm', 6],
  ['md', 8],
  ['lg', 12],
  ['xl', 14],
]

/** Files whose colours are matched to the pattern drawings, not the theme. */
export const PHYSICAL_COLOUR_FILES = [
  'apps/web/app/components/organisms/SummaryBackdrop.vue',
  'apps/web/app/components/organisms/MosaicScene.vue',
  'apps/web/app/components/organisms/PatternScene.vue',
  'apps/web/app/components/organisms/PatternLight.vue',
  'apps/web/app/components/organisms/HomeSummary.vue',
]

const SLOP_OK = /slop-ok:/
const COLOUR = /#[0-9a-fA-F]{3,8}\b|\brgba?\([^)]*\)|\bhsla?\([^)]*\)/g
const NEUTRAL = /^(#(0{3,8}|f{3,8})|rgba?\(\s*(0[\s,]+0[\s,]+0|255[\s,]+255[\s,]+255)\b[^)]*\))$/i
const EMOJI = /\p{Emoji_Presentation}|\p{Extended_Pictographic}️/u
const FILLER =
  /\b(seamless(ly)?|effortless(ly)?|robust|powerful|cutting-edge|revolutionary|supercharge[sd]?)\b/i

/**
 * Snap a border-radius value to a token, or null when it is already on scale.
 * @param {string} value e.g. `10px`, `0.375rem`, `var(--radius-md)`
 * @returns {string | null} the replacement, or null if nothing to fix
 */
export function snapRadius(value) {
  const v = value.trim()
  if (/\s/.test(v) || v === '0' || v === 'inherit' || v.includes('%') || v.includes('var(') || v.includes('calc(')) return null
  const m = /^(\d*\.?\d+)(px|rem)$/.exec(v)
  if (!m) return undefined
  const px = m[2] === 'rem' ? Number(m[1]) * 16 : Number(m[1])
  if (px === 0) return null
  if (px >= 100) return 'var(--radius-pill)'
  let best = RADIUS_STEPS[0]
  for (const step of RADIUS_STEPS) {
    if (Math.abs(step[1] - px) < Math.abs(best[1] - px)) best = step
  }
  return `var(--radius-${best[0]})`
}

/**
 * Every custom property a file declares (CSS, inline style objects, setProperty).
 * @param {string} text
 * @returns {Set<string>}
 */
export function declaredTokens(text) {
  const out = new Set()
  for (const m of text.matchAll(/(--[\w-]+)['"]?\s*[:,]/g)) out.add(m[1])
  return out
}

function styleLines(text) {
  const lines = text.split('\n')
  const inStyle = []
  let open = false
  for (const line of lines) {
    if (/<style\b/.test(line)) open = true
    inStyle.push(open)
    if (/<\/style>/.test(line)) open = false
  }
  return { lines, inStyle }
}

// `slop-ok:` on a line, the line above it, or anywhere from the line above its
// rule block's opening down to it exempts it; the text after it is the reason.
function skipped(lines, i) {
  let open = i
  while (open > 0 && !lines[open].includes('{')) open--
  for (let n = Math.max(0, Math.min(i - 1, open - 1)); n <= i; n++) {
    if (SLOP_OK.test(lines[n])) return true
  }
  return false
}

/**
 * Find slop in one file.
 * @param {string} path repo-relative path, forward slashes
 * @param {string} text file contents
 * @param {{ declared?: Set<string>, stories?: string | null }} [ctx]
 *   `declared` is every token declared anywhere; `stories` is the sibling
 *   `.stories.ts` text for a component, or null when there is none.
 * @returns {{ path: string, line: number, rule: string, message: string, fix?: { from: string, to: string } }[]}
 */
export function detect(path, text, ctx = {}) {
  const found = []
  const add = (line, rule, message, fix) =>
    found.push({ path, line: line + 1, rule, message, ...(fix ? { fix } : {}) })

  if (path.endsWith('.json')) {
    text.split('\n').forEach((line, i) => {
      const value = /^\s*"[^"]+":\s*"(.*)"\s*,?$/.exec(line)?.[1]
      if (value === undefined || skipped(text.split('\n'), i)) return
      if (/lorem ipsum/i.test(value)) add(i, 'placeholder-copy', 'lorem ipsum in user-facing copy')
      else if (/^(submit|get started)$/i.test(value)) add(i, 'placeholder-copy', `generic label "${value}"; name the action`)
      else if (FILLER.test(value)) add(i, 'placeholder-copy', `filler word "${FILLER.exec(value)[0]}"`)
      else if (/!{2,}/.test(value)) add(i, 'placeholder-copy', 'stacked exclamation marks')
      else if ((value.match(/—/g) ?? []).length >= 2) add(i, 'placeholder-copy', 'two or more em dashes in one string')
      if (EMOJI.test(value)) add(i, 'emoji-as-icon', 'emoji in copy; use an icon')
    })
    return found
  }
  if (!path.endsWith('.vue')) return found

  const { lines, inStyle } = styleLines(text)
  const colourExempt = PHYSICAL_COLOUR_FILES.includes(path)

  lines.forEach((line, i) => {
    if (skipped(lines, i)) return
    if (!inStyle[i]) {
      if (EMOJI.test(line)) add(i, 'emoji-as-icon', 'emoji in markup; use an icon')
      return
    }
    const radius = /border-radius:\s*([^;}]+)/.exec(line)
    if (radius) {
      const snapped = snapRadius(radius[1])
      if (snapped) add(i, 'off-scale-radius', `radius ${radius[1].trim()} is a raw value; use ${snapped}`, { from: radius[1].trim(), to: snapped })
      else if (snapped === undefined) add(i, 'off-scale-radius', `radius ${radius[1].trim()} is not a token`)
    }
    if (!colourExempt && !line.trim().startsWith('--summary-')) {
      for (const c of line.match(COLOUR) ?? []) {
        if (!NEUTRAL.test(c)) add(i, 'off-token-colour', `${c} is not a theme token`)
      }
    }
    if (!colourExempt && /backdrop-filter:|conic-gradient\(/.test(line)) {
      add(i, 'decorative-chrome', 'glass blur or conic glow is decoration, not information')
    }
    for (const m of line.matchAll(/var\(\s*(--[\w-]+)/g)) {
      if (ctx.declared && !ctx.declared.has(m[1])) add(i, 'undefined-token', `${m[1]} is declared nowhere`)
    }
  })

  const props = /defineProps<[\s\S]*?>\(\)|defineProps<[\s\S]*?\}>/.exec(text)?.[0] ?? ''
  const stateful = [...props.matchAll(/\b(loading|busy|error)\??:/g)].map((m) => m[1])
  if (ctx.stories !== undefined && stateful.length && path.includes('/components/')) {
    for (const name of new Set(stateful)) {
      const exercised = new RegExp(`\\b${name}:\\s*(true|'[^']|"[^"]|\`[^\`])`)
      if (ctx.stories === null || !exercised.test(ctx.stories)) {
        add(0, 'missing-state-story', `has a ${name} prop but no story sets it`)
      }
    }
  }
  return found
}

/**
 * Apply every fixable finding to a file's text.
 * @param {string} text
 * @param {ReturnType<typeof detect>} findings findings for this file
 * @returns {string}
 */
export function applyFixes(text, findings) {
  const lines = text.split('\n')
  for (const f of findings) {
    if (!f.fix) continue
    lines[f.line - 1] = lines[f.line - 1].replace(`border-radius: ${f.fix.from}`, `border-radius: ${f.fix.to}`)
  }
  return lines.join('\n')
}
