<template>
  <Banner
    raised
    :show="show"
    :message="message"
    :action-label="actionLabel"
    :dismiss-label="dismissLabel"
    @action="emit('install')"
    @dismiss="emit('dismiss')"
  />
</template>

<script setup lang="ts">
// specs/web/spec.md — molecule: install banner, prop-driven, no platform glue.
import Banner from '~/components/molecules/Banner.vue'

defineProps<{
  show?: boolean
  message: string
  actionLabel: string
  dismissLabel: string
}>()

const emit = defineEmits<{ install: []; dismiss: [] }>()
</script>
