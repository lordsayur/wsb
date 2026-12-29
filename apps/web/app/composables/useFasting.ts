// specs/fasting/spec.md — the reader's fasting log, kept on this device only.
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import {
  EMPTY_FASTING_LOG,
  answerRepayment,
  logDay,
  parseFastingLog,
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
import { ramadanYearText } from '~/utils/fasting'

const STORAGE_KEY = 'wsb.fasting.v1'

export function useFasting(
  months: () => readonly HijriMonth[],
  today: () => string,
) {
  const { locale } = useI18n()
  const log = ref<FastingLog>(EMPTY_FASTING_LOG)
  const ready = ref(false)
  const saveFailed = ref(false)

  function read() {
    try {
      log.value = parseFastingLog(JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null'))
    } catch {
      log.value = EMPTY_FASTING_LOG
    }
  }

  function save(next: FastingLog) {
    if (next === log.value) return
    log.value = next
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next))
      saveFailed.value = false
      // Ask the browser not to clear it when space runs low; it may refuse.
      void navigator.storage?.persist?.().catch(() => false)
    } catch {
      saveFailed.value = true
    }
  }

  /** Another tab changed it; `key` is null when everything was cleared. */
  function onStorage(event: StorageEvent) {
    if (event.key === STORAGE_KEY || event.key === null) read()
  }

  onMounted(() => {
    read()
    ready.value = true
    window.addEventListener('storage', onStorage)
  })
  onBeforeUnmount(() => window.removeEventListener('storage', onStorage))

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
