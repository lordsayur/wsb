<template>
  <form class="form" @submit.prevent="save">
    <label class="field">
      <span>{{ t('admin.mosques.activityTitle') }}</span>
      <input v-model="form.title" type="text" dir="auto" :maxlength="ACTIVITY_TITLE_MAX" required />
    </label>
    <label class="field">
      <span>{{ t('admin.mosques.details') }}</span>
      <textarea v-model="form.details" rows="3" dir="auto" :maxlength="ACTIVITY_DETAILS_MAX" />
    </label>

    <div>
      <div class="pair">
        <label class="field">
          <span>{{ t(form.weekly ? 'admin.mosques.firstDate' : 'admin.date') }}</span>
          <input v-model="form.activity_date" type="date" required />
        </label>
        <label v-if="form.weekly" class="field">
          <span>{{ t('admin.mosques.until') }}</span>
          <input v-model="form.until" type="date" :min="form.activity_date" />
        </label>
      </div>
      <label class="check">
        <input v-model="form.weekly" type="checkbox" />
        <span>{{ t('mosques.weekly') }}</span>
      </label>
    </div>

    <div class="pair">
      <label class="field">
        <span>{{ t('admin.mosques.starts') }}</span>
        <select v-model="form.after_prayer">
          <option value="">{{ t('admin.mosques.atTime') }}</option>
          <option v-for="prayer in ACTIVITY_PRAYERS" :key="prayer" :value="prayer">
            {{ t('mosques.after', { prayer: t(`prayer.${prayer}`) }) }}
          </option>
        </select>
      </label>
      <label v-if="!form.after_prayer" class="field">
        <span>{{ t('admin.mosques.startTime') }}</span>
        <input v-model="form.start_time" type="time" required />
      </label>
      <label class="field">
        <span>{{ t('admin.mosques.endTime') }}</span>
        <input v-model="form.end_time" type="time" />
      </label>
    </div>

    <p v-if="error" class="error" role="alert">{{ error }}</p>
    <div class="actions">
      <button type="submit" class="button main" :disabled="busy">
        {{ t(activity ? 'admin.save' : 'admin.mosques.addActivity') }}
      </button>
      <button type="button" class="button" @click="$emit('cancel')">
        {{ t('admin.mosques.close') }}
      </button>
    </div>
  </form>
</template>

<script setup lang="ts">
// specs/mosques/spec.md — organism: one activity, new or being changed.
import { reactive, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { ACTIVITY_PRAYERS, type MosqueActivity } from '@wsb/core'
import {
  ACTIVITY_DETAILS_MAX,
  ACTIVITY_TITLE_MAX,
  toTimeField,
  validateActivity,
  type ActivityRow,
} from '@wsb/data/mosques'

const props = defineProps<{
  /** Null for a new one. */
  activity: MosqueActivity | null
  today: string
  busy?: boolean
}>()
const emit = defineEmits<{ save: [activity: ActivityRow]; cancel: [] }>()

const { t } = useI18n()
const { activity } = props
const form = reactive({
  title: activity?.title ?? '',
  details: activity?.details ?? '',
  activity_date: activity?.date ?? props.today,
  weekly: activity?.weekly ?? false,
  until: activity?.until ?? '',
  after_prayer: activity?.afterPrayer ?? '',
  start_time: toTimeField(activity?.start ?? null),
  end_time: toTimeField(activity?.end ?? null),
})
const error = ref('')

function save() {
  const checked = validateActivity({
    ...form,
    // A field out of sight says nothing.
    until: form.weekly ? form.until : '',
    start_time: form.after_prayer ? '' : form.start_time,
  })
  error.value = checked.ok ? '' : t(`admin.mosques.invalid.${checked.error.replace('Invalid ', '')}`)
  if (checked.ok) emit('save', checked.value)
}
</script>

<style scoped src="../../assets/css/form.css" />
