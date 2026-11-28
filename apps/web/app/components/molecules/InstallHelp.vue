<template>
  <dialog
    ref="dialog"
    class="install-help"
    @cancel.prevent="emit('close')"
    @click="onBackdrop"
  >
    <div class="panel" @click.stop>
      <h2 class="title">{{ title }}</h2>
      <ol class="steps">
        <li v-for="(step, index) in steps" :key="index">{{ step }}</li>
      </ol>
      <button type="button" class="close" @click="emit('close')">
        {{ closeLabel }}
      </button>
    </div>
  </dialog>
</template>

<script setup lang="ts">
// specs/web/spec.md — molecule: install steps for browsers that cannot prompt
// natively (iOS has no `beforeinstallprompt`). The native modal <dialog>
// handles Esc, focus trapping and the backdrop.
import { onMounted, ref, watch } from 'vue'

const props = defineProps<{
  show?: boolean
  title: string
  steps: string[]
  closeLabel: string
}>()

const emit = defineEmits<{ close: [] }>()

const dialog = ref<HTMLDialogElement | null>(null)

function sync(show: boolean) {
  const el = dialog.value
  if (!el) return
  if (show && !el.open) el.showModal()
  else if (!show && el.open) el.close()
}

function onBackdrop(event: MouseEvent) {
  if (event.target === dialog.value) emit('close')
}

watch(() => props.show, sync)
onMounted(() => sync(props.show))
</script>

<style scoped>
.install-help {
  padding: 0;
  border: 1px solid var(--border);
  border-radius: var(--radius-xl);
  background: var(--surface);
  color: var(--fg);
  box-shadow: var(--shadow);
  max-inline-size: min(28rem, calc(100vw - 2rem));
}
.install-help::backdrop {
  background: color-mix(in srgb, #000 55%, transparent);
}
.panel {
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
  padding: var(--space-5) 1.2rem;
}
.title {
  margin: 0;
  font-size: var(--text-lg);
  font-weight: 800;
}
.steps {
  margin: 0;
  padding-inline-start: 1.2rem;
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
  font-size: var(--text-sm);
  line-height: 1.45;
}
.close {
  align-self: flex-end;
  font: inherit;
  padding: var(--space-2) 0.9rem;
  border: 0;
  border-radius: var(--radius-md);
  background: var(--primary);
  color: var(--primary-fg);
  font-weight: 700;
  cursor: pointer;
}
</style>
