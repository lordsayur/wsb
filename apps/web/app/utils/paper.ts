// specs/yasin-tahlil/spec.md — the paper a long text is read on. Pure data and maths.
import { normalizeHex } from './theme'

/** Paper and ink. Softer than black on white, yet at least 7:1. */
export const PAPERS = {
  sepia: { paper: '#f3e7cf', ink: '#44331f' },
  white: { paper: '#fcfbf8', ink: '#33302b' },
  green: { paper: '#e2ecdb', ink: '#26382b' },
  grey: { paper: '#dddcd8', ink: '#2d2d2c' },
  night: { paper: '#1f1b17', ink: '#d8cab2' },
} as const
export type PaperId = keyof typeof PAPERS
/** `home` follows Home's backdrop, like every other page; `own` is a colour of the reader's choice. */
export type PaperChoice = PaperId | 'home' | 'own'

export const PAPER_IDS = Object.keys(PAPERS) as PaperId[]
export const isPaperChoice = (value: unknown): value is PaperChoice =>
  value === 'home' || value === 'own' || PAPER_IDS.includes(value as PaperId)

const channels = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))
/** WCAG relative luminance. */
function luminance(hex: string): number {
  const [r, g, b] = channels(hex).map((value) => {
    const c = value / 255
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!
}
export function contrast(a: string, b: string): number {
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (light! + 0.05) / (dark! + 0.05)
}

/** A soft ink where it reads well, then a lighter one, else plain black or white: one of them always does. */
export function inkFor(paper: string): string {
  const better = (one: string, two: string) => (contrast(paper, one) >= contrast(paper, two) ? one : two)
  const soft = better(PAPERS.sepia.ink, PAPERS.night.ink)
  const good = [soft, '#f4f0e6'].find((ink) => contrast(paper, ink) >= 7)
  return good ?? better('#000000', '#ffffff')
}

/** The theme's tokens for one page, so everything on it follows the paper. */
export function paperStyle(choice: PaperChoice, own: string, home = ''): Record<string, string> {
  const custom = normalizeHex(choice === 'home' ? home : own) ?? PAPERS.sepia.paper
  const { paper, ink } =
    choice === 'home' || choice === 'own' ? { paper: custom, ink: inkFor(custom) } : PAPERS[choice]
  const dark = luminance(ink) > luminance(paper)
  const mix = (share: number) => `color-mix(in srgb, ${ink} ${share}%, ${paper})`
  return {
    colorScheme: dark ? 'dark' : 'light',
    '--bg': paper,
    '--fg': ink,
    '--surface': mix(5),
    '--surface-2': mix(9),
    '--surface-alt': mix(6),
    // On a middling colour of the reader's own nothing paler than the ink would do.
    '--muted': mix(contrast(paper, ink) >= 7 ? 82 : 100),
    '--border': mix(20),
    '--rule': mix(13),
    '--accent-text': `color-mix(in srgb, var(--primary) ${dark ? 55 : 20}%, ${ink})`,
  }
}
