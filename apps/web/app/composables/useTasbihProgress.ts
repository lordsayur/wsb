// specs/tasbih/spec.md — the counts on this device, the same in every tab.
import { onBeforeUnmount, onMounted, ref, shallowRef } from 'vue'
import {
  NO_PROGRESS,
  PROGRESS_KEYS,
  readProgress,
  writeProgress,
  type TasbihProgress,
} from '~/utils/tasbihProgress'

export function useTasbihProgress() {
  const progress = shallowRef<TasbihProgress>(NO_PROGRESS)
  const saveFailed = ref(false)

  function update(change: Partial<TasbihProgress>) {
    progress.value = { ...progress.value, ...change }
    saveFailed.value = !writeProgress(progress.value)
  }
  function onStorage(event: StorageEvent) {
    if (event.key === null || PROGRESS_KEYS.includes(event.key)) progress.value = readProgress()
  }
  onMounted(() => {
    progress.value = readProgress()
    window.addEventListener('storage', onStorage)
  })
  onBeforeUnmount(() => window.removeEventListener('storage', onStorage))
  return { progress, saveFailed, update }
}
