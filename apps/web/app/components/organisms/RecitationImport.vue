<template>
  <form class="form" @submit.prevent="open(text)">
    <label class="field">
      <span>{{ t('recitations.importLabel') }}</span>
      <textarea ref="box" v-model="text" dir="auto" rows="4" spellcheck="false" autocomplete="off" :aria-describedby="hint" @input="failed = false" />
    </label>
    <p :id="hint" class="hint">{{ t('recitations.importHint') }}</p>
    <p v-if="failed" class="error" role="alert">{{ t('recitations.wrongText') }}</p>
    <div class="actions">
      <button type="submit" class="button main" :disabled="!text.trim()">{{ t('recitations.add') }}</button>
      <label class="button pick">
        <input type="file" class="visually-hidden" accept=".txt,text/plain" @change="openFile" />
        {{ t('recitations.openFile') }}
      </label>
    </div>
  </form>
</template>

<script setup lang="ts">
// specs/recitations/spec.md (Sharing) — organism: take in what someone sent, pasted or as a
// file. It only finds the code; the page that shows it checks the rest.
import { onMounted, ref, useId } from 'vue'
import { useI18n } from 'vue-i18n'
import { codeIn } from '~/utils/recitationShare'

const emit = defineEmits<{ open: [code: string] }>()
const { t } = useI18n()
const hint = useId()
const box = ref<HTMLTextAreaElement | null>(null)
const text = ref('')
const failed = ref(false)
onMounted(() => box.value?.focus())

function open(value: string) {
  const code = codeIn(value)
  failed.value = !code
  if (code) emit('open', code)
}
async function openFile(event: Event) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  if (file) open(file.size < 2_000_000 ? await file.text() : '')
}
</script>

<style scoped src="../../assets/css/form.css" />
<style scoped>
.form {
  gap: var(--space-3);
}
.field textarea {
  resize: vertical;
  overflow-wrap: anywhere;
}
.pick:focus-within {
  outline: 2px solid var(--accent-text);
  outline-offset: 2px;
}
</style>
