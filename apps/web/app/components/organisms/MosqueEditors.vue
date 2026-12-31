<template>
  <section class="editors">
    <h2>{{ t('admin.mosques.editors') }}</h2>
    <p class="hint">{{ t('admin.mosques.editorsHint') }}</p>
    <p class="hint">{{ t('admin.mosques.imamHint') }}</p>
    <ul v-if="editors.length" class="rows">
      <li v-for="{ email, imam } in editors" :key="email" class="row">
        <span class="email">
          <bdi>{{ email }}</bdi>
          <strong v-if="imam">{{ t('admin.mosques.imam') }}</strong>
        </span>
        <div class="actions">
          <a
            class="button"
            :href="mailto(email, t('admin.mosques.mailSubject', { mosque: name }), t('admin.mosques.mailBody', { mosque: name, link }))"
            :aria-label="`${t('admin.mosques.emailLink')}: ${email}`"
          >
            {{ t('admin.mosques.emailLink') }}
          </a>
          <button
            v-if="admin"
            type="button"
            class="button"
            :aria-label="`${t(imam ? 'admin.mosques.makeEditor' : 'admin.mosques.makeImam')}: ${email}`"
            :disabled="busy"
            @click="$emit('imam', email, !imam)"
          >
            {{ t(imam ? 'admin.mosques.makeEditor' : 'admin.mosques.makeImam') }}
          </button>
          <button
            v-if="admin || !imam"
            type="button"
            class="button danger"
            :aria-label="t('admin.mosques.removeEditor', { email })"
            :disabled="busy"
            @click="$emit('remove', email)"
          >
            {{ t('admin.mosques.delete') }}
          </button>
        </div>
      </li>
    </ul>
    <p v-if="full" class="hint">{{ t('admin.mosques.editorsFull', { count: formatNumber(IMAM_EDITORS_MAX, locale) }) }}</p>
    <form v-else class="add" @submit.prevent="add">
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
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { formatNumber } from '@wsb/core'
import { IMAM_EDITORS_MAX } from '@wsb/data/mosques'
import { mailto } from '~/utils/mosques'

const props = defineProps<{
  /** The main editors, `imam`, first. */
  editors: { email: string; imam: boolean }[]
  /** An admin also chooses the main editors; those choose the editors only. */
  admin?: boolean
  /** The mosque's name, and the address where its editors look after it. */
  name: string
  link: string
  busy?: boolean
}>()
const emit = defineEmits<{ add: [email: string]; remove: [email: string]; imam: [email: string, imam: boolean] }>()

const { t, locale } = useI18n()
const draft = ref('')
const full = computed(
  () => !props.admin && props.editors.filter(({ imam }) => !imam).length >= IMAM_EDITORS_MAX,
)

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
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-3);
  padding-block: var(--space-2);
}
.email {
  /* A long one has a row of its own. */
  flex: 1 1 14rem;
  min-inline-size: 0;
  overflow-wrap: anywhere;
}
.email strong {
  margin-inline-start: var(--space-2);
  color: var(--accent-text);
  font-size: var(--text-sm);
  white-space: nowrap;
}
a.button {
  text-decoration: none;
}
.add {
  align-items: flex-end;
}
.add .field {
  flex: 1;
}
</style>
