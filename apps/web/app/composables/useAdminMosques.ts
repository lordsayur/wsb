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
  type EditorRequestRecord,
  type HoursRow,
  type MosqueRecord,
  type MosqueRow,
  type SuggestionRecord,
} from '@wsb/data/mosques'
import type { ImageChange } from '~/components/organisms/ActivityForm.vue'
import type { MosqueExtras } from '~/components/organisms/MosqueForm.vue'
import type { EditorItem } from '~/components/organisms/ActivityEditor.vue'
import { callAdmin, useAdminAuth } from '~/composables/useAdminAuth'
import { useSettings } from '~/composables/useSettings'
import { PHOTO, SMALL, shrinkImage } from '~/utils/imageResize'
import { activityTime } from '~/utils/mosques'
import { supabaseClient } from '~/utils/supabase'

/** A poster, whose small print must stay readable. */
const POSTER = { maxEdge: 1600, target: 400 * 1024 }
/** How far ahead a day can be called off. */
const CALL_OFF_DAYS = 35

interface MosqueAdminData {
  mosques: MosqueRecord[]
  activities: unknown[]
  editors: { email: string; mosque_id: string; imam: boolean }[]
  suggestions: SuggestionRecord[]
  requests: EditorRequestRecord[]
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
    // They may have lost a mosque, or all of them, since the page was opened.
    if (result.error === 'forbidden') await lookAgain(action).catch(() => {})
    if (result.error) {
      throw new Error(t(result.error === 'unauthorized' ? 'admin.unauthorized' : 'admin.failed'))
    }
    return result as Record<string, unknown>
  }

  async function lookAgain(refused: string) {
    await auth.refresh()
    if (refused !== 'mosques.list' && auth.state.value === 'ready') await load()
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
  const asked = computed(() =>
    (data.value?.requests ?? []).map((row) => ({
      ...row,
      mosque: mosques.value.find(({ id }) => id === row.mosque_id)?.name ?? '',
      privatelyOwned: mosques.value.find(({ id }) => id === row.mosque_id)?.privately_owned === true,
      proofs: row.proof_paths.map((path) => path.split('.').pop()!.toUpperCase()),
    })),
  )
  /** Those for a listed mosque; the others are with their suggestion. */
  const requests = computed(() => asked.value.filter((row) => row.mosque_id))
  const suggestions = computed(() =>
    (data.value?.suggestions ?? []).map((row) => ({
      ...row,
      request: asked.value.find((request) => request.suggestion_id === row.id) ?? null,
    })),
  )
  const mosque = computed(() => mosques.value.find(({ id }) => id === selected()) ?? null)
  const photo = computed(() => photoUrl(supabaseUrl, mosque.value?.photo_path ?? ''))
  const editors = computed(() =>
    (data.value?.editors ?? []).filter((row) => row.mosque_id === selected()),
  )
  /** A main editor is given the editors of their mosque, and is one of them. */
  const mayManage = computed(
    () =>
      auth.role.value === 'admin' ||
      editors.value.some((row) => row.imam && row.email === auth.email.value),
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
    toActivities(data.value?.activities, supabaseUrl)
      .filter((item) => item.mosqueId === selected())
      .filter((item) => (item.weekly ? !item.until || item.until >= today.value : item.date >= today.value))
      .map(toItem),
  )

  /** Uploads an image and its small copy; the path to save it under. */
  async function upload(file: File, kind: 'mosque' | 'activity'): Promise<string> {
    const [image, copy] = await Promise.all([
      shrinkImage(file, kind === 'activity' ? POSTER : PHOTO),
      shrinkImage(file, SMALL),
    ])
    type Place = { path: string; token: string }
    const { path, token, small } = (await ask('photo.upload', {
      mosqueId: selected(),
      type: image.type,
      for: kind,
    })) as unknown as Place & { small: Place }
    const put = (at: Place, blob: Blob) =>
      client!.storage
        .from(PHOTO_BUCKET)
        .uploadToSignedUrl(at.path, at.token, blob, { contentType: blob.type })
    const [full, little] = await Promise.all([put({ path, token }, image), put(small, copy)])
    if (full.error) throw full.error
    // A mosque's photo is shown whole where its small copy is missing; an activity's is not.
    if (little.error && kind === 'activity') throw little.error
    return path
  }

  /** So trying again after a failed save does not send the image twice. */
  const uploaded = new WeakMap<File, string>()
  const saveActivity = (activity: ActivityRow, id: string | null, image: ImageChange) =>
    change(async () => {
      let photoPath: string | undefined
      if (image instanceof File) {
        photoPath = uploaded.get(image) ?? (await upload(image, 'activity'))
        uploaded.set(image, photoPath)
      } else photoPath = image
      await ask('activity.save', { ...(id ? { id } : { mosqueId: selected() }), activity, photoPath })
    })
  const removeActivity = (id: string) => change(async () => void (await ask('activity.delete', { id })))
  const callOff = (id: string, date: string, cancelled: boolean) =>
    change(async () => void (await ask('activity.cancel', { id, date, cancelled })))
  const setPhoto = (file: File) =>
    change(async () => {
      await ask('photo.set', { mosqueId: selected(), path: await upload(file, 'mosque') })
    })
  const saveHours = (hours: HoursRow) =>
    change(async () => void (await ask('hours.set', { mosqueId: selected(), hours })))
  const saveOwner = (privatelyOwned: boolean) =>
    change(async () => void (await ask('owner.set', { mosqueId: selected(), privatelyOwned })))
  const removePhoto = () =>
    change(async () => void (await ask('photo.set', { mosqueId: selected(), path: '' })))
  /** The mosque's id, or null when it failed. */
  async function saveMosque(
    row: MosqueRow,
    from: { id?: string; suggestionId?: string },
    extras?: MosqueExtras,
  ): Promise<string | null> {
    let saved = ''
    const ok = await change(async () => {
      saved = String((await ask('mosque.save', { ...from, ...extras, mosque: row })).id)
    })
    return ok ? saved : null
  }
  /** A link to its photo that works for ten minutes; empty when there is none to be had. */
  const suggestedPhoto = (id: string) =>
    ask('suggestion.photo', { id }).then(({ url }) => String(url)).catch(() => '')
  const removeSuggestion = (id: string) =>
    change(async () => void (await ask('suggestion.delete', { id })))
  const addEditor = (email: string) =>
    change(async () => void (await ask('editor.add', { email, mosqueId: selected() })))
  /** For admins. Making someone the main editor approves their request too, when there is one. */
  const setImam = (email: string, imam: boolean, mosqueId = selected()) =>
    change(async () => void (await ask('editor.add', { email, mosqueId, imam })))
  /** A link that works for ten minutes; empty when there is none to be had. */
  const proofLink = (id: string, index: number) =>
    ask('request.proof', { id, index }).then(({ url }) => String(url)).catch(() => '')
  const removeRequest = (id: string) =>
    change(async () => void (await ask('request.delete', { id })))
  const removeEditor = (email: string) =>
    change(async () => void (await ask('editor.remove', { email, mosqueId: selected() })))

  watch(
    auth.state,
    async (value) => {
      if (value !== 'ready') {
        data.value = null
        return
      }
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
    report,
    clearMessage: () => report('', true),
    today,
    mosques,
    suggestions,
    requests,
    mosque,
    photo,
    editors,
    mayManage,
    activities,
    saveActivity,
    removeActivity,
    callOff,
    setPhoto,
    removePhoto,
    saveHours,
    saveOwner,
    saveMosque,
    removeSuggestion,
    suggestedPhoto,
    removeRequest,
    proofLink,
    addEditor,
    setImam,
    removeEditor,
  }
}
