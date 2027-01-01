<template>
  <p class="ayah-text" dir="rtl" :lang="lang" :aria-label="label">
    <slot>{{ text }}</slot>
  </p>
</template>

<script setup lang="ts">
// specs/quran/spec.md — atom: one Arabic ayah, right-to-left, never translated. The slot
// takes a passage of several; `--ayah-size` sets another size from outside.
withDefaults(
  defineProps<{ text?: string; label?: string; lang?: string }>(),
  { text: '', label: undefined, lang: 'ar' },
)
</script>

<style scoped>
.ayah-text {
  margin: 0;
  font-family: 'Noto Naskh Arabic', system-ui, sans-serif;
  font-size: var(--ayah-size, clamp(1.5rem, 7vw, 2.1rem));
  line-height: 2.1;
  text-align: right;
  overflow-wrap: anywhere;
}
</style>
