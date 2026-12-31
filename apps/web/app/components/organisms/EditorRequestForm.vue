<template>
  <div v-if="state === 'sent'" class="form">
    <p ref="thanks" class="thanks" role="status" tabindex="-1">{{ t('mosques.editor.sent') }}</p>
    <div class="actions">
      <NuxtLink v-if="mosque" :to="mosque.to" class="button main">{{ mosque.name }}</NuxtLink>
    </div>
  </div>
  <form v-else class="form" novalidate @submit.prevent="send">
    <label class="field">
      <span>{{ t('mosques.editor.mosque') }}</span>
      <select v-model="mosqueId" required>
        <option value="" disabled>{{ t('mosques.editor.choose') }}</option>
        <option v-for="item in mosques" :key="item.id" :value="item.id">{{ item.name }}</option>
      </select>
    </label>
    <ApplicantFields ref="fields" :owner="mosque?.owner" :busy="state === 'busy'" @picked="error = ''">
      <label class="field">
        <span>{{ t('mosques.editor.note') }}</span>
        <textarea v-model="note" rows="3" dir="auto" :maxlength="NOTE_MAX" />
      </label>
    </ApplicantFields>
    <!-- Hidden from people and from assistive tech; only a bot fills it. -->
    <div class="trap" aria-hidden="true">
      <input v-model="trap" type="text" name="website" tabindex="-1" autocomplete="off" />
    </div>

    <p class="hint">{{ t('mosques.editor.kept') }}</p>
    <p v-if="problem" class="error" role="alert">{{ problem }}</p>
    <div class="actions">
      <button type="submit" class="button main" :disabled="state === 'busy' || fields?.reading">
        {{ t(state === 'busy' ? 'mosques.editor.sending' : 'mosques.add.send') }}
      </button>
    </div>
  </form>
</template>

<script setup lang="ts">
// specs/mosques/spec.md — organism: what someone sends to manage a listed mosque.
import { computed, nextTick, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { NOTE_MAX, type EditorRequest } from '@wsb/data/mosques'
import ApplicantFields from './ApplicantFields.vue'

const props = defineProps<{
  state: 'idle' | 'busy' | 'sent' | 'failed' | 'full'
  mosques: { id: string; name: string; to: string; owner: 'government' | 'private' }[]
  /** The mosque they came from. */
  chosen: string
}>()
const emit = defineEmits<{ send: [request: EditorRequest, trap: string, proofs: Blob[]] }>()

const { t } = useI18n()
const fields = ref<InstanceType<typeof ApplicantFields> | null>(null)
const note = ref('')
const picked = ref('')
const mosqueId = computed({
  get: () => picked.value || props.chosen,
  set: (id) => (picked.value = id),
})
const mosque = computed(() => props.mosques.find(({ id }) => id === mosqueId.value))
const trap = ref('')
const error = ref('')
const thanks = ref<HTMLElement | null>(null)

const problem = computed(() => {
  if (error.value) return error.value
  if (props.state === 'failed') return t('mosques.add.failed')
  return props.state === 'full' ? t('mosques.add.full') : ''
})

function send() {
  const checked = mosque.value ? fields.value!.check() : { error: t('mosques.editor.noMosque') }
  error.value = 'error' in checked ? checked.error : ''
  if ('error' in checked) return
  const { applicant, proofs } = checked
  emit('send', { ...applicant, mosque_id: mosqueId.value, note: note.value.trim() }, trap.value, proofs)
}
watch(
  () => props.state,
  async (state) => {
    if (state !== 'sent') return
    await nextTick()
    thanks.value?.focus()
  },
)
</script>

<style scoped src="../../assets/css/form.css" />
<style scoped>
.thanks {
  margin: 0;
  font-size: var(--text-lg);
}
.thanks:focus {
  outline: none;
}
a.button {
  text-decoration: none;
}
.trap {
  position: absolute;
  inset-inline-start: -9999px;
  inline-size: 1px;
  block-size: 1px;
  overflow: hidden;
}
</style>
