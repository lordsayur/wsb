<template>
  <section class="editor">
    <header class="head">
      <h2>{{ t('mosques.activities') }}</h2>
      <button v-if="editing !== 'new'" type="button" class="button main" @click="editing = 'new'">
        {{ t('admin.mosques.addActivity') }}
      </button>
    </header>

    <ActivityForm
      v-if="editing === 'new'"
      :activity="null"
      :today="today"
      :busy="busy"
      @save="$emit('save', $event, null)"
      @cancel="editing = null"
    />

    <p v-if="items.length === 0 && editing !== 'new'" class="hint">{{ t('admin.mosques.noActivities') }}</p>
    <ul class="rows">
      <li v-for="item in items" :key="item.activity.id" class="row">
        <ActivityForm
          v-if="editing === item.activity.id"
          :activity="item.activity"
          :today="today"
          :busy="busy"
          @save="$emit('save', $event, item.activity.id)"
          @cancel="editing = null"
        />
        <template v-else>
          <p class="title" dir="auto">{{ item.activity.title }}</p>
          <p class="hint">{{ item.when }}</p>
          <div v-if="item.days.length" class="days">
            <p class="hint">{{ t('admin.mosques.callOff') }}</p>
            <div class="actions">
              <button
                v-for="day in item.days"
                :key="day.date"
                type="button"
                class="button"
                :class="{ off: day.off }"
                :aria-pressed="day.off"
                :disabled="busy"
                @click="$emit('callOff', item.activity.id, day.date, !day.off)"
              >
                {{ day.label }}
              </button>
            </div>
          </div>
          <div class="actions">
            <button type="button" class="button" @click="editing = item.activity.id">
              {{ t('admin.mosques.edit') }}
            </button>
            <button
              type="button"
              class="button danger"
              :disabled="busy"
              @click="$emit('remove', item.activity.id)"
            >
              {{ t('admin.mosques.delete') }}
            </button>
          </div>
        </template>
      </li>
    </ul>
  </section>
</template>

<script setup lang="ts">
// specs/mosques/spec.md — organism: a mosque's activities, to add, change, call
// off for one day, or delete.
import { ref } from 'vue'
import { useI18n } from 'vue-i18n'
import type { MosqueActivity } from '@wsb/core'
import type { ActivityRow } from '@wsb/data/mosques'
import ActivityForm from './ActivityForm.vue'

export interface EditorItem {
  activity: MosqueActivity
  /** "Every week from Friday, 1 January 2027 · 19:30" */
  when: string
  /** The next days of a weekly one. */
  days: { date: string; label: string; off: boolean }[]
}

defineProps<{ items: EditorItem[]; today: string; busy?: boolean }>()
defineEmits<{
  save: [activity: ActivityRow, id: string | null]
  remove: [id: string]
  callOff: [id: string, date: string, off: boolean]
}>()

const { t } = useI18n()
const editing = ref<string | null>(null)

/** The page closes the form once what was in it is saved. */
defineExpose({ close: () => (editing.value = null) })
</script>

<style scoped src="../../assets/css/form.css" />
<style scoped>
.editor,
.days {
  display: flex;
  flex-direction: column;
}
.editor {
  gap: var(--space-5);
}
.days {
  gap: var(--space-2);
}
.head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-4);
}
h2 {
  margin: 0;
  font-size: var(--text-xl);
}
.rows {
  margin: 0;
  padding: 0;
  list-style: none;
}
.row {
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
  padding-block: var(--space-5);
  border-block-start: 1px solid var(--border);
}
.title {
  margin: 0;
  font-weight: 600;
  overflow-wrap: anywhere;
}
.off {
  color: var(--danger);
  text-decoration: line-through;
}
</style>
