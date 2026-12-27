// specs/web/spec.md — admin moon sighting glue: reads the public months, sends
// one answer to the `admin` function and shows the calendar it returns.
import { useI18n } from 'vue-i18n'
import {
  SIGHTED_MONTHS,
  bruneiNow,
  daysBetween,
  formatDate,
  formatHijriParts,
  formatWeekday,
  hijriMonthLabel,
  shiftDate,
  sightingDate,
  type HijriMonth,
} from '@wsb/core'
import { fetchHijriMonths, toHijriMonths } from '@wsb/data/hijri'
import type { MoonItem } from '~/components/organisms/MoonSightingPanel.vue'
import { supabaseClient } from '~/utils/supabase'
import { callAdmin, useAdminAuth } from './useAdminAuth'

/** How long after it started a month can still be corrected here. */
const CORRECTABLE_DAYS = 30

export function useMoonSighting() {
  const { t, locale } = useI18n()
  const client = supabaseClient()
  const auth = useAdminAuth()
  const { supabaseUrl: url, supabaseAnonKey: anonKey } = useRuntimeConfig().public
  const months = ref<HijriMonth[]>([])
  const loaded = ref(false)
  const busy = ref(false)
  const message = ref('')
  const failed = ref(false)

  const longDate = (date: string) =>
    `${formatWeekday(date, locale.value)}, ${formatDate(date, locale.value)}`
  const keyOf = (month: HijriMonth) => `${month.year}-${month.month}`

  function nameOf(month: HijriMonth) {
    const parts = formatHijriParts(month.start, locale.value, `1 ${hijriMonthLabel(month)}`)
    return `${parts.month} ${parts.year}`
  }

  const items = computed<MoonItem[]>(() => {
    const today = bruneiNow().date
    return months.value.flatMap((month) => {
      const evening = sightingDate(months.value, month)
      if (
        !evening ||
        !SIGHTED_MONTHS.includes(month.month) ||
        daysBetween(month.start, today) > CORRECTABLE_DAYS
      ) {
        return []
      }
      return [
        {
          key: keyOf(month),
          name: nameOf(month),
          evening: longDate(evening),
          published: longDate(month.published),
          seen: month.moonSeen,
          open: today >= evening,
          answers: [
            { seen: true, starts: longDate(shiftDate(evening, 1)) },
            { seen: false, starts: longDate(shiftDate(evening, 2)) },
          ],
        },
      ]
    })
  })

  function report(text: string, ok: boolean) {
    message.value = text
    failed.value = !ok
  }

  async function load() {
    try {
      months.value = await fetchHijriMonths({ url, anonKey })
      loaded.value = true
    } catch {
      report(t('admin.moon.loadFailed'), false)
    }
  }

  async function answer(key: string, seen: boolean | null) {
    const month = months.value.find((entry) => keyOf(entry) === key)
    const item = items.value.find((entry) => entry.key === key)
    if (!client || !month || !item) return
    const question =
      seen === null
        ? t('admin.moon.confirmClear', { month: item.name })
        : t('admin.moon.confirm', {
            answer: t(seen ? 'admin.moon.seen' : 'admin.moon.unseen'),
            month: item.name,
            date: item.answers.find((option) => option.seen === seen)!.starts,
          })
    if (!window.confirm(question)) return
    busy.value = true
    try {
      const result = await callAdmin(client, {
        action: 'sighting',
        year: month.year,
        month: month.month,
        seen,
      })
      const next = toHijriMonths(result.months)
      const saved = next.find((entry) => keyOf(entry) === key)
      if (!saved) {
        report(t('admin.moon.failed'), false)
        return
      }
      months.value = next
      report(
        t('admin.moon.saved', { month: item.name, date: longDate(saved.start) }),
        true,
      )
    } catch {
      report(t('admin.moon.failed'), false)
    } finally {
      busy.value = false
    }
  }

  watch(
    auth.state,
    (value) => {
      if (value === 'ready') void load()
    },
    { immediate: true },
  )

  return { ...auth, items, loaded, busy, message, failed, answer }
}
