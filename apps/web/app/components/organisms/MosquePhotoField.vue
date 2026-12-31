<template>
  <section class="photo-field">
    <h2>{{ t('admin.mosques.photo') }}</h2>
    <img v-if="photo" class="photo" :src="photo" :alt="t('mosques.photoOf', { name })" />
    <p class="hint">{{ t('admin.mosques.photoHint') }}</p>
    <div class="actions apart">
      <label class="button" :class="{ busy }">
        {{ t(saving ? 'admin.mosques.saving' : photo ? 'admin.mosques.replacePhoto' : 'admin.mosques.addPhoto') }}
        <input
          class="visually-hidden"
          type="file"
          accept="image/jpeg,image/png,image/webp"
          :disabled="busy"
          @change="pick"
        />
      </label>
      <button v-if="photo" type="button" class="button danger" :disabled="busy" @click="$emit('remove')">
        {{ t('admin.mosques.removePhoto') }}
      </button>
    </div>
  </section>
</template>

<script setup lang="ts">
// specs/mosques/spec.md — organism: the one photo of a mosque.
import { useI18n } from 'vue-i18n'
import { useAdminForm } from '~/composables/useUnsavedGuard'

const props = defineProps<{ photo: string; name: string; busy?: boolean }>()
const emit = defineEmits<{ pick: [file: File]; remove: [] }>()

const { t } = useI18n()
// It is sent as soon as it is picked, so there is never one unsaved.
const { saving } = useAdminForm(
  () => false,
  () => props.busy,
)

function pick(event: Event) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  // So the same file can be picked again after a failure.
  input.value = ''
  if (!file) return
  saving.value = true
  emit('pick', file)
}
</script>

<style scoped src="../../assets/css/form.css" />
<style scoped>
.photo-field {
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
}
h2 {
  margin: 0;
  font-size: var(--text-xl);
}
.photo {
  inline-size: 100%;
  max-inline-size: 26rem;
  aspect-ratio: 16 / 9;
  border-radius: var(--radius-lg);
  object-fit: cover;
}
.button.busy {
  opacity: 0.5;
}
.button:focus-within {
  outline: 2px solid var(--accent-text);
  outline-offset: 2px;
}
</style>
