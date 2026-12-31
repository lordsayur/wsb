<template>
  <fieldset :aria-describedby="`${id}-hint`">
    <legend>{{ t('mosques.add.photo') }}</legend>
    <img v-if="preview" class="photo" :src="preview" :alt="t('admin.mosques.photo')" />
    <p :id="`${id}-hint`" class="hint">{{ t('mosques.add.photoHint') }}</p>
    <div class="actions">
      <label class="button" :class="{ busy: busy || reading }">
        {{ t(photo ? 'admin.mosques.replacePhoto' : 'admin.mosques.addPhoto') }}
        <input
          ref="input"
          class="visually-hidden"
          type="file"
          accept="image/jpeg,image/png,image/webp"
          :disabled="busy || reading"
          @change="pick"
        />
      </label>
      <button v-if="photo" type="button" class="button" :disabled="busy" @click="remove">
        {{ t('admin.mosques.removePhoto') }}
      </button>
    </div>
    <p v-if="failed" class="error" role="alert">{{ t('mosques.add.badPhoto') }}</p>
  </fieldset>
</template>

<script setup lang="ts">
// specs/mosques/spec.md — molecule: one photo of a mosque that is not listed yet. It is drawn
// anew on the device, which leaves out where it was taken.
import { onBeforeUnmount, ref, useId, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { SUGGESTED_PHOTO_BYTES_MAX } from '@wsb/data/mosques'
import type { SuggestedPhoto } from '~/composables/useSuggest'
import { PHOTO, SMALL, shrinkImage } from '~/utils/imageResize'

defineProps<{ busy?: boolean }>()
const photo = defineModel<SuggestedPhoto | null>({ required: true })

const { t } = useI18n()
const id = useId()
const input = ref<HTMLInputElement | null>(null)
const reading = ref(false)
const failed = ref(false)
const preview = ref('')

const release = () => preview.value && URL.revokeObjectURL(preview.value)
watch(photo, (now) => {
  release()
  preview.value = now ? URL.createObjectURL(now.full) : ''
})
onBeforeUnmount(release)

async function pick() {
  const file = input.value?.files?.[0]
  if (!file) return
  // The same file can then be picked again.
  input.value!.value = ''
  failed.value = false
  reading.value = true
  try {
    const [full, small] = await Promise.all([
      shrinkImage(file, { ...PHOTO, always: true }),
      shrinkImage(file, { ...SMALL, always: true }),
    ])
    if (full.size + small.size > SUGGESTED_PHOTO_BYTES_MAX) throw new Error('Too large')
    photo.value = { full, small }
  } catch {
    failed.value = true
  }
  reading.value = false
}
function remove() {
  photo.value = null
  // Its button goes away.
  input.value?.focus()
}
defineExpose({ reading })
</script>

<style scoped src="../../assets/css/form.css" />
<style scoped>
fieldset {
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
  min-inline-size: 0;
  margin: 0;
  padding: 0;
  border: 0;
}
legend {
  margin-block-end: var(--space-2);
  padding: 0;
  font-weight: 600;
}
.photo {
  inline-size: 100%;
  max-inline-size: 26rem;
  aspect-ratio: 16 / 9;
  border-radius: var(--radius-lg);
  object-fit: cover;
}
label.button {
  position: relative;
}
label.button:focus-within {
  outline: 2px solid var(--accent-text);
  outline-offset: 2px;
}
.busy {
  opacity: 0.5;
  cursor: not-allowed;
}
</style>
