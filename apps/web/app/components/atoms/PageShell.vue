<template>
  <div class="page">
    <main class="content" :class="`is-${measure}`">
      <slot />
    </main>
  </div>
</template>

<script setup lang="ts">
// specs/web/spec.md — atom: the scrolling page shell every content page shares.
withDefaults(defineProps<{ measure?: 'reading' | 'wide' }>(), {
  measure: 'reading',
})
</script>

<style scoped>
.page {
  height: 100vh;
  height: 100dvh;
  display: flex;
  justify-content: center;
  padding: 0 calc(var(--space-5) + var(--safe-right))
    calc(var(--space-6) + var(--safe-bottom))
    calc(var(--space-5) + var(--safe-left));
  overflow-y: auto;
}
.content {
  width: 100%;
  max-width: var(--measure-reading);
  display: flex;
  flex-direction: column;
  gap: var(--space-5);
}
.content.is-wide {
  max-width: var(--measure-wide);
}
</style>
