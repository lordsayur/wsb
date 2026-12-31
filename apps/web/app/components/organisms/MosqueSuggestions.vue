<template>
  <section class="suggestions">
    <h2>{{ t('admin.mosques.suggested') }}</h2>
    <ul>
      <li v-for="item in items" :key="item.id">
        <div class="what">
          <strong>{{ item.name }}</strong>
          <span class="hint">
            {{ t(`mosques.kind.${item.kind}`) }} ·
            {{ [item.address, t(`mosques.district.${item.district}`)].filter(Boolean).join(', ') }}
          </span>
          <span v-if="item.lat !== null" class="hint">{{ t('mosques.pin.pinned') }}</span>
          <span v-if="item.photo_path" class="hint">{{ t('admin.mosques.hasPhoto') }}</span>
          <SuggestionNote v-if="item.note" :note="item.note" />
        </div>
        <div v-if="item.request" class="what asks">
          <strong>{{ t('admin.mosques.wantsToManage') }}</strong>
          <span>{{ item.request.name }}</span>
          <span class="hint"><bdi>{{ item.request.email }}</bdi></span>
          <ProofLinks :proofs="item.request.proofs" :busy="busy" @open="$emit('open', item.request!.id, $event)" />
        </div>
        <div class="actions">
          <button type="button" class="button" :disabled="busy" @click="$emit('review', item.id)">
            {{ t('admin.mosques.review') }}
          </button>
          <button type="button" class="button danger" :disabled="busy" @click="$emit('remove', item.id)">
            {{ t('admin.mosques.delete') }}
          </button>
        </div>
      </li>
    </ul>
  </section>
</template>

<script setup lang="ts">
// specs/mosques/spec.md — organism: the mosques readers miss, for an admin to decide.
import { useI18n } from 'vue-i18n'
import type { SuggestionRecord } from '@wsb/data/mosques'
import SuggestionNote from '../atoms/SuggestionNote.vue'
import ProofLinks from '../molecules/ProofLinks.vue'

/** `request`: whoever sent it asks to manage it, which is decided once it is added. */
type Item = SuggestionRecord & {
  request?: { id: string; name: string; email: string; proofs: string[] } | null
}
defineProps<{ items: Item[]; busy?: boolean }>()
defineEmits<{ review: [id: string]; remove: [id: string]; open: [id: string, index: number] }>()

const { t } = useI18n()
</script>

<style scoped src="../../assets/css/form.css" />
<style scoped>
h2 {
  margin: 0;
  font-size: var(--text-xl);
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
.asks strong {
  font-size: var(--text-sm);
}
</style>
