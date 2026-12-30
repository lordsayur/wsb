// specs/fasting/spec.md — the reader's fasting log, kept on this device only.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import {
  answerRepayment,
  dropSurplusPlans,
  logDay,
  ramadanDays,
  ramadanMasihiYears,
  ramadans,
  removeYear,
  repaymentStatus,
  setArchived,
  setMissed,
  toggleRepayment,
  upcomingRepayments,
  yearBalances,
  type FastState,
  type FastingLog,
  type HijriMonth,
} from '@wsb/core'
import { usePersonalData } from '~/composables/usePersonalData'
import { ramadanYearText } from '~/utils/fasting'
import { fastingStore } from '~/utils/personalStore'

export function useFasting(
  months: () => readonly HijriMonth[],
  today: () => string,
) {
  const { locale } = useI18n()
  const { data, ready, saveFailed, save: store } = usePersonalData(fastingStore)
  // Two copies merged into one can plan more days than a year needs.
  const log = computed(() => dropSurplusPlans(data.value, months()))

  function save(next: FastingLog) {
    if (next !== log.value) store(next)
  }

  const span = computed(() => ramadans(months(), today()))
  const balances = computed(() => yearBalances(log.value, months()))
  /** The years to edit: in Ramadan its own is there before anything is logged. */
  const editable = computed(() =>
    yearBalances(log.value, months(), inRamadan.value ? span.value.latest.year : undefined),
  )
  const repayments = computed(() =>
    [...log.value.repayments]
      .sort((a, b) => a.date.localeCompare(b.date))
      .map((item) => ({ ...item, status: repaymentStatus(item, months(), today()) })),
  )
  const upcoming = computed(() => upcomingRepayments(log.value, months(), today()))
  const inRamadan = computed(() => span.value.latest.end >= today())
  /** A year's Ramadan by day; empty when it only takes a number. */
  const daysOf = (year: number) => ramadanDays(log.value, months(), year, today())
  const days = computed(() => daysOf(span.value.latest.year))

  /** Names a Ramadan's year in both calendars. */
  const yearText = (year: number) =>
    ramadanYearText(year, ramadanMasihiYears(months(), year), locale.value)

  return {
    ready,
    saveFailed,
    span,
    balances,
    editable,
    repayments,
    upcoming,
    yearText,
    inRamadan,
    days,
    daysOf,
    setMissed: (year: number, count: number) =>
      save(setMissed(log.value, months(), year, count)),
    setArchived: (year: number, archived: boolean) =>
      save(setArchived(log.value, months(), year, archived)),
    removeYear: (year: number) => save(removeYear(log.value, months(), year)),
    logDay: (date: string, state: FastState | null) =>
      save(logDay(log.value, months(), date, state, today())),
    toggle: (date: string, year: number) =>
      save(toggleRepayment(log.value, months(), date, year, today())),
    answer: (date: string, fasted: boolean) =>
      save(answerRepayment(log.value, date, fasted)),
  }
}
