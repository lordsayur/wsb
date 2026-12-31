<template>
  <section class="editor">
    <header class="head">
      <h2 ref="heading" tabindex="-1">{{ t(title) }}</h2>
      <button v-if="!editing" type="button" class="button main" @click="editing = 'new'">
        {{ t('admin.mosques.addActivity') }}
      </button>
    </header>

    <ActivityForm
      v-if="editing"
      :key="editing"
      :activity="edited"
      :today="today"
      :busy="busy"
      @save="(activity, image) => $emit('save', activity, edited?.id ?? null, image)"
      @cancel="editing = null"
    />
    <template v-else>
      <p v-if="items.length === 0" class="hint">{{ t('admin.mosques.noActivities') }}</p>
      <ul class="rows">
        <li v-for="item in items" :key="item.activity.id" class="row">
          <div class="about">
            <div class="what">
              <p class="title" dir="auto">{{ item.activity.title }}</p>
              <p class="hint">{{ item.when }}</p>
            </div>
            <img v-if="item.activity.avatar" class="image" :src="item.activity.avatar" alt="" loading="lazy" />
          </div>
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
          <div class="actions apart">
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
        </li>
      </ul>
    </template>
  </section>
</template>

<script setup lang="ts">
// specs/mosques/spec.md — organism: a mosque's activities, to add, change, call
// off for one day, or delete.
import { computed, nextTick, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import type { MosqueActivity } from '@wsb/core'
import type { ActivityRow } from '@wsb/data/mosques'
import ActivityForm, { type ImageChange } from './ActivityForm.vue'

export interface EditorItem {
  activity: MosqueActivity
  /** "Every week from Friday, 1 January 2027 · 19:30" */
  when: string
  /** The next days of a weekly one. */
  days: { date: string; label: string; off: boolean }[]
}

const props = defineProps<{ items: EditorItem[]; today: string; busy?: boolean }>()
defineEmits<{
  save: [activity: ActivityRow, id: string | null, image: ImageChange]
  remove: [id: string]
  callOff: [id: string, date: string, off: boolean]
}>()

const { t } = useI18n()
/** An activity's id, or 'new'; its form is then shown alone. */
const editing = ref<string | null>(null)
const edited = computed(
  () => props.items.find(({ activity }) => activity.id === editing.value)?.activity ?? null,
)
const title = computed(() =>
  !editing.value ? 'mosques.activities' : edited.value ? 'admin.mosques.editActivity' : 'admin.mosques.addActivity',
)

/** What was tapped is gone: go on from the top of what took its place. */
const heading = ref<HTMLElement | null>(null)
watch(editing, async () => {
  await nextTick()
  heading.value?.focus()
})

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
  outline: none;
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
.about {
  display: flex;
  gap: var(--space-4);
}
.what {
  flex: 1;
  min-inline-size: 0;
}
.image {
  flex: none;
  inline-size: 3.5rem;
  block-size: 3.5rem;
  border-radius: var(--radius-md);
  object-fit: cover;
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
