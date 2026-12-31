<template>
  <div v-if="state === 'sent'" class="form">
    <p ref="thanks" class="thanks" role="status" tabindex="-1">{{ t(manage ? 'mosques.add.sentAsk' : 'mosques.add.sent') }}</p>
    <div class="actions">
      <NuxtLink to="/mosques" class="button main">{{ t('mosques.all') }}</NuxtLink>
      <button type="button" class="button" @click="again">{{ t('mosques.add.again') }}</button>
    </div>
  </div>
  <form v-else class="form" novalidate @submit.prevent="send">
    <label class="field">
      <span>{{ t('admin.mosques.name') }}</span>
      <input
        v-model="form.name"
        type="text"
        autocomplete="off"
        :maxlength="NAME_MAX"
        required
        @input="$emit('name', form.name)"
      />
    </label>
    <div v-if="similar.length" class="similar" role="status">
      <p class="hint">{{ t('mosques.add.similar') }}</p>
      <ul>
        <li v-for="item in similar" :key="item.id">
          <NuxtLink :to="item.to">{{ item.name }}</NuxtLink>
          <span class="hint">{{ item.place }}</span>
        </li>
      </ul>
    </div>
    <div class="pair">
      <label class="field">
        <span>{{ t('mosques.type') }}</span>
        <select v-model="form.kind">
          <option v-for="kind in MOSQUE_KINDS" :key="kind" :value="kind">
            {{ t(`mosques.kind.${kind}`) }}
          </option>
        </select>
      </label>
      <label class="field">
        <span>{{ t('district.label') }}</span>
        <select v-model="form.district">
          <option v-for="district in MOSQUE_DISTRICTS" :key="district" :value="district">
            {{ t(`mosques.district.${district}`) }}
          </option>
        </select>
      </label>
    </div>
    <label class="field">
      <span>{{ t('mosques.add.place') }}</span>
      <input v-model="form.address" type="text" autocomplete="off" :maxlength="ADDRESS_MAX" />
    </label>
    <label class="field">
      <span>{{ t('mosques.add.note') }}</span>
      <textarea v-model="form.note" rows="3" :maxlength="NOTE_MAX" />
    </label>
    <label class="check">
      <input v-model="manage" type="checkbox" :disabled="state === 'busy'" />
      <span>{{ t('mosques.add.manage') }}</span>
    </label>
    <template v-if="manage">
      <ApplicantFields ref="fields" :busy="state === 'busy'" @picked="error = ''" />
      <p class="hint">{{ t('mosques.editor.kept') }}</p>
    </template>
    <!-- Hidden from people and from assistive tech; only a bot fills it. -->
    <div class="trap" aria-hidden="true">
      <input v-model="trap" type="text" name="website" tabindex="-1" autocomplete="off" />
    </div>

    <p v-if="problem" class="error" role="alert">{{ problem }}</p>
    <div class="actions">
      <button type="submit" class="button main" :disabled="state === 'busy' || fields?.reading">
        {{ t(state === 'busy' && manage ? 'mosques.editor.sending' : 'mosques.add.send') }}
      </button>
    </div>
  </form>
</template>

<script setup lang="ts">
// specs/mosques/spec.md — organism: what a reader sends of a mosque that is missing.
import { computed, nextTick, reactive, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { MOSQUE_DISTRICTS, MOSQUE_KINDS } from '@wsb/core'
import {
  ADDRESS_MAX,
  NAME_MAX,
  NOTE_MAX,
  validateSuggestion,
  type Applicant,
  type Suggestion,
} from '@wsb/data/mosques'
import type { MosqueItem } from '~/utils/mosques'
import ApplicantFields from './ApplicantFields.vue'

const props = defineProps<{
  state: 'idle' | 'busy' | 'sent' | 'failed' | 'full'
  /** Listed mosques the typed name may mean. */
  similar: MosqueItem[]
}>()
const emit = defineEmits<{
  name: [name: string]
  /** With `editor` and the documents when they ask to manage it too. */
  send: [suggestion: Suggestion & { editor?: Applicant }, trap: string, proofs?: Blob[]]
  again: []
}>()

const { t } = useI18n()
const empty = (): Suggestion => ({ name: '', kind: 'mosque', district: 'bruneiMuara', address: '', note: '' })
const form = reactive(empty())
const manage = ref(false)
const fields = ref<InstanceType<typeof ApplicantFields> | null>(null)
const trap = ref('')
const error = ref('')
const thanks = ref<HTMLElement | null>(null)

const problem = computed(() => {
  if (error.value) return error.value
  if (props.state === 'failed') return t('mosques.add.failed')
  return props.state === 'full' ? t('mosques.add.full') : ''
})

function send() {
  const checked = validateSuggestion(form)
  // The fields stop at their limits, so only a missing name gets here.
  error.value = checked.ok ? '' : t('admin.mosques.invalid.name')
  if (!checked.ok) return
  if (!manage.value) return emit('send', checked.value, trap.value)
  const asked = fields.value!.check()
  if ('error' in asked) error.value = asked.error
  else emit('send', { ...checked.value, editor: asked.applicant }, trap.value, asked.proofs)
}
function again() {
  Object.assign(form, empty())
  manage.value = false
  emit('name', '')
  emit('again')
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
.similar ul {
  margin: 0;
  padding: 0;
  list-style: none;
}
.similar li {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  column-gap: var(--space-3);
}
.similar a {
  display: inline-flex;
  align-items: center;
  min-block-size: 2.75rem;
  color: var(--accent-text);
  text-underline-offset: 0.2em;
}
.trap {
  position: absolute;
  inset-inline-start: -9999px;
  inline-size: 1px;
  block-size: 1px;
  overflow: hidden;
}
</style>
