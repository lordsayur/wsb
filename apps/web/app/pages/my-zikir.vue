<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { removeZikir, type Zikir } from '@wsb/core'
import GuideButton from '~/components/atoms/GuideButton.vue'
import PageShell from '~/components/atoms/PageShell.vue'
import SyncStatus from '~/components/molecules/SyncStatus.vue'
import PageHeader from '~/components/organisms/PageHeader.vue'
import ZikirEditor from '~/components/organisms/ZikirEditor.vue'
import ZikirList from '~/components/organisms/ZikirList.vue'
import { useCloud } from '~/composables/useCloud'
import { useGuide } from '~/composables/useGuide'
import { useTasbihProgress } from '~/composables/useTasbihProgress'
import { useZikir } from '~/composables/useZikir'

// specs/tasbih/spec.md — `/my-zikir`: add, change and delete the zikir to count.
const { t } = useI18n()
const { status } = useCloud()
const { book, items, ready, saveFailed, save } = useZikir()
const { progress, update } = useTasbihProgress()

/** The id being changed; empty for a new one, null for the list. */
const editing = ref<string | null>(null)
const edited = computed(() => items.value.find(({ id }) => id === editing.value))

/** Said above the list after a save, until something else is done. */
const saved = ref(false)
const note = ref<HTMLElement | null>(null)
watch(editing, (id) => {
  if (id !== null) saved.value = false
})

function keep(zikir: Zikir) {
  const before = edited.value
  const same =
    before && JSON.stringify([before.name, before.limits]) === JSON.stringify([zikir.name, zikir.limits])
  // An untouched sample goes on following the app's language.
  if (!same) {
    const id =
      editing.value ||
      `z${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`
    save({ ...book.value, [id]: zikir })
  }
  editing.value = null
  saved.value = !saveFailed.value
  void nextTick(() => note.value?.focus())
}

function remove(id: string) {
  const name = items.value.find((item) => item.id === id)?.name ?? ''
  if (!window.confirm(t('zikir.deleteConfirm', { name }))) return
  saved.value = false
  save(removeZikir(book.value, id))
  const { [id]: _, ...totals } = progress.value.totals
  update({ totals, chosen: progress.value.chosen === id ? '' : progress.value.chosen })
}

function use(id: string) {
  update({ chosen: id })
  void navigateTo('/tasbih')
}

const { start: startGuide } = useGuide('zikir', {
  ready: () => ready.value && editing.value === null,
})

useSeoMeta({ title: () => t('zikir.title'), description: () => t('zikir.intro') })
</script>

<template>
  <PageShell>
    <PageHeader :title="t('zikir.title')" :intro="t('zikir.intro')">
      <template v-if="editing === null" #actions><GuideButton @click="startGuide" /></template>
      <template v-if="status" #badge>
        <NuxtLink to="/your-data" class="sync-link"><SyncStatus :status="status" /></NuxtLink>
      </template>
    </PageHeader>
    <p v-if="saveFailed" role="alert" class="failed">{{ t('fasting.saveFailed') }}</p>
    <section v-if="editing !== null" aria-labelledby="zikir-edit">
      <h2 id="zikir-edit">{{ t(edited ? 'zikir.editTitle' : 'zikir.newTitle') }}</h2>
      <ZikirEditor :key="editing" :zikir="edited" @save="keep" @cancel="editing = null" />
    </section>
    <template v-else-if="ready">
      <p v-if="saved" ref="note" class="saved" role="status" tabindex="-1">{{ t('zikir.saved') }}</p>
      <ZikirList :items="items" @use="use" @edit="editing = $event" @remove="remove" @add="editing = ''" />
      <NuxtLink to="/tasbih" class="back">{{ t('zikir.back') }}</NuxtLink>
    </template>
  </PageShell>
</template>

<style scoped>
h2 {
  margin: 0 0 var(--space-5);
  font-size: var(--text-lg);
}
.back {
  align-self: flex-start;
  padding-block: var(--space-4);
  color: var(--accent-text);
  font-weight: 600;
}
.saved {
  margin: 0;
  color: var(--accent-text);
  font-weight: 600;
}
.saved:focus {
  outline: none;
}
.failed {
  margin: 0;
  color: var(--danger);
}
</style>
