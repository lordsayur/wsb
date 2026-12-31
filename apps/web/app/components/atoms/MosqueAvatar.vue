<template>
  <span class="avatar" aria-hidden="true">
    <img v-if="photo" :src="full ? photo : avatar" alt="" loading="lazy" @error="full = true" />
    <MosquePlaceholder v-else class="drawing" small />
  </span>
</template>

<script setup lang="ts">
// specs/mosques/spec.md — atom: a mosque's small photo, beside its name.
import { ref, watch } from 'vue'
import MosquePlaceholder from './MosquePlaceholder.vue'

const props = defineProps<{
  /** The full photo, for where the small copy is missing; empty for none. */
  photo: string
  avatar: string
}>()

const full = ref(false)
watch(
  () => props.avatar,
  () => (full.value = false),
)
</script>

<style scoped>
.avatar {
  flex: none;
  display: block;
  inline-size: 2.5rem;
  block-size: 2.5rem;
  border-radius: 50%;
  background: color-mix(in srgb, var(--fg) 14%, transparent);
  overflow: hidden;
}
img {
  display: block;
  inline-size: 100%;
  block-size: 100%;
  object-fit: cover;
}
.drawing {
  block-size: 100%;
  padding: var(--space-1);
  background: none;
  color: inherit;
}
/* Drawn for a bigger place; thin lines would vanish here. */
.drawing :deep(svg) {
  stroke-width: 4;
}
</style>
