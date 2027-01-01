<template>
  <PageShell class="reader" :style="style">
    <PageHeader>
      <template #actions>
        <button
          ref="settings"
          type="button"
          class="tool"
          data-guide="recitation-size"
          aria-haspopup="dialog"
          :aria-label="t('reader.settings')"
          :title="t('reader.settings')"
          @click="open = true"
        >
          <span aria-hidden="true">Aa</span>
        </button>
        <!-- In the guide's place, so the row stays as it is from the first count on. -->
        <button
          v-if="counted"
          type="button"
          class="tool"
          :aria-label="t('recitation.clear')"
          :title="t('recitation.clear')"
          @click="clear"
        >
          <Icon name="lucide:rotate-ccw" aria-hidden="true" />
        </button>
        <slot v-else name="actions" />
      </template>
      <template v-if="$slots.outline" #default><slot name="outline" /></template>
    </PageHeader>

    <div class="opening">
      <h1>{{ title }}</h1>
      <p v-if="intro">{{ intro }}</p>
    </div>

    <slot />

    <footer class="note">
      <p v-if="saveFailed" role="alert">{{ t('recitation.saveFailed') }}</p>
      <slot name="end" />
      <p>
        <template v-if="!ownText">
          {{ t('recitation.source') }}
          <span lang="ms">{{ RECITATION_ATTRIBUTION.title }}</span>,
          {{ RECITATION_ATTRIBUTION.source }} ({{ RECITATION_ATTRIBUTION.year }}).
        </template>
        <slot name="sources" />
      </p>
    </footer>

    <ReadingSettings
      :show="open"
      :size="look.size"
      :paper="look.paper"
      :own="look.own"
      :home="look.home"
      @update:size="emit('resize', $event)"
      @update:paper="emit('look', { paper: $event })"
      @update:own="emit('look', { paper: 'own', own: $event })"
      @close="open = false"
    />
  </PageShell>
</template>

<script setup lang="ts">
// specs/yasin-tahlil/spec.md — organism: a long Arabic text on its paper. The header
// stays; the title scrolls away with the text.
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { RECITATION_ATTRIBUTION } from '@wsb/data/recitation/source'
import PageShell from '../atoms/PageShell.vue'
import ReadingSettings from '../molecules/ReadingSettings.vue'
import PageHeader from './PageHeader.vue'
import { paperStyle, type PaperChoice } from '~/utils/paper'
import { TEXT_SIZES, type ReadingLook } from '~/utils/recitationProgress'

const props = defineProps<{
  title: string
  intro?: string
  look: ReadingLook & { paper: PaperChoice; home: string }
  /** Something on this page has a count. */
  counted?: boolean
  saveFailed?: boolean
  /** An admin's own text, which the booklet does not have. */
  ownText?: boolean
}>()
const emit = defineEmits<{ resize: [size: number]; look: [change: Partial<ReadingLook>]; clear: [] }>()

const { t } = useI18n()
const open = ref(false)
const settings = ref<HTMLButtonElement | null>(null)
function clear() {
  if (!window.confirm(t('recitation.againConfirm'))) return
  // The button goes with the counts; the keyboard's place stays in the row.
  settings.value?.focus({ preventScroll: true })
  emit('clear')
}
const style = computed(() => ({
  ...paperStyle(props.look.paper, props.look.own, props.look.home),
  '--ayah-size': `${TEXT_SIZES[props.look.size]}rem`,
}))
</script>

<style scoped>
.reader {
  /* As tall as the text, or the header would stop sticking after the first screen. */
  align-items: flex-start;
  background: var(--bg);
  color: var(--fg);
}
.tool {
  display: grid;
  place-items: center;
  inline-size: 2.75rem;
  block-size: 2.75rem;
  padding: 0;
  border: 0;
  border-radius: var(--radius-md);
  background: transparent;
  color: var(--fg);
  font: inherit;
  font-size: var(--text-lg);
  font-weight: 600;
  cursor: pointer;
}
.tool:hover {
  background: var(--surface-alt);
}
.opening {
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
}
.opening h1 {
  margin: 0;
  font-size: var(--text-2xl);
  font-weight: 800;
  line-height: 1.2;
}
.opening p {
  margin: 0;
  color: var(--muted);
  font-size: var(--text-sm);
  line-height: 1.5;
}
.note {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: var(--space-5);
  color: var(--muted);
  font-size: var(--text-xs);
  text-align: center;
}
.note p {
  margin: 0;
}
.note :deep(a) {
  color: inherit;
}
</style>
