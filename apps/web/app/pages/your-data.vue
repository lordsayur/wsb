<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, shallowRef } from 'vue'
import { useI18n } from 'vue-i18n'
import {
  bruneiNow,
  cleanEntries,
  countChanges,
  createBackup,
  formatDate,
  formatNumber,
  formatTime,
  liveValues,
  parseBackup,
  restoreEntries,
  type Entries,
} from '@wsb/core'
import GuideButton from '~/components/atoms/GuideButton.vue'
import PageShell from '~/components/atoms/PageShell.vue'
import CloudSync from '~/components/organisms/CloudSync.vue'
import DataBackup, { type DataRow } from '~/components/organisms/DataBackup.vue'
import PageHeader from '~/components/organisms/PageHeader.vue'
import { useCloud } from '~/composables/useCloud'
import { useGuide } from '~/composables/useGuide'
import { useSettings } from '~/composables/useSettings'
import { startCloud } from '~/utils/cloudState'
import { deleteOnline, disconnect, syncNow } from '~/utils/cloudSync'
import { PERSONAL_EVENT, PERSONAL_STORES, readEntries, writeEntries } from '~/utils/personalStore'
import { isCloudProvider, type CloudProvider } from '@wsb/data/cloud'

// specs/personal-data/spec.md — `/your-data`: what the mini apps keep on this
// device, a backup file of it, and sync through the reader's own cloud.
const { t, locale } = useI18n()

/** Far more than a lifetime of records; anything larger is not a backup. */
const MAX_FILE_BYTES = 2 * 1024 * 1024

type Copy = Record<string, Entries>
const current = shallowRef<Copy>({})
const backup = shallowRef<{ savedAt: string; data: Copy } | null>(null)
const error = ref<'unreadable' | 'newer' | 'save' | null>(null)
const done = ref<'saved' | 'restored' | null>(null)

function read() {
  current.value = Object.fromEntries(
    PERSONAL_STORES.map((store) => [store.data.id, readEntries(store)]),
  )
}
onMounted(() => {
  read()
  // Another tab may count or plan meanwhile.
  window.addEventListener('storage', read)
  window.addEventListener(PERSONAL_EVENT, read)
})
onBeforeUnmount(() => {
  window.removeEventListener('storage', read)
  window.removeEventListener(PERSONAL_EVENT, read)
})

const rowsOf = (copy: Copy): DataRow[] =>
  PERSONAL_STORES.flatMap(({ data, icon, name, detail }) => {
    const values = liveValues(copy[data.id] ?? {})
    if (Object.keys(values).length === 0) return []
    const { key, numbers } = detail(data.fromValues(values))
    const written = Object.fromEntries(
      Object.entries(numbers).map(([id, value]) => [id, formatNumber(value, locale.value)]),
    )
    return [{ icon, name: t(name), detail: t(key, written) }]
  })
const kept = computed(() => rowsOf(current.value))

const restored = (now: number): Copy =>
  Object.fromEntries(
    PERSONAL_STORES.map(({ data: { id } }) => [
      id,
      restoreEntries(current.value[id] ?? {}, backup.value?.data[id] ?? {}, now),
    ]),
  )
const opened = computed(() => {
  if (!backup.value) return null
  const next = restored(Date.now())
  return {
    savedAt: formatDate(bruneiNow(new Date(backup.value.savedAt)).date, locale.value),
    rows: rowsOf(backup.value.data),
    changes: PERSONAL_STORES.reduce(
      (sum, { data: { id } }) => sum + countChanges(current.value[id] ?? {}, next[id] ?? {}),
      0,
    ),
  }
})

function clearNotes() {
  error.value = null
  done.value = null
}

function save() {
  clearNotes()
  read()
  const now = new Date()
  const url = URL.createObjectURL(
    new Blob([createBackup(current.value, now.toISOString())], { type: 'application/json' }),
  )
  const link = document.createElement('a')
  link.href = url
  link.download = `waktu-sembahyang-${bruneiNow(now).date}.json`
  link.click()
  // The download has to have begun first.
  setTimeout(() => URL.revokeObjectURL(url), 60_000)
  done.value = 'saved'
}

async function open(file: File) {
  clearNotes()
  backup.value = null
  const text = file.size > MAX_FILE_BYTES ? '' : await file.text().catch(() => '')
  const result = parseBackup(text)
  if (typeof result === 'string') {
    error.value = result
    return
  }
  read()
  const data = Object.fromEntries(
    PERSONAL_STORES.map((store) => [
      store.data.id,
      cleanEntries(store.data, result.data[store.data.id] ?? {}),
    ]),
  )
  // A backup of nothing this version knows has nothing to offer.
  if (rowsOf(data).length === 0) error.value = 'unreadable'
  else backup.value = { savedAt: result.savedAt, data }
}

function restore() {
  clearNotes()
  read()
  const results = Object.entries(restored(Date.now())).map(([id, entries]) =>
    writeEntries(id, entries),
  )
  read()
  if (!results.every(Boolean)) {
    error.value = 'save'
    return
  }
  backup.value = null
  done.value = 'restored'
}

// --- Cloud ---

const { cloud, ready, status, now } = useCloud()
const { timeFormat } = useSettings()
const intro = computed(() =>
  cloud.value
    ? t('cloud.storage', { cloud: t(`cloud.${cloud.value.provider}`) })
    : t('data.intro'),
)
const providers = ref<CloudProvider[]>([])
/** Whether sync is offered is known, so the guide can tell if it has that step. */
const checked = ref(false)
/** Sync leads once it is in use. */
const parts = computed(() => (cloud.value ? ['sync', 'backup'] : ['backup', 'sync']))
const deleting = ref(false)
const note = ref<'cancelled' | 'failed' | 'deleted' | 'kept' | null>(null)
const synced = computed(() => {
  if (!cloud.value?.synced) return ''
  if (now.value - Date.parse(cloud.value.synced) < 60_000) return t('cloud.justNow')
  const { date, minutes } = bruneiNow(new Date(cloud.value.synced))
  const when = `${formatDate(date, locale.value)}, ${formatTime(minutes, locale.value, timeFormat.value)}`
  return t('cloud.synced', { when })
})

async function sync() {
  note.value = null
  await syncNow()
}

/** A whole page away: the provider's own sign-in, then back here. */
function connect(provider: CloudProvider) {
  window.location.assign(`/api/cloud/${provider}/connect`)
}

async function leave() {
  note.value = null
  await disconnect()
}

async function removeOnline() {
  note.value = null
  deleting.value = true
  note.value = (await deleteOnline()) ? 'deleted' : 'kept'
  deleting.value = false
}

const route = useRoute()
const router = useRouter()
onMounted(async () => {
  const { cloud: result, ...query } = route.query
  if (result) {
    if (isCloudProvider(result)) startCloud(result)
    else note.value = result === 'cancelled' ? 'cancelled' : 'failed'
    // Out of the address, so a reload does not connect again.
    void router.replace({ query })
    if (isCloudProvider(result)) void sync()
  }
  try {
    providers.value = (await $fetch<{ providers: CloudProvider[] }>('/api/cloud')).providers
  } catch {
    // Offline: there is nothing to connect to now.
  } finally {
    checked.value = true
  }
})

/** Back from the sign-in the reader looks for how it went, not for a tour. */
const returned = Boolean(route.query.cloud)
const { start: startGuide } = useGuide('data', {
  ready: () => ready.value && checked.value,
  auto: () => !returned,
})

useSeoMeta({
  title: () => t('data.title'),
  description: () => t('data.intro'),
  robots: 'noindex',
})
</script>

<template>
  <PageShell>
    <PageHeader :title="t('data.title')" :intro="intro">
      <template #actions><GuideButton @click="startGuide" /></template>
    </PageHeader>
    <template v-for="part in parts" :key="part">
      <DataBackup
        v-if="part === 'backup'"
        :kept="kept"
        :opened="opened"
        :error="error"
        :done="done"
        @backup="save"
        @open="open"
        @restore="restore"
        @cancel="backup = null"
      />
      <CloudSync
        v-else-if="ready && (cloud || providers.length)"
        :providers="providers"
        :provider="cloud?.provider ?? null"
        :status="status"
        :deleting="deleting"
        :synced="synced"
        :problem="cloud?.problem ?? null"
        :note="note"
        @connect="connect"
        @sync="sync"
        @disconnect="leave"
        @delete="removeOnline"
      />
    </template>
  </PageShell>
</template>
