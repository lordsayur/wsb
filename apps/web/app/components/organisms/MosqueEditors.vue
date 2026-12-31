<template>
  <section class="editors">
    <h2>{{ t('admin.mosques.editors') }}</h2>
    <p class="hint">{{ t('admin.mosques.editorsHint') }}</p>
    <ul v-if="emails.length" class="rows">
      <li v-for="email in emails" :key="email" class="row">
        <span class="email" dir="ltr">{{ email }}</span>
        <button
          type="button"
          class="button danger"
          :aria-label="t('admin.mosques.removeEditor', { email })"
          :disabled="busy"
          @click="$emit('remove', email)"
        >
          {{ t('admin.mosques.delete') }}
        </button>
      </li>
    </ul>
    <form class="add" @submit.prevent="add">
      <label class="field">
        <span>{{ t('admin.mosques.editorEmail') }}</span>
        <input v-model="draft" type="email" dir="ltr" autocomplete="off" required />
      </label>
      <button type="submit" class="button" :disabled="busy">{{ t('admin.mosques.addEditor') }}</button>
    </form>
  </section>
</template>

<script setup lang="ts">
// specs/mosques/spec.md — organism: the Google accounts that look after a mosque.
import { ref } from 'vue'
import { useI18n } from 'vue-i18n'

defineProps<{ emails: string[]; busy?: boolean }>()
const emit = defineEmits<{ add: [email: string]; remove: [email: string] }>()

const { t } = useI18n()
const draft = ref('')

function add() {
  emit('add', draft.value.trim())
  draft.value = ''
}
</script>

<style scoped src="../../assets/css/form.css" />
<style scoped>
.editors {
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
}
h2 {
  margin: 0;
  font-size: var(--text-xl);
}
.rows {
  margin: 0;
  padding: 0;
  list-style: none;
}
.row,
.add {
  display: flex;
  gap: var(--space-4);
}
.row {
  align-items: center;
  justify-content: space-between;
  padding-block: var(--space-2);
}
.email {
  min-inline-size: 0;
  overflow-wrap: anywhere;
}
.add {
  align-items: flex-end;
}
.add .field {
  flex: 1;
}
</style>
