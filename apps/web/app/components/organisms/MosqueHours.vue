<template>
  <section>
    <h2>{{ t('admin.mosques.hours') }}</h2>
    <form class="form" novalidate @submit.prevent="save">
      <div class="pair">
        <label class="field">
          <span>{{ t('admin.mosques.opens') }}</span>
          <input v-model="form.opens" type="time" />
        </label>
        <label class="field">
          <span>{{ t('admin.mosques.closes') }}</span>
          <input v-model="form.closes" type="time" />
        </label>
      </div>
      <p class="hint">{{ t('admin.mosques.hoursHint') }}</p>
      <p v-if="error" class="error" role="alert">{{ error }}</p>
      <div class="actions">
        <button type="submit" class="button" :disabled="busy">{{ t('admin.mosques.saveHours') }}</button>
      </div>
    </form>
  </section>
</template>

<script setup lang="ts">
// specs/mosques/spec.md — organism: when a mosque opens and closes, every day alike.
import { reactive, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { validateHours, type HoursRow } from '@wsb/data/mosques'

const props = defineProps<{ hours: HoursRow; busy?: boolean }>()
const emit = defineEmits<{ save: [hours: HoursRow] }>()

const { t } = useI18n()
/** The table keeps seconds; a time field does not want them. */
const field = (time: string | null) => time?.slice(0, 5) ?? ''
const form = reactive({ opens: field(props.hours.opens), closes: field(props.hours.closes) })
const error = ref('')

function save() {
  const checked = validateHours(form)
  error.value = checked.ok ? '' : t(`admin.mosques.invalid.${checked.error.replace('Invalid ', '')}`)
  if (checked.ok) emit('save', checked.value)
}
</script>

<style scoped src="../../assets/css/form.css" />
<style scoped>
h2 {
  margin: 0 0 var(--space-4);
  font-size: var(--text-xl);
}
</style>
