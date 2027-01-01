<template>
  <dialog
    ref="dialog"
    class="reading-settings"
    aria-labelledby="reading-settings-title"
    @close="emit('close')"
    @click="onBackdrop"
  >
    <div class="panel">
      <header>
        <h2 id="reading-settings-title">{{ t('reader.settings') }}</h2>
        <button type="button" class="close" :aria-label="t('data.close')" @click="emit('close')">
          <Icon name="lucide:x" aria-hidden="true" />
        </button>
      </header>

      <div class="row">
        <span>{{ t('recitation.size') }}</span>
        <TextSizeControl :model-value="size" :steps="TEXT_SIZES.length" @update:model-value="emit('update:size', $event)" />
      </div>

      <p id="reading-paper" class="label">{{ t('reader.paper') }}</p>
      <div class="papers" role="group" aria-labelledby="reading-paper">
        <button
          type="button"
          class="paper home"
          :style="{ background: home, color: inkFor(home) }"
          :aria-pressed="paper === 'home'"
          @click="emit('update:paper', 'home')"
        >
          <span class="letter" lang="ar" aria-hidden="true">ي</span>
          {{ t('reader.papers.home') }}
        </button>
        <button
          v-for="id in PAPER_IDS"
          :key="id"
          type="button"
          class="paper"
          :style="{ background: PAPERS[id].paper, color: PAPERS[id].ink }"
          :aria-pressed="paper === id"
          @click="emit('update:paper', id)"
        >
          <span class="letter" lang="ar" aria-hidden="true">ي</span>
          {{ t(`reader.papers.${id}`) }}
        </button>
        <label class="paper" :class="{ chosen: paper === 'own' }" :style="{ background: own, color: inkFor(own) }">
          <Icon name="lucide:pencil" class="letter" aria-hidden="true" />
          {{ t('reader.papers.own') }}
          <input type="color" :value="own" @click="emit('update:own', own)" @input="pick" />
        </label>
      </div>
    </div>
  </dialog>
</template>

<script setup lang="ts">
// specs/yasin-tahlil/spec.md — molecule: how the text looks. The native modal <dialog>
// handles Esc, focus and the backdrop, which stays clear so the text shows the change.
import { onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import TextSizeControl from './TextSizeControl.vue'
import { PAPERS, PAPER_IDS, inkFor, type PaperChoice } from '~/utils/paper'
import { TEXT_SIZES } from '~/utils/recitationProgress'

const props = defineProps<{ show: boolean; size: number; paper: PaperChoice; own: string; home: string }>()
const emit = defineEmits<{
  'update:size': [size: number]
  'update:paper': [paper: PaperChoice]
  'update:own': [colour: string]
  close: []
}>()
const { t } = useI18n()

const dialog = ref<HTMLDialogElement | null>(null)
function sync() {
  if (props.show && !dialog.value?.open) dialog.value?.showModal()
  else if (!props.show) dialog.value?.close()
}
watch(() => props.show, sync, { flush: 'post' })
onMounted(sync)

function onBackdrop(event: MouseEvent) {
  if (event.target === dialog.value) emit('close')
}
const pick = (event: Event) => emit('update:own', (event.target as HTMLInputElement).value)
</script>

<style scoped>
.reading-settings {
  inline-size: min(24rem, calc(100vw - 2 * var(--space-5)));
  padding: 0;
  border: 1px solid var(--border);
  border-radius: var(--radius-xl);
  background: var(--bg);
  color: var(--fg);
  box-shadow: var(--shadow);
}
.reading-settings::backdrop {
  background: rgb(0 0 0 / 12%);
}
.panel {
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
  padding: var(--space-5);
}
header,
.row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-4);
}
h2 {
  margin: 0;
  font-size: var(--text-lg);
}
.close {
  display: grid;
  place-items: center;
  inline-size: 2.75rem;
  block-size: 2.75rem;
  margin: calc(-1 * var(--space-3));
  padding: 0;
  border: 0;
  border-radius: var(--radius-md);
  background: transparent;
  color: var(--fg);
  font-size: var(--text-lg);
  cursor: pointer;
}
.label {
  margin: 0;
}
.papers {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: var(--space-3);
}
.paper {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: var(--space-1);
  min-block-size: 4.5rem;
  padding: var(--space-3);
  border: 1px solid var(--border);
  border-radius: var(--radius-lg);
  font: inherit;
  font-size: var(--text-sm);
  text-align: center;
  cursor: pointer;
}
/* The first, and the widest: six of the others fill two rows. */
.paper.home {
  grid-column: 1 / -1;
  flex-direction: row;
  min-block-size: 3rem;
  gap: var(--space-3);
}
.paper[aria-pressed='true'],
.paper.chosen {
  outline: 2px solid var(--fg);
  outline-offset: 2px;
  font-weight: 700;
}
.letter {
  font-family: 'Noto Naskh Arabic', system-ui, sans-serif;
  font-size: var(--text-xl);
  line-height: 1.3;
}
.paper input {
  position: absolute;
  inset: 0;
  inline-size: 100%;
  block-size: 100%;
  opacity: 0;
  cursor: pointer;
}
.paper:focus-within {
  outline: 2px solid var(--primary);
  outline-offset: 2px;
}
/* specs/web/spec.md — on a phone it is a bottom sheet, in the thumb zone. */
@media (max-width: 40rem) {
  .reading-settings {
    inline-size: 100%;
    max-inline-size: none;
    margin-block: auto 0;
    border-width: 1px 0 0;
    border-radius: var(--radius-xl) var(--radius-xl) 0 0;
  }
  .panel {
    padding-block-end: calc(var(--space-5) + var(--safe-bottom));
  }
}
</style>
