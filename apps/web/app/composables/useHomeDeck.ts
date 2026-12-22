import { inject, provide, type ComputedRef, type InjectionKey, type Ref } from 'vue'
import type { DayStripState, District, PrayerEntry, PrayerProgress } from '@wsb/core'

// specs/web/spec.md — the home layout owns the day's data and the footer; the
// slide pages only render it. This is the contract between the two.

export interface HomeRow {
  prayer: string
  label: string
  time: string
  current: boolean
}

/** One stop on the summary's day strip, display-ready. */
export interface HomeStripStop {
  prayer: string
  label: string
  time: string
  state: DayStripState
}

export interface HomeDeckContext {
  district: Ref<District>
  date: Ref<string>
  dates: ComputedRef<{ masihi: string; hijri: string }>
  weekday: ComputedRef<string>
  /** Today's raw prayer times; the summary's wall reads syuruk/asar/maghrib/
   *  subuh from this to light itself by the day's actual times. */
  entries: Ref<PrayerEntry[]>
  /** The translated name of the running entry; empty before the first one. */
  currentName: ComputedRef<string>
  /** The running entry's time, display-ready; empty before the first one. */
  currentTime: ComputedRef<string>
  /** The translated name of the entry after the current one. */
  nextName: ComputedRef<string>
  nextTime: ComputedRef<string>
  nextCountdown: ComputedRef<string>
  /** The passed-entry note, shown in place of the countdown. */
  passedNote: ComputedRef<string>
  nextSoon: ComputedRef<boolean>
  /** The rows the daily list shows, phase-dependent. */
  displayRows: ComputedRef<HomeRow[]>
  /** The summary's day strip: the same entries in time order. */
  strip: ComputedRef<HomeStripStop[]>
  countdownKey: ComputedRef<string>
  passedKey: ComputedRef<string>
  dayStatus: ComputedRef<string>
  dayBusy: ComputedRef<boolean>
  /** The slides, in swipe order, for the page indicator. */
  pages: ComputedRef<{ id: string; label: string }[]>
  /** Opens a slide by id. */
  goTo: (id: string) => void
  /** Whether the summary wall's hanging lamp is lit by night: the reader's
   *  explicit choice, or — absent one — its own default schedule. Computed
   *  once here (not per-page) since it needs its own live clock. */
  nightLightOn: ComputedRef<boolean>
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
