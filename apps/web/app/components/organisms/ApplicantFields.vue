<template>
  <label class="field">
    <span>{{ t('mosques.editor.name') }}</span>
    <input v-model="form.name" type="text" dir="auto" autocomplete="name" :maxlength="PERSON_MAX" required />
  </label>
  <div class="field">
    <label for="applicant-email">{{ t('admin.mosques.editorEmail') }}</label>
    <input
      id="applicant-email"
      v-model="form.email"
      type="email"
      dir="ltr"
      autocomplete="email"
      aria-describedby="applicant-email-hint"
      required
    />
    <p id="applicant-email-hint" class="hint">{{ t('mosques.editor.emailHint') }}</p>
  </div>
  <slot />
  <fieldset class="proof">
    <legend>{{ t('mosques.editor.proof') }}</legend>
    <p v-for="key in WHICH[owner ?? 'unknown']" :key="key" class="hint">{{ t(`mosques.editor.${key}`) }}</p>
    <p class="hint">{{ t('mosques.editor.proofHint') }}</p>
    <ul v-if="proofs.length">
      <li v-for="(proof, index) in proofs" :key="proof.key">
        <span class="file"><bdi>{{ proof.name }}</bdi> <span class="hint">{{ kb(proof.blob.size) }}</span></span>
        <button
          type="button"
          class="button danger"
          :aria-label="`${t('mosques.editor.removeProof')}: ${proof.name}`"
          :disabled="busy"
          @click="proofs.splice(index, 1)"
        >
          {{ t('mosques.editor.removeProof') }}
        </button>
      </li>
    </ul>
    <label v-if="proofs.length < PROOF_FILES_MAX" class="button" :class="{ busy: busy || reading }">
      {{ t('mosques.editor.addProof') }}
      <input
        class="visually-hidden"
        type="file"
        multiple
        :accept="Object.keys(PROOF_TYPES).join()"
        :disabled="busy || reading"
        @change="pick"
      />
    </label>
    <p v-if="proofError" class="error" role="alert">{{ proofError }}</p>
  </fieldset>
</template>

<script setup lang="ts">
// specs/mosques/spec.md — organism: who asks to manage a mosque, with proof. The form around
// it checks and sends them, and says what is wrong.
import { reactive, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { formatNumber } from '@wsb/core'
import {
  PERSON_MAX,
  PROOF_FILES_MAX,
  PROOF_TYPES,
  proofType,
  validateApplicant,
  validateProofs,
  type Applicant,
} from '@wsb/data/mosques'
import { shrinkImage } from '~/utils/imageResize'

/** The small print of a letter must stay readable. */
const PAGE = { maxEdge: 2000, target: 900 * 1024 }

defineProps<{
  busy: boolean
  /** Whose the mosque is; not known of one that is not listed yet. */
  owner?: 'government' | 'private'
}>()
/** A document was picked, so what was said of a missing one no longer holds. */
const emit = defineEmits<{ picked: [] }>()

/** The proof to send. One that counts as the government's may still be private. */
const WHICH = {
  government: ['proofImam', 'proofIfPrivate'],
  private: ['proofOwner'],
  unknown: ['proofGovernment', 'proofPrivate'],
}

const { t, locale } = useI18n()
const form = reactive({ name: '', email: '' })
const proofs = ref<{ key: number; name: string; blob: Blob }[]>([])
const proofError = ref('')
const reading = ref(false)
let count = 0
const kb = (size: number) => `${formatNumber(Math.ceil(size / 1024), locale.value)} KB`

/** A photo made smaller, a PDF as it is; null for anything else, whatever its name. */
async function read(file: File): Promise<Blob | null> {
  try {
    const blob = file.type.startsWith('image/') ? await shrinkImage(file, PAGE) : file
    return proofType(new Uint8Array(await blob.slice(0, 16).arrayBuffer())) ? blob : null
  } catch {
    return null
  }
}
async function pick(event: Event) {
  const input = event.target as HTMLInputElement
  const files = [...(input.files ?? [])]
  // The same file can then be picked again.
  input.value = ''
  proofError.value = ''
  emit('picked')
  reading.value = true
  for (const file of files) {
    const blob = await read(file)
    const checked = validateProofs([...proofs.value.map((proof) => proof.blob.size), blob?.size ?? 0])
    if (blob && checked.ok) proofs.value.push({ key: count++, name: file.name, blob })
    else proofError.value = t(MESSAGES[!blob || checked.ok ? 'Invalid proof' : checked.error]!, { name: file.name })
  }
  reading.value = false
}
const MESSAGES: Record<string, string> = {
  'Missing proof': 'mosques.editor.noProof',
  'Invalid proof': 'mosques.editor.badProof',
  'Too many proofs': 'mosques.editor.manyProofs',
  'Proof too large': 'mosques.editor.bigProof',
  'Invalid name': 'mosques.editor.noName',
  'Invalid email': 'mosques.editor.noEmail',
}

/** What to send, or what is wrong, in the reader's language. */
function check(): { applicant: Applicant; proofs: Blob[] } | { error: string } {
  const checked = validateApplicant(form)
  if (!checked.ok) return { error: t(MESSAGES[checked.error]!) }
  const blobs = proofs.value.map(({ blob }) => blob)
  const proven = validateProofs(blobs.map(({ size }) => size))
  if (!proven.ok) return { error: t(MESSAGES[proven.error]!) }
  proofError.value = ''
  return { applicant: checked.value, proofs: blobs }
}
defineExpose({ check, reading })
</script>

<style scoped src="../../assets/css/form.css" />
<style scoped>
.proof {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: var(--space-3);
  min-inline-size: 0;
  margin: 0;
  padding: 0;
  border: 0;
}
legend {
  padding: 0;
  margin-block-end: var(--space-1);
  font-size: var(--text-sm);
}
ul {
  inline-size: 100%;
  margin: 0;
  padding: 0;
  list-style: none;
}
li {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-3);
  padding-block: var(--space-1);
}
.file {
  min-inline-size: 0;
  overflow-wrap: anywhere;
}
label.button {
  position: relative;
}
label.button:focus-within {
  outline: 2px solid var(--primary);
  outline-offset: 2px;
}
.busy {
  opacity: 0.5;
  cursor: not-allowed;
}
</style>
