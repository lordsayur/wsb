// specs/personal-data/spec.md — the cloud connection, for the pages that show it.
import { computed, onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue'
import {
  CLOUD_EVENT,
  CLOUD_KEY,
  cloudActivity,
  readCloud,
  syncStatus,
  type CloudState,
} from '~/utils/cloudState'

/** How often a page left open looks for changes from other devices. */
const CHECK_MS = 20_000
/** Long enough to be read. */
const SHOW_MS = 800

export function useCloud() {
  const cloud = shallowRef<CloudState | null>(null)
  const ready = ref(false)
  const online = ref(true)
  const now = ref(0)
  function read() {
    cloud.value = readCloud()
    now.value = Date.now()
  }
  function onStorage(event: StorageEvent) {
    if (event.key === CLOUD_KEY || event.key === null) read()
  }
  function onLine() {
    online.value = navigator.onLine
  }

  const current = computed(() => syncStatus(cloud.value, cloudActivity.value, online.value))
  const status = ref(current.value)
  let since = 0
  let hold: ReturnType<typeof setTimeout> | undefined
  watch(current, (next) => {
    clearTimeout(hold)
    const left = status.value === 'syncing' && next === 'synced' ? since + SHOW_MS - Date.now() : 0
    if (next === 'syncing' && status.value !== 'syncing') since = Date.now()
    if (left > 0) hold = setTimeout(() => (status.value = next), left)
    else status.value = next
  })

  let checking = false
  async function check() {
    now.value = Date.now()
    if (checking || document.visibilityState !== 'visible' || !navigator.onLine) return
    // A change waiting or on its way brings the rest along.
    if (!readCloud() || cloudActivity.value !== 'idle') return
    checking = true
    try {
      await (await import('~/utils/cloudSync')).syncNow({ quiet: true })
    } catch {
      // The next look tries again.
    } finally {
      checking = false
    }
  }

  let timer: ReturnType<typeof setInterval> | undefined
  onMounted(() => {
    read()
    onLine()
    ready.value = true
    window.addEventListener(CLOUD_EVENT, read)
    window.addEventListener('storage', onStorage)
    window.addEventListener('online', onLine)
    window.addEventListener('offline', onLine)
    timer = setInterval(check, CHECK_MS)
  })
  onBeforeUnmount(() => {
    window.removeEventListener(CLOUD_EVENT, read)
    window.removeEventListener('storage', onStorage)
    window.removeEventListener('online', onLine)
    window.removeEventListener('offline', onLine)
    clearInterval(timer)
    clearTimeout(hold)
  })
  return { cloud, ready, status, now }
}
