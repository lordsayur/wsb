<template>
  <Transition name="pop">
    <aside
      v-if="show"
      class="banner"
      :class="{ 'is-raised': raised }"
      role="status"
      data-no-swipe
      aria-live="polite"
    >
      <span class="message">{{ message }}</span>
      <button type="button" class="action" @click="emit('action')">
        {{ actionLabel }}
      </button>
      <button type="button" class="dismiss" @click="emit('dismiss')">
        {{ dismissLabel }}
      </button>
    </aside>
  </Transition>
</template>

<script setup lang="ts">
// specs/web/spec.md — molecule: the fixed bottom banner behind the update and
// install prompts. `raised` lifts it above the deck's floating menu and footer.
defineProps<{
  show?: boolean
  message: string
  actionLabel: string
  dismissLabel: string
  raised?: boolean
}>()

const emit = defineEmits<{ action: []; dismiss: [] }>()
</script>

<style scoped>
.banner {
  position: fixed;
  inset-inline: var(--space-5);
  bottom: var(--space-5);
  z-index: 50;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-4);
  max-inline-size: var(--measure-reading);
  margin-inline: auto;
  padding: var(--space-4) var(--space-5);
  border-radius: var(--radius-lg);
  background: var(--surface-2);
  color: var(--fg);
  border: 1px solid var(--border);
  box-shadow: var(--shadow);
}
.banner.is-raised {
  bottom: 4.6rem;
  z-index: 60;
}
.message {
  flex: 1 1 12rem;
}
.action,
.dismiss {
  font: inherit;
  min-block-size: 2.75rem;
  padding: var(--space-2) 0.8rem;
  border: 0;
  border-radius: var(--radius-md);
  cursor: pointer;
}
.action {
  background: var(--primary);
  color: var(--primary-fg);
  font-weight: 700;
}
.dismiss {
  background: transparent;
  color: inherit;
  opacity: 0.8;
}
</style>
