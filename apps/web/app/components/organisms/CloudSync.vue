<template>
  <section class="cloud" data-guide="data-sync" aria-labelledby="data-cloud">
    <h2 id="data-cloud" class="title">{{ t('cloud.title') }}</h2>

    <template v-if="provider">
      <div class="state">
        <p class="row">
          <strong>{{ t(`cloud.${provider}`) }}</strong>
          <SyncStatus v-if="status" :status="status" />
        </p>
        <p class="muted">{{ synced || t('cloud.first') }}</p>
      </div>
      <p v-if="problem" :class="problem === 'offline' ? 'muted' : 'failed'">
        {{ t(`cloud.problem.${problem}`) }}
      </p>
      <p v-else class="muted">{{ t('cloud.auto') }}</p>

      <p v-if="note === 'kept'" role="alert" class="failed">{{ t('cloud.note.kept') }}</p>

      <div v-if="confirming" ref="question" class="confirm" tabindex="-1">
        <p>{{ t('cloud.deleteAsk') }}</p>
        <p class="actions">
          <button type="button" class="danger" :disabled="deleting" @click="emit('delete')">
            {{ t('cloud.delete') }}
          </button>
          <button type="button" @click="confirming = false">{{ t('data.cancel') }}</button>
        </p>
      </div>
      <template v-else>
        <p class="actions">
          <button v-if="again" type="button" class="primary" @click="emit('connect', provider)">
            {{ t('cloud.again') }}
          </button>
          <button v-else type="button" :disabled="status === 'syncing'" @click="emit('sync')">
            <Icon name="lucide:refresh-cw" aria-hidden="true" />
            {{ t('cloud.now') }}
          </button>
        </p>
        <p class="quiet">
          <button type="button" @click="emit('disconnect')">{{ t('cloud.disconnect') }}</button>
          <button v-if="!again" type="button" @click="ask">{{ t('cloud.delete') }}</button>
        </p>
      </template>
    </template>

    <template v-else>
      <p class="muted">{{ t('cloud.about') }}</p>
      <p class="actions">
        <button v-for="id in providers" :key="id" type="button" @click="emit('connect', id)">
          {{ t('cloud.connect', { cloud: t(`cloud.${id}`) }) }}
        </button>
      </p>
      <p v-if="note && note !== 'kept'" :role="note === 'deleted' ? 'status' : 'alert'" :class="{ failed: note !== 'deleted' }">
        {{ t(`cloud.note.${note}`) }}
      </p>
    </template>
  </section>
</template>

<script setup lang="ts">
// specs/personal-data/spec.md — organism: sync through the reader's own cloud.
import { computed, nextTick, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import SyncStatus from '~/components/molecules/SyncStatus.vue'
import type { SyncStatus as SyncStatusName } from '~/utils/cloudState'
import type { CloudProblem, CloudProvider } from '@wsb/data/cloud'

const props = defineProps<{
  /** The clouds on offer. */
  providers: CloudProvider[]
  /** The one connected. */
  provider: CloudProvider | null
  status: SyncStatusName | null
  deleting: boolean
  /** When it last synced, written out; empty before the first time. */
  synced: string
  problem: CloudProblem | null
  /** How the last sign-in or deletion went. */
  note: 'cancelled' | 'failed' | 'deleted' | 'kept' | null
}>()
const emit = defineEmits<{
  connect: [provider: CloudProvider]
  sync: []
  disconnect: []
  delete: []
}>()

const { t } = useI18n()
/** Only signing in again helps. */
const again = computed(() => props.problem === 'reconnect' || props.problem === 'deleted')

const confirming = ref(false)
const question = ref<HTMLElement | null>(null)
function ask() {
  confirming.value = true
  void nextTick(() => question.value?.focus())
}
</script>

<style scoped>
.cloud,
.confirm {
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
}
.confirm:focus {
  outline: none;
}
.title,
p {
  margin: 0;
}
.title {
  font-size: var(--text-lg);
}
.state {
  display: flex;
  flex-direction: column;
  gap: var(--space-1);
}
.row {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  justify-content: space-between;
  gap: var(--space-2) var(--space-4);
}
.quiet {
  display: flex;
  flex-wrap: wrap;
  gap: 0 var(--space-5);
}
.quiet button {
  min-block-size: 2.75rem;
  padding: 0;
  border: 0;
  background: none;
  color: var(--muted);
  font: inherit;
  font-size: var(--text-sm);
  text-decoration: underline;
  text-underline-offset: 0.2em;
  cursor: pointer;
}
.muted {
  font-size: var(--text-sm);
  color: var(--muted);
}
.failed {
  color: var(--danger);
}
.actions {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-3);
}
.actions button {
  display: inline-flex;
  align-items: center;
  gap: var(--space-2);
  min-block-size: 2.75rem;
  padding-inline: var(--space-5);
  border: 1px solid var(--border);
  border-radius: var(--radius-md);
  background: var(--surface);
  color: var(--fg);
  font: inherit;
  font-weight: 600;
  cursor: pointer;
}
.actions .primary {
  border-color: var(--primary);
  background: var(--primary);
  color: var(--primary-fg);
}
.actions .danger {
  border-color: var(--danger);
  color: var(--danger);
}
.actions button:disabled {
  opacity: 0.5;
  cursor: default;
}
</style>
