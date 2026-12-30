<template>
  <bdi class="zikir-name" :class="{ arabic: isArabic(name) }">{{ name }}</bdi>
</template>

<script setup lang="ts">
// specs/tasbih/spec.md — atom: the name of a zikir or a limit, in its own direction
// and, in Arabic letters, in the face the Quran verses use.
import { isArabic } from '~/utils/tasbih'

defineProps<{ name: string }>()
</script>

<style scoped>
.arabic {
  font-family: 'Noto Naskh Arabic', system-ui, serif;
  font-size: 1.25em;
  line-height: 1.7;
}
</style>
