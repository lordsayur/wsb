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

    <fieldset class="image">
      <legend>{{ t('admin.mosques.image') }}</legend>
      <img v-if="preview" class="preview" :src="preview" alt="" />
      <p class="hint">{{ t('admin.mosques.imageHint') }}</p>
      <div class="actions apart">
        <label class="button" :class="{ busy }">
          {{ t(preview ? 'admin.mosques.replaceImage' : 'admin.mosques.addImage') }}
          <input
            class="visually-hidden"
            type="file"
            accept="image/jpeg,image/png,image/webp"
            :disabled="busy"
            @change="pick"
          />
        </label>
        <button v-if="preview" type="button" class="button danger" :disabled="busy" @click="image = activity?.photo ? '' : undefined">
          {{ t('admin.mosques.removeImage') }}
        </button>
      </div>
    </fieldset>

    <p v-if="error" class="error" role="alert">{{ error }}</p>
    <div class="actions stay">
      <button type="submit" class="button main" :disabled="busy">
        {{ t(saving ? 'admin.mosques.saving' : activity ? 'admin.save' : 'admin.mosques.addActivity') }}
      </button>
      <button type="button" class="button" @click="cancel">
        {{ t('admin.mosques.close') }}
      </button>
    </div>
  </form>
</template>

<script lang="ts">
/** A new image, '' to take it away, or undefined to leave it as it is. */
export type ImageChange = File | '' | undefined
</script>

<script setup lang="ts">
// specs/mosques/spec.md — organism: one activity, new or being changed.
import { computed, onBeforeUnmount, reactive, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { ACTIVITY_PRAYERS, type MosqueActivity } from '@wsb/core'
import {
  ACTIVITY_DETAILS_MAX,
  ACTIVITY_TITLE_MAX,
  toTimeField,
  validateActivity,
  type ActivityRow,
} from '@wsb/data/mosques'
import { useAdminForm } from '~/composables/useUnsavedGuard'

const props = defineProps<{
  /** Null for a new one. */
  activity: MosqueActivity | null
  today: string
  busy?: boolean
}>()
const emit = defineEmits<{ save: [activity: ActivityRow, image: ImageChange]; cancel: [] }>()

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
const stored = JSON.stringify(form)

// --- Its image, sent with the rest ---
const image = ref<ImageChange>()
const local = computed(() => (image.value instanceof File ? URL.createObjectURL(image.value) : ''))
watch(local, (_, old) => old && URL.revokeObjectURL(old))
onBeforeUnmount(() => local.value && URL.revokeObjectURL(local.value))
const preview = computed(() => local.value || (image.value === undefined ? (activity?.photo ?? '') : ''))

function pick(event: Event) {
  const input = event.target as HTMLInputElement
  image.value = input.files?.[0] ?? image.value
  // So the same file can be picked again after it was removed.
  input.value = ''
}

const dirty = () => JSON.stringify(form) !== stored || image.value !== undefined
const { saving } = useAdminForm(dirty, () => props.busy)

function cancel() {
  if (!dirty() || window.confirm(t('admin.mosques.leave'))) emit('cancel')
}

function save() {
  const checked = validateActivity({
    ...form,
    // A field out of sight says nothing.
    until: form.weekly ? form.until : '',
    start_time: form.after_prayer ? '' : form.start_time,
  })
  error.value = checked.ok ? '' : t(`admin.mosques.invalid.${checked.error.replace('Invalid ', '')}`)
  if (!checked.ok) return
  saving.value = true
  emit('save', checked.value, image.value)
}
</script>

<style scoped src="../../assets/css/form.css" />
<style scoped>
.image {
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
  min-inline-size: 0;
  margin: 0;
  padding: 0;
  border: 0;
}
legend {
  padding: 0 0 var(--space-1);
  font-size: var(--text-sm);
}
.preview {
  align-self: flex-start;
  max-inline-size: 100%;
  max-block-size: 16rem;
  border-radius: var(--radius-md);
}
.button.busy {
  opacity: 0.5;
}
.button:focus-within {
  outline: 2px solid var(--accent-text);
  outline-offset: 2px;
}
</style>
