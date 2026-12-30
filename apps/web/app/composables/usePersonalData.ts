// specs/personal-data/spec.md — one mini app's data, kept on the device.
import { onBeforeUnmount, onMounted, ref, shallowRef } from 'vue'
import { liveValues, stampEntries } from '@wsb/core'
import {
  PERSONAL_EVENT,
  readEntries,
  storageKey,
  writeEntries,
  type PersonalChange,
  type PersonalStore,
} from '~/utils/personalStore'

export function usePersonalData<T>(store: PersonalStore<T>) {
  const { data: app } = store
  const data = shallowRef<T>(app.fromValues({}))
  const ready = ref(false)
  const saveFailed = ref(false)

  function read() {
    data.value = app.fromValues(liveValues(readEntries(store)))
  }

  function save(next: T) {
    data.value = next
    saveFailed.value = !writeEntries(
      app.id,
      stampEntries(readEntries(store), app.toValues(next), Date.now()),
    )
  }

  /** Another tab changed it; `key` is null when everything was cleared. */
  function onStorage(event: StorageEvent) {
    if (event.key === storageKey(app.id) || event.key === null) read()
  }

  /** Sync brought something in while the page is open. */
  function onChange(event: Event) {
    const { id, by } = (event as CustomEvent<PersonalChange>).detail
    if (id === app.id && by === 'sync') read()
  }

  // After mount, so the server's markup and the first client render agree.
  onMounted(() => {
    read()
    ready.value = true
    window.addEventListener('storage', onStorage)
    window.addEventListener(PERSONAL_EVENT, onChange)
  })
  onBeforeUnmount(() => {
    window.removeEventListener('storage', onStorage)
    window.removeEventListener(PERSONAL_EVENT, onChange)
  })

  return { data, ready, saveFailed, save }
}
