<template>
  <p v-if="items.length === 0" class="empty">{{ t('admin.moon.empty') }}</p>
  <ul v-else class="months">
    <li v-for="item in items" :key="item.key" class="month">
      <div>
        <h2 class="name">{{ item.name }}</h2>
        <p class="line">{{ t('admin.moon.evening', { date: item.evening }) }}</p>
        <p class="line">{{ t('admin.moon.published', { date: item.published }) }}</p>
      </div>

      <div class="answers" role="group" :aria-label="item.name">
        <button
          v-for="answer in item.answers"
          :key="String(answer.seen)"
          type="button"
          class="answer"
          :class="{ chosen: item.seen === answer.seen }"
          :aria-pressed="item.seen === answer.seen"
          :disabled="busy || !item.open"
          @click="choose(item, answer.seen)"
        >
          <span class="label">
            <Icon v-if="item.seen === answer.seen" name="lucide:check" aria-hidden="true" />
            {{ t(answer.seen ? 'admin.moon.seen' : 'admin.moon.unseen') }}
          </span>
          <span>{{ t('admin.moon.starts', { date: answer.starts }) }}</span>
        </button>
      </div>

      <p v-if="!item.open" class="line">
        {{ t('admin.moon.opens', { date: item.evening }) }}
      </p>
      <button
        v-if="item.seen !== null"
        type="button"
        class="clear"
        :disabled="busy"
        @click="$emit('answer', item.key, null)"
      >
        {{ t('admin.moon.clear') }}
      </button>
    </li>
  </ul>
</template>

<script setup lang="ts">
// specs/web/spec.md — organism: one card per Hijri month waiting for its moon
// sighting. The page asks for confirmation; the `admin` function decides.
import { useI18n } from 'vue-i18n'

export interface MoonItem {
  key: string
  name: string
  /** The evening the crescent is looked for, formatted. */
  evening: string
  published: string
  /** The recorded answer; null when there is none. */
  seen: boolean | null
  /** Whether that evening's date has come. */
  open: boolean
  answers: { seen: boolean; starts: string }[]
}

withDefaults(defineProps<{ items: MoonItem[]; busy?: boolean }>(), { busy: false })
const emit = defineEmits<{ answer: [key: string, seen: boolean | null] }>()

const { t } = useI18n()

function choose(item: MoonItem, seen: boolean) {
  if (item.seen !== seen) emit('answer', item.key, seen)
}
</script>

<style scoped>
.empty {
  margin: 0;
  color: var(--muted);
}
.months {
  margin: 0;
  padding: 0;
  list-style: none;
  display: flex;
  flex-direction: column;
  gap: var(--space-5);
}
.month {
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
  max-width: var(--measure-deck);
  padding: var(--space-5);
  border: 1px solid var(--border);
  border-radius: var(--radius-lg);
  background: var(--surface);
}
.name {
  margin: 0 0 var(--space-1);
  font-size: var(--text-lg);
}
.line {
  margin: 0;
  font-size: var(--text-sm);
  color: var(--muted);
}
.answers {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(13rem, 1fr));
  gap: var(--space-3);
}
.answer {
  display: flex;
  flex-direction: column;
  gap: var(--space-1);
  padding: var(--space-4);
  border: 1px solid var(--border);
  border-radius: var(--radius-md);
  background: var(--surface-2);
  font: inherit;
  font-size: var(--text-sm);
  text-align: start;
  cursor: pointer;
}
.answer.chosen {
  border-color: var(--primary);
  background: var(--primary);
  color: var(--primary-fg);
}
.label {
  display: inline-flex;
  align-items: center;
  gap: var(--space-2);
  font-size: var(--text-md);
  font-weight: 700;
}
.clear {
  align-self: flex-start;
  min-height: var(--control-h);
  padding: 0 var(--space-4);
  border: 1px solid var(--border);
  border-radius: var(--radius-md);
  background: transparent;
  font: inherit;
  font-size: var(--text-sm);
  cursor: pointer;
}
button:disabled {
  cursor: not-allowed;
}
.answer:disabled:not(.chosen),
.clear:disabled {
  opacity: 0.55;
}
</style>
