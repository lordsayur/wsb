// specs/tasbih/spec.md — the reader's zikir, with the samples in their language.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { ZIKIR_SAMPLES, listZikir, type ZikirItem } from '@wsb/core'
import { tasbihStore } from '~/utils/personalStore'
import { usePersonalData } from './usePersonalData'

export function useZikir() {
  const { t } = useI18n()
  const { data: book, ready, saveFailed, save } = usePersonalData(tasbihStore)
  const samples = computed<ZikirItem[]>(() =>
    ZIKIR_SAMPLES.map(({ id, limits }) => ({
      id,
      name: t(`zikir.samples.${id}`),
      limits: limits.map((limit) => ({
        name: limit.id && t(`zikir.samples.${limit.id}`),
        target: limit.target,
      })),
    })),
  )
  const items = computed(() => listZikir(book.value, samples.value))
  return { book, items, ready, saveFailed, save }
}
