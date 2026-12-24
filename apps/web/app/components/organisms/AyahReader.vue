<template>
  <article class="ayah-card">
    <div
      ref="pane"
      class="texts"
      role="group"
      :tabindex="0"
      :aria-label="passageLabel"
    >
      <template v-if="loading && texts.length === 0">
        <div class="skeleton" aria-hidden="true" />
      </template>
      <template v-else-if="unavailable">
        <p class="unavailable" role="alert">{{ unavailableLabel }}</p>
        <button type="button" class="retry" @click="emit('retry')">
          {{ retryLabel }}
        </button>
      </template>
      <template v-else>
        <AyahRow
          v-for="(text, i) in texts"
          :key="i"
          :text="text"
          :shown="shown[i] ?? false"
          :status="audioIndex === i ? audioStatus : 'idle'"
          :label="i === 0 ? ayahLabel : undefined"
          :play-label="playLabel"
          :pause-label="pauseLabel"
          :reveal-label="revealTextLabel"
          :error-label="audioErrorLabel"
          :retry-label="retryLabel"
          @toggle-audio="emit('toggleAudio', i)"
          @reveal-text="emit('revealText', i)"
        />
      </template>
    </div>

    <div class="reveals" role="group" :aria-label="revealsLabel">
      <RevealChip
        v-for="item in reveals"
        :key="item.kind"
        :label="item.label"
        :value="item.value"
        :icon="item.icon"
        :revealed="revealed[item.kind]"
        :disabled="loading || unavailable"
        @reveal="emit('reveal', item.kind)"
      />
    </div>

    <p v-if="atEnd" class="end" role="status">{{ endLabel }}</p>

    <div class="actions">
      <button type="button" class="primary" :disabled="atEnd" @click="emit('next')">
        {{ nextLabel }}
      </button>
      <button type="button" @click="emit('newAyah')">{{ newAyahLabel }}</button>
      <button
        type="button"
        class="filter"
        :aria-label="changeFilterLabel"
        :title="changeFilterLabel"
        @click="emit('changeFilter')"
      >
        <Icon name="lucide:sliders-horizontal" aria-hidden="true" />
      </button>
    </div>
  </article>
</template>

<script setup lang="ts">
// specs/quran/spec.md — organism: the reading state. Arabic only until the
// reader reveals a hint; the host owns all state and text loading.
import { nextTick, ref, watch } from 'vue'
import type { Reveal } from '@wsb/core'
import RevealChip from '../molecules/RevealChip.vue'
import AyahRow from '../molecules/AyahRow.vue'

const props = withDefaults(
  defineProps<{
    texts: readonly (string | null)[]
    shown: readonly boolean[]
    revealed: Reveal
    audioIndex: number | null
    audioStatus: 'idle' | 'loading' | 'playing' | 'error'
    /** The three hints: what each tile asks for, and the value it then holds. */
    reveals: readonly {
      kind: 'juz' | 'surah' | 'ayah'
      label: string
      value: string
      icon: string
    }[]
    revealsLabel: string
    passageLabel: string
    ayahLabel: string
    nextLabel: string
    newAyahLabel: string
    changeFilterLabel: string
    endLabel: string
    unavailableLabel: string
    retryLabel: string
    playLabel: string
    pauseLabel: string
    revealTextLabel: string
    audioErrorLabel: string
    loading?: boolean
    unavailable?: boolean
    atEnd?: boolean
  }>(),
  { loading: false, unavailable: false, atEnd: false },
)

const pane = ref<HTMLElement | null>(null)
let rendered = 0

watch(
  () => props.texts.length,
  async (length) => {
    if (length <= rendered) {
      rendered = length
      return
    }
    rendered = length
    await nextTick()
    pane.value?.scrollTo({ top: pane.value.scrollHeight, behavior: 'smooth' })
  },
  { immediate: true },
)

// A text revealed below the fold comes up to the top of the pane.
watch(
  () => props.shown,
  async (now, before) => {
    const row = now.findIndex((shown, i) => shown && before[i] === false)
    if (row < 0) return
    await nextTick()
    const box = pane.value
    const target = box?.querySelectorAll('.ayah-row')[row]?.getBoundingClientRect()
    if (!box || !target) return
    const view = box.getBoundingClientRect()
    if (target.bottom <= view.bottom) return
    box.scrollBy({ top: target.top - view.top - 20, behavior: 'smooth' })
  },
)

const emit = defineEmits<{
  next: []
  reveal: [kind: 'juz' | 'surah' | 'ayah']
  newAyah: []
  changeFilter: []
  retry: []
  toggleAudio: [index: number]
  revealText: [index: number]
}>()
</script>

<style scoped>
.ayah-card {
  display: flex;
  /* Fills the page's free height; only the pane inside gives way. */
  flex: 1 0 auto;
  flex-direction: column;
  gap: var(--space-4);
}
.texts {
  display: flex;
  flex-direction: column;
  flex: 1 1 0;
  min-block-size: 11rem;
  overflow-y: auto;
  overscroll-behavior: contain;
  padding: 1.25rem;
  border: 1px solid var(--border);
  border-radius: var(--radius-lg);
  background: var(--surface);
}
.texts:focus-visible {
  outline: 2px solid var(--primary);
  outline-offset: 2px;
}
/* A short ayah sits in the middle of the pane; auto margins never clip a long
   one the way centring would. */
.texts > .ayah-row:only-child {
  margin-block: auto;
}
.texts > .ayah-row + .ayah-row {
  margin-top: 1rem;
  padding-top: 1rem;
  border-top: 1px solid var(--border);
}
.reveals {
  display: grid;
  /* The surah's name is the long one. */
  grid-template-columns: minmax(0, 1fr) minmax(0, 1.5fr) minmax(0, 1fr);
  gap: var(--space-3);
}
.actions {
  display: grid;
  grid-template-columns: 1.2fr 1fr 3rem;
  gap: var(--space-3);
}
.actions button {
  min-height: 3rem;
  padding: 0 var(--space-3);
  font: inherit;
  font-size: 0.9rem;
  color: var(--fg);
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--radius-md);
  cursor: pointer;
}
.actions .primary {
  background: var(--primary);
  color: var(--primary-fg);
  border-color: transparent;
  font-weight: 600;
}
.actions .filter {
  display: grid;
  place-items: center;
  padding: 0;
  font-size: 1.1rem;
}
.actions button:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}
.skeleton {
  height: 5rem;
  border-radius: var(--radius-md);
}
.unavailable {
  margin: 0;
  color: var(--muted);
}
.retry {
  align-self: flex-start;
  font: inherit;
  color: var(--fg);
  background: transparent;
  border: 1px solid var(--border);
  border-radius: var(--radius-md);
  padding: 0.4rem 0.8rem;
  cursor: pointer;
}
.end {
  margin: 0;
  font-size: 0.85rem;
  color: var(--muted);
}
</style>
