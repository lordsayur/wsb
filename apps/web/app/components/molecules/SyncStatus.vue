<template>
  <!-- A new element for each status, so that a problem is read out when it appears. -->
  <span :key="status" class="sync" :class="status" :role="status === 'problem' ? 'alert' : undefined">
    <Icon :name="ICON[status]" aria-hidden="true" />
    {{ status === 'syncing' ? t('cloud.syncing') : t(`cloud.status.${status}`) }}
  </span>
</template>

<script setup lang="ts">
// specs/personal-data/spec.md — molecule: whether this device is in step.
import { useI18n } from 'vue-i18n'
import type { SyncStatus } from '~/utils/cloudState'

defineProps<{ status: SyncStatus }>()
const { t } = useI18n()

const ICON: Record<SyncStatus, string> = {
  syncing: 'lucide:refresh-cw',
  synced: 'lucide:cloud-check',
  offline: 'lucide:cloud-off',
  problem: 'lucide:cloud-alert',
}
</script>

<style scoped>
.sync {
  display: inline-flex;
  align-items: center;
  gap: var(--space-2);
  color: var(--muted);
  font-size: var(--text-sm);
  white-space: nowrap;
}
.sync :deep(.iconify) {
  font-size: 1.25em;
}
.synced :deep(.iconify) {
  color: var(--success);
}
.problem {
  color: var(--danger);
  font-weight: 600;
}
.syncing :deep(.iconify) {
  animation: sync-turn 1.2s linear infinite;
}
@keyframes sync-turn {
  to {
    transform: rotate(1turn);
  }
}
</style>
