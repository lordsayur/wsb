<template>
  <p class="note">
    <template v-for="(part, index) in parts" :key="index">
      <a v-if="index % 2" :href="part" target="_blank" rel="noopener noreferrer nofollow">{{ part }}</a>
      <template v-else>{{ part }}</template>
    </template>
  </p>
</template>

<script setup lang="ts">
// specs/mosques/spec.md — atom: a reader's own words. Only `https` addresses in it
// can be opened, and they are shown in full.
import { computed } from 'vue'

const props = defineProps<{ note: string }>()
/** Text at the even places, addresses at the odd ones. */
const parts = computed(() => props.note.split(/(https:\/\/[^\s<>"]+)/))
</script>

<style scoped>
.note {
  margin: 0;
  font-size: var(--text-sm);
  white-space: pre-line;
  overflow-wrap: anywhere;
}
.note a {
  color: var(--accent-text);
}
</style>
