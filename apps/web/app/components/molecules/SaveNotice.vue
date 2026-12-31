<template>
  <div class="notice" role="status">
    <Transition name="pop">
      <p v-if="message" class="box" :class="{ failed }">
        <span>{{ message }}</span>
        <button v-if="failed" type="button" @click="$emit('close')">{{ t('action.close') }}</button>
      </p>
    </Transition>
  </div>
</template>

<script setup lang="ts">
// specs/mosques/spec.md — molecule: how a save went, at the bottom of the screen. A
// failure stays until it is closed.
import { onBeforeUnmount, watch } from 'vue'
import { useI18n } from 'vue-i18n'

const SHOWN_MS = 3000

const props = defineProps<{ message: string; failed?: boolean }>()
const emit = defineEmits<{ close: [] }>()
const { t } = useI18n()

let timer: ReturnType<typeof setTimeout> | undefined
watch(
  () => [props.message, props.failed],
  () => {
    clearTimeout(timer)
    if (props.message && !props.failed) timer = setTimeout(() => emit('close'), SHOWN_MS)
  },
  { immediate: true },
)
onBeforeUnmount(() => clearTimeout(timer))
</script>

<style scoped>
.notice {
  position: fixed;
  inset-inline: var(--space-4);
  /* Clear of the Save bar of a form. */
  bottom: calc(5rem + env(safe-area-inset-bottom));
  z-index: 60;
  display: flex;
  justify-content: center;
  pointer-events: none;
}
.box {
  display: flex;
  align-items: center;
  gap: var(--space-4);
  margin: 0;
  padding: var(--space-3) var(--space-5);
  border: 1px solid var(--border);
  border-radius: var(--radius-lg);
  background: var(--surface-2);
  color: var(--fg);
  box-shadow: var(--shadow);
  pointer-events: auto;
}
.box span {
  min-inline-size: 0;
  overflow-wrap: anywhere;
}
.failed {
  border-color: var(--danger);
}
button {
  flex: none;
  min-block-size: 2.75rem;
  padding: 0 var(--space-3);
  border: 0;
  background: transparent;
  color: var(--accent-text);
  font: inherit;
  font-weight: 600;
  cursor: pointer;
}
</style>
