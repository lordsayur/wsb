import { inject, provide, type ComputedRef, type InjectionKey, type Ref } from 'vue'
import type { DayStripState, District } from '@wsb/core'

// specs/web/spec.md — the home layout owns the day's data and the footer; the
// slides only render it. This is the contract between the two.

/** One stop on the summary's day strip, display-ready. */
export interface HomeStripStop {
  prayer: string
  label: string
  time: string
  state: DayStripState
}

/** An entry named on Home and Today, display-ready. */
export interface HomeEntry {
  prayer: string
  /** "Now" or "Next". */
  label: string
  name: string
  time: string
  /** The countdown, or how long ago the entry began; may be empty. */
  note: string
}

export interface HomeDeckContext {
  district: Ref<District>
  date: Ref<string>
  dates: ComputedRef<{ masihi: string; hijri: string }>
  weekday: ComputedRef<string>
  /** The big entry on Home and Today: the running one, noted with how long ago
   *  it began while that is fresh; before the day's first one, the next. */
  lead: ComputedRef<HomeEntry>
  /** The next entry with its countdown; null when it is already the lead. */
  upNext: ComputedRef<HomeEntry | null>
  nextSoon: ComputedRef<boolean>
  /** The day's entries in time order, for the strip and the timeline. */
  strip: ComputedRef<HomeStripStop[]>
  /** Share (0..1) of the running interval already elapsed. */
  elapsedShare: ComputedRef<number>
  dayStatus: ComputedRef<string>
  dayBusy: ComputedRef<boolean>
  /** Whether it is currently night with the lamp off — the moonlit look is
   *  dark enough that text over the wall needs its own, lighter colours. */
  nightUnlit: ComputedRef<boolean>
}

export const HOME_DECK_KEY: InjectionKey<HomeDeckContext> =
  Symbol('wsb.homeDeck')

export function provideHomeDeck(context: HomeDeckContext): void {
  provide(HOME_DECK_KEY, context)
}

export function useHomeDeckContext(): HomeDeckContext {
  const context = inject(HOME_DECK_KEY, null)
  if (!context) {
    throw new Error('useHomeDeckContext must be used inside the home layout')
  }
  return context
}
