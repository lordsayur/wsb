<template>
  <section class="requests">
    <h2>{{ t('admin.mosques.requests') }}</h2>
    <p class="hint">{{ t('admin.mosques.requestsHint') }}</p>
    <ul>
      <li v-for="item in items" :key="item.id">
        <div class="what">
          <strong>{{ item.name }}</strong>
          <span class="hint"><bdi>{{ item.email }}</bdi></span>
          <span>
            <template v-if="item.mosque">{{ item.mosque }} · </template>{{ t(item.privatelyOwned ? 'admin.mosques.ownerPrivate' : 'admin.mosques.ownerGovernment') }}
          </span>
          <SuggestionNote v-if="item.note" :note="item.note" />
        </div>
        <ProofLinks :proofs="item.proofs" :busy="busy" @open="$emit('open', item.id, $event)" />
        <div class="actions">
          <button type="button" class="button" :disabled="busy" @click="$emit('approve', item.id)">
            {{ t('admin.mosques.approve') }}
          </button>
          <button type="button" class="button danger" :disabled="busy" @click="$emit('decline', item.id)">
            {{ t('admin.mosques.decline') }}
          </button>
        </div>
      </li>
    </ul>
  </section>
</template>

<script setup lang="ts">
// specs/mosques/spec.md — organism: who asks to manage a mosque, for an admin to decide.
import { useI18n } from 'vue-i18n'
import SuggestionNote from '../atoms/SuggestionNote.vue'
import ProofLinks from '../molecules/ProofLinks.vue'

defineProps<{
  /** Without `mosque` where it is plain which one. */
  items: { id: string; name: string; email: string; note: string; mosque?: string; privatelyOwned: boolean; proofs: string[] }[]
  busy?: boolean
}>()
defineEmits<{ approve: [id: string]; decline: [id: string]; open: [id: string, index: number] }>()

const { t } = useI18n()
</script>

<style scoped src="../../assets/css/form.css" />
<style scoped>
h2 {
  margin: 0;
  font-size: var(--text-xl);
}
h2 + .hint {
  margin-block-start: var(--space-2);
}
ul {
  margin: 0;
  padding: 0;
  list-style: none;
}
li {
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
  padding-block: var(--space-4);
}
li + li {
  border-block-start: 1px solid var(--border);
}
.what {
  display: flex;
  flex-direction: column;
  gap: var(--space-1);
  overflow-wrap: anywhere;
}
</style>
