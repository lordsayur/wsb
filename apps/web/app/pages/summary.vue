<script setup lang="ts">
// specs/web/spec.md — `/summary` is an old address for the home; `/` is the
// summary now. The query (district) is kept.
definePageMeta({
  layout: false,
  middleware: [(to) => navigateTo({ path: '/', query: to.query }, { replace: true })],
})
</script>

<template>
  <div />
</template>
