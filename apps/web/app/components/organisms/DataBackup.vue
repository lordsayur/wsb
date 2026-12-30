<template>
  <div class="data">
    <section data-guide="data-kept" aria-labelledby="data-kept">
      <h2 id="data-kept" class="title">{{ t('data.kept') }}</h2>
      <p v-if="kept.length === 0" class="muted">{{ t('data.nothing') }}</p>
      <ul v-else class="rows">
        <li v-for="row in kept" :key="row.name" class="row">
          <Icon :name="row.icon" class="icon" aria-hidden="true" />
          <span class="what">
            <strong>{{ row.name }}</strong>
            <span class="muted">{{ row.detail }}</span>
          </span>
        </li>
      </ul>
    </section>

    <section data-guide="data-backup" aria-labelledby="data-backup">
      <h2 id="data-backup" class="title">{{ t('data.backup') }}</h2>

      <div v-if="opened" ref="preview" class="opened" tabindex="-1" aria-labelledby="data-opened">
        <h3 id="data-opened" class="subtitle">{{ t('data.from', { date: opened.savedAt }) }}</h3>
        <ul class="rows">
          <li v-for="row in opened.rows" :key="row.name" class="row">
            <Icon :name="row.icon" class="icon" aria-hidden="true" />
            <span class="what">
              <strong>{{ row.name }}</strong>
              <span class="muted">{{ row.detail }}</span>
            </span>
          </li>
        </ul>
        <p>{{ opened.changes ? t('data.changes', { count: n(opened.changes) }) : t('data.same') }}</p>
        <p class="actions">
          <button v-if="opened.changes" type="button" class="primary" @click="emit('restore')">
            {{ t('data.restore') }}
          </button>
          <button type="button" @click="emit('cancel')">
            {{ t(opened.changes ? 'data.cancel' : 'data.close') }}
          </button>
        </p>
      </div>

      <template v-else>
        <p class="muted">{{ t('data.private') }}</p>
        <p class="actions">
          <button type="button" class="primary" :disabled="kept.length === 0" @click="emit('backup')">
            <Icon name="lucide:download" aria-hidden="true" />
            {{ t('data.save') }}
          </button>
          <label class="pick">
            <input
              type="file"
              class="visually-hidden"
              accept=".json,application/json"
              @change="pick"
            />
            {{ t('data.open') }}
          </label>
        </p>
      </template>

      <p v-if="error" role="alert" class="failed">{{ t(`data.error.${error}`) }}</p>
      <p v-else role="status">{{ done ? t(`data.done.${done}`) : '' }}</p>
    </section>
  </div>
</template>

<script setup lang="ts">
// specs/personal-data/spec.md — organism: what the device holds, and a backup of it.
import { nextTick, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { formatNumber } from '@wsb/core'

export interface DataRow {
  icon: string
  name: string
  detail: string
}

const props = defineProps<{
  kept: DataRow[]
  /** The backup opened, before anything is restored. */
  opened: { savedAt: string; rows: DataRow[]; changes: number } | null
  error: 'unreadable' | 'newer' | 'save' | null
  done: 'saved' | 'restored' | null
}>()
const emit = defineEmits<{ backup: []; open: [file: File]; restore: []; cancel: [] }>()

const { t, locale } = useI18n()
const n = (value: number) => formatNumber(value, locale.value)

function pick(event: Event) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  // So that the same file can be chosen again.
  if (file) emit('open', file)
  input.value = ''
}

const preview = ref<HTMLElement | null>(null)
watch(
  () => props.opened,
  (opened) => {
    if (opened) void nextTick(() => preview.value?.focus())
  },
)
</script>

<style scoped>
.data,
section,
.opened {
  display: flex;
  flex-direction: column;
}
.data {
  gap: var(--space-6);
}
section,
.opened {
  gap: var(--space-4);
}
.opened {
  padding: var(--space-5);
  border: 1px solid var(--border);
  border-radius: var(--radius-lg);
  background: var(--surface);
}
.opened:focus {
  outline: none;
}
.title,
.subtitle,
p,
.rows {
  margin: 0;
}
.title {
  font-size: var(--text-lg);
}
.subtitle {
  font-size: var(--text-md);
}
.rows {
  padding: 0;
  list-style: none;
}
.row {
  display: flex;
  align-items: center;
  gap: var(--space-5);
  padding-block: var(--space-4);
}
.row + .row {
  border-block-start: 1px solid var(--border);
}
.icon {
  flex: none;
  font-size: var(--text-xl);
  color: var(--accent-text);
}
.what {
  min-inline-size: 0;
  display: flex;
  flex-direction: column;
  gap: var(--space-1);
}
.muted {
  font-size: var(--text-sm);
  color: var(--muted);
}
.failed {
  color: var(--danger);
}
.actions {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-3);
}
.actions button,
.pick {
  display: inline-flex;
  align-items: center;
  gap: var(--space-2);
  min-block-size: 2.75rem;
  padding-inline: var(--space-5);
  border: 1px solid var(--border);
  border-radius: var(--radius-md);
  background: var(--surface);
  color: var(--fg);
  font: inherit;
  font-weight: 600;
  cursor: pointer;
}
.actions .primary {
  border-color: var(--primary);
  background: var(--primary);
  color: var(--primary-fg);
}
.actions button:disabled {
  opacity: 0.5;
  cursor: default;
}
.pick:focus-within {
  outline: 2px solid var(--accent-text);
  outline-offset: 2px;
}
</style>
