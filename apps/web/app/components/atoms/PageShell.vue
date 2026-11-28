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
  padding: 0 var(--space-5) var(--space-6);
  overflow-y: auto;
}
.content {
  width: 100%;
  max-width: var(--measure-reading);
  display: flex;
  flex-direction: column;
  gap: var(--space-5);
  padding-top: var(--space-4);
}
.content.is-wide {
  max-width: var(--measure-wide);
}
</style>
