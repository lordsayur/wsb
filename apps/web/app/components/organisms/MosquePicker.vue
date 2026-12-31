<template>
  <section class="picker">
    <button v-if="canAdd" type="button" class="button add" @click="$emit('add')">
      <Icon name="lucide:plus" aria-hidden="true" />
      {{ t('admin.mosques.newMosque') }}
    </button>
    <div class="pair">
      <label class="field">
        <span>{{ t('mosques.search') }}</span>
        <input v-model="query" type="search" autocomplete="off" enterkeyhint="search" />
      </label>
      <label class="field">
        <span>{{ t('admin.mosques.show') }}</span>
        <select v-model="show">
          <option v-for="option in options" :key="option.id" :value="option.id">{{ option.label }}</option>
        </select>
      </label>
    </div>

    <p class="hint" role="status">
      {{ rows.length ? t('mosques.count', { count: formatNumber(rows.length, locale) }) : t('admin.mosques.noMatch') }}
    </p>
    <div v-if="!rows.length && (query || show)" class="actions">
      <button type="button" class="button" @click="showAll">{{ t('admin.mosques.showAll') }}</button>
    </div>
    <ul class="rows">
      <li v-for="row in rows" :key="row.id">
        <button type="button" class="row" :data-mosque="row.id" @click="$emit('choose', row.id)">
          <span class="what">
            <span class="name">{{ row.name }}</span>
            <span class="hint">{{ row.place }}</span>
            <span v-if="row.gaps.length" class="hint">
              <template v-for="(gap, index) in row.gaps" :key="gap">{{ index ? ' · ' : '' }}<span :class="{ urgent: URGENT.includes(gap) }">{{ t(`admin.mosques.gap.${gap}`) }}</span></template>
            </span>
          </span>
          <Icon name="lucide:chevron-right" class="chevron" aria-hidden="true" />
        </button>
      </li>
    </ul>
  </section>
</template>

<script setup lang="ts">
// specs/mosques/spec.md — organism: the mosques to look after, searched or narrowed to
// those that lack something.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { formatNumber } from '@wsb/core'
import type { MosqueRecord } from '@wsb/data/mosques'
import { GAPS, gapsOf, matchesWords, type Gap } from '~/utils/mosques'

const props = defineProps<{ items: MosqueRecord[]; canAdd?: boolean }>()
defineEmits<{ choose: [id: string]; add: [] }>()
const query = defineModel<string>('query', { default: '' })
/** Empty for all of them. */
const show = defineModel<Gap | ''>('show', { default: '' })

const { t, locale } = useI18n()
/** Readers cannot see or find the mosque; the rest is only nice to have. */
const URGENT: readonly Gap[] = ['inactive', 'location']
const all = computed(() =>
  props.items
    .map((mosque) => ({ mosque, gaps: gapsOf(mosque) }))
    .toSorted((left, right) => left.mosque.name.localeCompare(right.mosque.name, 'ms')),
)
const options = computed(() =>
  (['', ...GAPS] as const).map((id) => {
    const count = id ? all.value.filter(({ gaps }) => gaps.includes(id)).length : all.value.length
    return { id, label: `${t(`admin.mosques.gap.${id || 'all'}`)} (${formatNumber(count, locale.value)})` }
  }),
)
const rows = computed(() =>
  all.value
    .filter(({ mosque, gaps }) => (!show.value || gaps.includes(show.value)) && matchesWords(mosque, query.value))
    .map(({ mosque, gaps }) => ({
      id: mosque.id,
      name: mosque.name,
      place: [mosque.address, t(`mosques.district.${mosque.district}`)].filter(Boolean).join(', '),
      gaps,
    })),
)

function showAll() {
  query.value = ''
  show.value = ''
}
</script>

<style scoped src="../../assets/css/form.css" />
<style scoped>
.picker {
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
}
.add {
  align-self: flex-start;
  gap: var(--space-2);
}
.rows {
  margin: 0;
  padding: 0;
  list-style: none;
}
.rows > li + li {
  border-block-start: 1px solid var(--border);
}
.row {
  inline-size: 100%;
  display: flex;
  align-items: center;
  gap: var(--space-4);
  min-block-size: 2.75rem;
  padding: var(--space-4) 0;
  border: 0;
  background: transparent;
  color: var(--fg);
  font: inherit;
  text-align: start;
  cursor: pointer;
}
.row:hover .name {
  text-decoration: underline;
  text-underline-offset: 0.2em;
}
.what {
  flex: 1;
  min-inline-size: 0;
  display: flex;
  flex-direction: column;
  overflow-wrap: anywhere;
}
.name {
  font-weight: 600;
}
.urgent {
  color: var(--accent-text);
}
.chevron {
  flex: none;
  color: var(--muted);
}
[dir='rtl'] .chevron {
  transform: scaleX(-1);
}
</style>
