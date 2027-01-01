<template>
  <p class="ayah-text" :class="script" :dir="script === 'arabic' ? 'rtl' : 'auto'" :lang="script === 'arabic' ? lang : undefined" :aria-label="label">
    <slot>{{ text }}</slot>
  </p>
</template>

<script setup lang="ts">
// specs/quran/spec.md — atom: one Arabic ayah, right-to-left, never translated. The slot
// takes a passage of several; `--ayah-size` sets another size from outside.
withDefaults(
  defineProps<{
    text?: string
    label?: string
    lang?: string
    /** What a reader wrote may hold other writing: each of its lines runs its own way. */
    script?: 'arabic' | 'mixed' | 'other'
  }>(),
  { text: '', label: undefined, lang: 'ar', script: 'arabic' },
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
.mixed,
.other {
  text-align: start;
  unicode-bidi: plaintext;
}
/* Letters without marks above and below need neither the size nor the room. */
.other {
  font-family: inherit;
  font-size: calc(var(--ayah-size, 1.7rem) * 0.65);
  line-height: 1.8;
}
</style>
