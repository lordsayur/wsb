<template>
  <div class="zikir">
    <p v-if="items.length === 0" class="muted">{{ t('zikir.empty') }}</p>
    <ul v-else class="rows">
      <li v-for="item in items" :key="item.id" class="row">
        <div class="what">
          <strong><ZikirName :name="item.name" /></strong>
          <span class="muted">
            <template v-for="(limit, index) in item.limits" :key="index">
              <template v-if="index > 0"> · </template>
              <template v-if="limit.name"><ZikirName :name="limit.name" />&nbsp;</template>{{ formatNumber(limit.target, locale) }}
            </template>
          </span>
        </div>
        <div class="tools">
          <button type="button" class="use" data-guide="zikir-use" :aria-label="t('zikir.useLabel', { name: item.name })" @click="emit('use', item.id)">
            {{ t('zikir.use') }}
          </button>
          <button type="button" class="icon" data-guide="zikir-edit" :aria-label="t('zikir.edit', { name: item.name })" @click="emit('edit', item.id)">
            <Icon name="lucide:pencil" aria-hidden="true" />
          </button>
          <button type="button" class="icon" :aria-label="t('zikir.delete', { name: item.name })" @click="emit('remove', item.id)">
            <Icon name="lucide:trash-2" aria-hidden="true" />
          </button>
        </div>
      </li>
    </ul>
    <p v-if="full" class="muted">{{ t('zikir.full', { count: formatNumber(ZIKIR_MAX, locale) }) }}</p>
    <button v-else type="button" class="add" data-guide="zikir-add" @click="emit('add')">
      <Icon name="lucide:plus" aria-hidden="true" />
      {{ t('zikir.add') }}
    </button>
  </div>
</template>

<script setup lang="ts">
// specs/tasbih/spec.md — organism: the reader's zikir and what can be done with each.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import ZikirName from '~/components/atoms/ZikirName.vue'
import { ZIKIR_MAX, formatNumber, type ZikirItem } from '@wsb/core'

const props = defineProps<{ items: ZikirItem[] }>()
const emit = defineEmits<{ use: [id: string]; edit: [id: string]; remove: [id: string]; add: [] }>()

const { t, locale } = useI18n()
const full = computed(() => props.items.length >= ZIKIR_MAX)
</script>

<style scoped>
.zikir {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: var(--space-5);
}
.rows {
  width: 100%;
  margin: 0;
  padding: 0;
  list-style: none;
}
.row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-2);
  padding-block: var(--space-4);
}
.row + .row {
  border-block-start: 1px solid var(--border);
}
.what {
  /* On a phone the buttons go under it. */
  flex: 1 1 14rem;
  min-inline-size: 0;
  display: flex;
  flex-direction: column;
  gap: var(--space-1);
  overflow-wrap: anywhere;
}
.tools {
  display: flex;
  gap: var(--space-2);
}
.muted {
  margin: 0;
  color: var(--muted);
  font-size: var(--text-sm);
}
button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: var(--space-2);
  min-block-size: 2.75rem;
  min-inline-size: 2.75rem;
  border: 1px solid var(--border);
  border-radius: var(--radius-md);
  background: var(--surface);
  color: var(--fg);
  font: inherit;
  font-weight: 600;
  cursor: pointer;
}
.use,
.add {
  padding-inline: var(--space-5);
}
.icon {
  border-color: transparent;
  background: none;
  color: var(--muted);
}
.add {
  border-color: var(--primary);
  background: var(--primary);
  color: var(--primary-fg);
}
</style>
