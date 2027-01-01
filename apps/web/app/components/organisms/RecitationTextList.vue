<template>
  <section>
    <h2>{{ title }}</h2>
    <ul>
      <li v-for="item in items" :key="item.id">
        <button type="button" class="row" :data-text="item.id" @click="emit('open', item.id)">
          <span class="name">{{ item.name }}</span>
          <span class="states">
            <span v-for="state in item.states" :key="state" :class="state">{{ t(`admin.texts.state.${state}`) }}</span>
          </span>
          <Icon name="lucide:chevron-right" class="chevron" aria-hidden="true" />
        </button>
      </li>
    </ul>
  </section>
</template>

<script setup lang="ts">
// specs/yasin-tahlil/spec.md (Editing) — organism: texts an admin can open, and how each
// one stands.
import { useI18n } from 'vue-i18n'

export type TextState = 'booklet' | 'edited' | 'live' | 'hidden' | 'draft'

defineProps<{ title: string; items: { id: string; name: string; states: TextState[] }[] }>()
const emit = defineEmits<{ open: [id: string] }>()
const { t } = useI18n()
</script>

<style scoped>
h2 {
  margin: 0;
  font-size: var(--text-lg);
}
ul {
  margin: 0;
  padding: 0;
  list-style: none;
}
li + li {
  border-block-start: 1px solid var(--border);
}
.row {
  display: flex;
  align-items: center;
  gap: var(--space-3);
  inline-size: 100%;
  min-block-size: 3.25rem;
  padding: var(--space-3) 0;
  border: 0;
  background: transparent;
  color: var(--fg);
  font: inherit;
  text-align: start;
  cursor: pointer;
}
.name {
  flex: 1;
  min-inline-size: 0;
  font-weight: 600;
  overflow-wrap: anywhere;
}
.states {
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: 0 var(--space-3);
  color: var(--muted);
  font-size: var(--text-sm);
}
.states .draft {
  color: var(--accent-text);
  font-weight: 600;
}
.chevron {
  flex: none;
  color: var(--muted);
}
[dir='rtl'] .chevron {
  transform: scaleX(-1);
}
</style>
