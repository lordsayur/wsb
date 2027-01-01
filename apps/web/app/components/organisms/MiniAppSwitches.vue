<template>
  <ul>
    <li v-for="app in MINI_APPS" :key="app.id">
      <label>
        <Icon :name="app.icon" class="icon" aria-hidden="true" />
        <span class="name">{{ t(app.name) }}</span>
        <span class="state" aria-hidden="true">{{ t(isOn(app.id) ? 'admin.menu.shown' : 'admin.menu.hidden') }}</span>
        <input
          type="checkbox"
          role="switch"
          :checked="isOn(app.id)"
          :aria-disabled="busy !== null"
          @change="change(app.id, $event)"
        />
      </label>
    </li>
  </ul>
</template>

<script setup lang="ts">
// specs/web/spec.md (Admin menu) — organism: one switch for each mini app.
import { useI18n } from 'vue-i18n'
import type { MiniAppId } from '@wsb/data/menu'
import { MINI_APPS } from '~/utils/miniApps'

const props = defineProps<{
  hidden: readonly MiniAppId[]
  /** The one being saved; it already stands where it was put. */
  busy: MiniAppId | null
}>()
const emit = defineEmits<{ set: [id: MiniAppId, shown: boolean] }>()
const { t } = useI18n()

const isOn = (id: MiniAppId) => props.hidden.includes(id) === (props.busy === id)
function change(id: MiniAppId, event: Event) {
  const box = event.target as HTMLInputElement
  // Not `disabled`: that would drop the keyboard's place on every save.
  if (!props.busy) emit('set', id, box.checked)
  // What is stored decides, so a refused change goes back by itself.
  box.checked = isOn(id)
}
</script>

<style scoped>
ul {
  margin: 0;
  padding: 0;
  list-style: none;
}
li + li {
  border-block-start: 1px solid var(--border);
}
label {
  display: flex;
  align-items: center;
  gap: var(--space-4);
  min-block-size: 3.5rem;
  cursor: pointer;
}
.icon {
  flex: none;
  color: var(--accent-text);
  font-size: var(--text-lg);
}
.name {
  flex: 1;
  min-inline-size: 0;
  font-weight: 600;
}
.state {
  color: var(--muted);
  font-size: var(--text-sm);
}
input {
  position: relative;
  flex: none;
  appearance: none;
  inline-size: 2.75rem;
  block-size: 1.6rem;
  margin: 0;
  border: 1px solid var(--muted);
  border-radius: var(--radius-pill);
  background: var(--surface-2);
  cursor: inherit;
}
input::before {
  content: '';
  position: absolute;
  inset-block: 0.2rem;
  inset-inline-start: 0.2rem;
  aspect-ratio: 1;
  border-radius: 50%;
  background: var(--muted);
}
input:checked {
  border-color: transparent;
  background: var(--primary);
}
input:checked::before {
  inset-inline: auto 0.2rem;
  background: var(--primary-fg);
}
input[aria-disabled='true'] {
  cursor: progress;
}
</style>
