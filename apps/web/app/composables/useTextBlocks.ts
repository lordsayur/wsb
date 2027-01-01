// specs/recitations/spec.md — a recitation with the words of its ayahs, which are fetched
// when the bundle lacks them.
import { computed, ref, shallowRef, watch } from 'vue'
import { bundledAyah } from '@wsb/data/recitation'
import { toBlocks, type TextContent } from '@wsb/data/recitation/text'
import { loadAyahs } from '~/utils/recitationAyahs'

export function useTextBlocks(content: () => TextContent | null | undefined) {
  const ayahs = shallowRef<Record<string, string>>({})
  const state = ref<'loading' | 'ready' | 'offline'>('loading')
  const blocks = computed(() =>
    toBlocks(content()?.blocks ?? [], (surah, ayah) => bundledAyah(surah, ayah) ?? ayahs.value[`${surah}:${ayah}`]),
  )
  let turn = 0
  async function load() {
    const wanted = content()
    const mine = (turn += 1)
    if (!wanted) return
    state.value = 'loading'
    try {
      const loaded = await loadAyahs(wanted.blocks)
      if (mine !== turn) return
      ayahs.value = loaded
      state.value = 'ready'
    } catch {
      if (mine === turn) state.value = 'offline'
    }
  }
  watch(content, load, { immediate: true })
  return { blocks, state, load }
}
