<template>
  <nav ref="bar" class="outline" data-no-swipe :aria-label="t('recitation.outline')" data-guide="recitation-outline">
    <button
      v-for="{ id, label } in items"
      :key="id"
      type="button"
      dir="auto"
      :aria-current="id === current ? 'location' : undefined"
      @click="emit('jump', id)"
    >
      {{ label }}
    </button>
  </nav>
</template>

<script setup lang="ts">
// specs/yasin-tahlil/spec.md — molecule: the parts of the page, the one being read marked.
// More than fit scroll sideways, and the marked one is kept in sight.
import { onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'

const props = defineProps<{ items: readonly { id: string; label: string }[]; current: string }>()
const emit = defineEmits<{ jump: [id: string] }>()
const { t } = useI18n()
const bar = ref<HTMLElement | null>(null)
function follow() {
  const marked = bar.value?.querySelector('[aria-current]')?.getBoundingClientRect()
  if (!bar.value || !marked) return
  const all = bar.value.getBoundingClientRect()
  bar.value.scrollLeft += marked.left + marked.width / 2 - all.left - all.width / 2
}
watch(() => props.current, follow, { flush: 'post' })
onMounted(follow)
</script>

<style scoped>
.outline {
  flex: 1;
  min-inline-size: 0;
  display: flex;
  overflow-x: auto;
  overscroll-behavior-x: contain;
  scrollbar-width: none;
}
button {
  flex: 1 0 auto;
  max-inline-size: 16rem;
  overflow: hidden;
  text-overflow: ellipsis;
  min-block-size: 2.75rem;
  padding: 0 var(--space-2);
  border: 0;
  border-block-end: 2px solid transparent;
  background: transparent;
  color: var(--muted);
  font: inherit;
  font-size: var(--text-sm);
  white-space: nowrap;
  cursor: pointer;
}
button:focus-visible {
  outline-offset: -2px;
}
button[aria-current] {
  border-block-end-color: var(--primary);
  color: var(--fg);
  font-weight: 700;
}
</style>
