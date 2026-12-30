<template>
  <dialog ref="dialog" class="reset" aria-labelledby="reset-title" @cancel.prevent="emit('close')" @click="onBackdrop">
    <div class="panel">
      <h2 id="reset-title" class="title">{{ t('tasbih.resetTitle') }}</h2>
      <button v-for="choice in choices" :key="choice.to" type="button" @click="emit('choose', choice.total)">
        <i18n-t :keypath="LABELS[choice.to]" tag="span" scope="global">
          <template #name><ZikirName :name="choice.name" /></template>
        </i18n-t>
      </button>
      <button type="button" class="cancel" @click="emit('close')">{{ t('data.cancel') }}</button>
    </div>
  </dialog>
</template>

<script setup lang="ts">
// specs/tasbih/spec.md — molecule: where the reset key can take a zikir back to. The
// native modal <dialog> handles Esc, focus and the backdrop.
import { onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import type { ZikirReset } from '@wsb/core'
import ZikirName from '~/components/atoms/ZikirName.vue'

const props = defineProps<{
  show: boolean
  choices: (ZikirReset & { name: string })[]
}>()
const emit = defineEmits<{ choose: [total: number]; close: [] }>()

const { t } = useI18n()
const LABELS = {
  limit: 'tasbih.resetLimit',
  previous: 'tasbih.resetPrevious',
  start: 'tasbih.resetStart',
} as const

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
</script>

<style scoped>
.reset {
  inline-size: min(24rem, calc(100vw - 2 * var(--space-5)));
  padding: 0;
  border: 1px solid var(--border);
  border-radius: var(--radius-xl);
  background: var(--surface);
  color: var(--fg);
  box-shadow: var(--shadow);
  cursor: default;
}
.reset::backdrop {
  background: rgb(0 0 0 / 45%);
}
.panel {
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
  padding: var(--space-5);
}
.title {
  margin: 0;
  font-size: var(--text-lg);
}
button {
  min-block-size: 2.75rem;
  padding: var(--space-2) var(--space-5);
  border: 1px solid var(--border);
  border-radius: var(--radius-md);
  background: transparent;
  color: var(--fg);
  font: inherit;
  font-weight: 600;
  text-align: start;
  overflow-wrap: anywhere;
  cursor: pointer;
}
button:hover {
  background: color-mix(in srgb, var(--primary) 16%, transparent);
}
.cancel {
  border-color: transparent;
  color: var(--muted);
}
/* specs/web/spec.md — on a phone it is a bottom sheet, in the thumb zone. */
@media (max-width: 40rem) {
  .reset {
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
