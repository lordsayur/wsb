// specs/tasbih/spec.md — what stays on this device: the counts, the zikir chosen
// and the number to be told at. The free count keeps the keys of earlier versions.
import { TASBIH_DEFAULT_STEP, clampCount, clampStep } from './tasbih'

const COUNT_KEY = 'wsb.tasbihCount'
const STEP_KEY = 'wsb.tasbihStep'
const ZIKIR_KEY = 'wsb.zikir.v1'
export const PROGRESS_KEYS: readonly string[] = [COUNT_KEY, STEP_KEY, ZIKIR_KEY]

export interface TasbihProgress {
  /** The free count, and the number it tells at each multiple of. */
  count: number
  step: number
  /** The zikir chosen; empty for the free count. */
  chosen: string
  /** All counts of each zikir together. */
  totals: Record<string, number>
}
export const NO_PROGRESS: TasbihProgress = {
  count: 0,
  step: TASBIH_DEFAULT_STEP,
  chosen: '',
  totals: {},
}

export function parseProgress(
  count: string | null,
  step: string | null,
  zikir: string | null,
): TasbihProgress {
  let kept: { chosen?: unknown; totals?: unknown } | null = null
  try {
    kept = JSON.parse(zikir ?? 'null')
  } catch {
    // Damaged: the free count, from the start.
  }
  const totals = typeof kept?.totals === 'object' && kept.totals ? kept.totals : {}
  return {
    count: clampCount(Number(count)),
    step: step === null ? TASBIH_DEFAULT_STEP : clampStep(Number(step)),
    chosen: typeof kept?.chosen === 'string' ? kept.chosen : '',
    totals: Object.fromEntries(
      Object.entries(totals).filter(([, total]) => Number.isInteger(total) && total > 0),
    ),
  }
}

export function readProgress(): TasbihProgress {
  try {
    const [count, step, zikir] = PROGRESS_KEYS.map((key) => localStorage.getItem(key))
    return parseProgress(count ?? null, step ?? null, zikir ?? null)
  } catch {
    return NO_PROGRESS
  }
}

/** False when the device would not keep it. */
export function writeProgress({ count, step, chosen, totals }: TasbihProgress): boolean {
  try {
    localStorage.setItem(COUNT_KEY, String(count))
    localStorage.setItem(STEP_KEY, String(step))
    localStorage.setItem(ZIKIR_KEY, JSON.stringify({ chosen, totals }))
    return true
  } catch {
    return false
  }
}
