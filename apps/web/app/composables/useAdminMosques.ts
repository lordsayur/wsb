// specs/mosques/spec.md — glue for `/admin/mosques`. The `admin` function decides
// what the caller may see and change; this only asks and reflects the answer.
import { useI18n } from 'vue-i18n'
import {
  activityOccurrences,
  bruneiNow,
  formatDate,
  formatShortDate,
  formatWeekday,
  type Mosque,
  type MosqueActivity,
} from '@wsb/core'
import {
  PHOTO_BUCKET,
  photoUrl,
  toActivities,
  type ActivityRow,
  type HoursRow,
  type MosqueRecord,
  type MosqueRow,
  type SuggestionRecord,
} from '@wsb/data/mosques'
import type { EditorItem } from '~/components/organisms/ActivityEditor.vue'
import { callAdmin, useAdminAuth } from '~/composables/useAdminAuth'
import { useSettings } from '~/composables/useSettings'
import { shrinkImage } from '~/utils/imageResize'
import { activityTime } from '~/utils/mosques'
import { supabaseClient } from '~/utils/supabase'

/** A photo is seen on a phone, by readers who may pay for the data. */
const PHOTO = { maxEdge: 1280, target: 250 * 1024 }
/** Its small copy, beside the mosque's name. */
const SMALL = { maxEdge: 240, target: 20 * 1024 }
/** How far ahead a day can be called off. */
const CALL_OFF_DAYS = 35

interface MosqueAdminData {
  mosques: MosqueRecord[]
  activities: unknown[]
  editors: { email: string; mosque_id: string }[]
  suggestions: SuggestionRecord[]
}

export function useAdminMosques(selected: () => string) {
  const { t, locale } = useI18n()
  const { timeFormat } = useSettings()
  const { supabaseUrl } = useRuntimeConfig().public
  const client = supabaseClient()
  const auth = useAdminAuth({ editors: true })
  const data = ref<MosqueAdminData | null>(null)
  const busy = ref(false)
  const message = ref('')
  const failed = ref(false)
  const today = ref(bruneiNow().date)

  function report(text: string, ok: boolean) {
    message.value = text
    failed.value = !ok
  }

  async function ask(action: string, extra: Record<string, unknown> = {}) {
    if (!client) throw new Error(t('admin.failed'))
    const result = await callAdmin(client, { action, ...extra })
    if (result.error) {
      throw new Error(t(result.error === 'unauthorized' ? 'admin.unauthorized' : 'admin.failed'))
    }
    return result as Record<string, unknown>
  }

  async function load() {
    today.value = bruneiNow().date
    data.value = (await ask('mosques.list')) as unknown as MosqueAdminData
  }

  /** Runs one change and reads everything again; false when it failed. */
  async function change(work: () => Promise<void>): Promise<boolean> {
    busy.value = true
    report('', true)
    try {
      await work()
      await load()
      report(t('admin.mosques.saved'), true)
      return true
    } catch {
      report(t('admin.failed'), false)
      return false
    } finally {
      busy.value = false
    }
  }

  const mosques = computed(() => data.value?.mosques ?? [])
  const suggestions = computed(() => data.value?.suggestions ?? [])
  const mosque = computed(() => mosques.value.find(({ id }) => id === selected()) ?? null)
  const photo = computed(() => photoUrl(supabaseUrl, mosque.value?.photo_path ?? ''))
  const editors = computed(() =>
    (data.value?.editors ?? []).filter((row) => row.mosque_id === selected()).map((row) => row.email),
  )

  function toItem(activity: MosqueActivity): EditorItem {
    const format = { t: (key: string, params = {}) => t(key, params), locale: locale.value, timeFormat: timeFormat.value }
    const day = `${formatWeekday(activity.date, locale.value)}, ${formatDate(activity.date, locale.value)}`
    const range = activity.until
      ? t('admin.mosques.weeklyUntil', { date: day, until: formatDate(activity.until, locale.value) })
      : t('admin.mosques.weeklyFrom', { date: day })
    // Only its days matter here, and those do not depend on where it is.
    const place = { id: activity.mosqueId, district: 'bruneiMuara' } as Mosque
    return {
      activity,
      when: `${activity.weekly ? range : day} · ${activityTime(activity, format)}`,
      days: activity.weekly
        ? activityOccurrences([place], [{ ...activity, cancelled: [] }], today.value, CALL_OFF_DAYS).map(
            ({ date }) => ({
              date,
              label: formatShortDate(date, locale.value),
              off: activity.cancelled.includes(date),
            }),
          )
        : [],
    }
  }
  /** Those still to come; what is past is out of the readers' sight already. */
  const activities = computed(() =>
    toActivities(data.value?.activities)
      .filter((item) => item.mosqueId === selected())
      .filter((item) => (item.weekly ? !item.until || item.until >= today.value : item.date >= today.value))
      .map(toItem),
  )

  const saveActivity = (activity: ActivityRow, id: string | null) =>
    change(async () => {
      await ask('activity.save', id ? { id, activity } : { mosqueId: selected(), activity })
    })
  const removeActivity = (id: string) => change(async () => void (await ask('activity.delete', { id })))
  const callOff = (id: string, date: string, cancelled: boolean) =>
    change(async () => void (await ask('activity.cancel', { id, date, cancelled })))
  const setPhoto = (file: File) =>
    change(async () => {
      const mosqueId = selected()
      const [image, copy] = await Promise.all([shrinkImage(file, PHOTO), shrinkImage(file, SMALL)])
      type Place = { path: string; token: string }
      const { path, token, small } = (await ask('photo.upload', { mosqueId, type: image.type })) as unknown as Place & { small: Place }
      const put = (at: Place, blob: Blob) =>
        client!.storage
          .from(PHOTO_BUCKET)
          .uploadToSignedUrl(at.path, at.token, blob, { contentType: blob.type })
      // Without the small copy readers see the full photo, so its failure can pass.
      const [{ error }] = await Promise.all([put({ path, token }, image), put(small, copy)])
      if (error) throw error
      await ask('photo.set', { mosqueId, path })
    })
  const saveHours = (hours: HoursRow) =>
    change(async () => void (await ask('hours.set', { mosqueId: selected(), hours })))
  const removePhoto = () =>
    change(async () => void (await ask('photo.set', { mosqueId: selected(), path: '' })))
  /** The mosque's id, or null when it failed. */
  async function saveMosque(
    row: MosqueRow,
    from: { id?: string; suggestionId?: string },
  ): Promise<string | null> {
    let saved = ''
    const ok = await change(async () => {
      saved = String((await ask('mosque.save', { ...from, mosque: row })).id)
    })
    return ok ? saved : null
  }
  const removeSuggestion = (id: string) =>
    change(async () => void (await ask('suggestion.delete', { id })))
  const addEditor = (email: string) =>
    change(async () => void (await ask('editor.add', { email, mosqueId: selected() })))
  const removeEditor = (email: string) =>
    change(async () => void (await ask('editor.remove', { email, mosqueId: selected() })))

  watch(
    auth.state,
    async (value) => {
      if (value !== 'ready') return
      try {
        await load()
      } catch {
        report(t('admin.failed'), false)
      }
    },
    { immediate: true },
  )

  return {
    ...auth,
    loaded: computed(() => data.value !== null),
    busy,
    message,
    failed,
    today,
    mosques,
    suggestions,
    mosque,
    photo,
    editors,
    activities,
    saveActivity,
    removeActivity,
    callOff,
    setPhoto,
    removePhoto,
    saveHours,
    saveMosque,
    removeSuggestion,
    addEditor,
    removeEditor,
  }
}
