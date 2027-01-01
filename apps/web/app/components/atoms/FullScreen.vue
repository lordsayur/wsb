<template>
  <div ref="rootEl" class="full-screen" :class="{ 'is-full': full }" @keydown.esc="leave">
    <slot />
    <button type="button" class="toggle" :aria-label="t(full ? 'fullscreen.leave' : 'fullscreen.enter')" @click="full ? leave() : enter()">
      <Icon :name="full ? 'lucide:minimize-2' : 'lucide:maximize-2'" aria-hidden="true" />
    </button>
  </div>
</template>

<script setup lang="ts">
// specs/web/spec.md — atom: lets what it holds take the whole screen. It covers the page by
// itself, as iPhones give web pages no more; where the browser can, its bars go too.
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'

const { t } = useI18n()
const rootEl = ref<HTMLElement | null>(null)
const full = ref(false)

async function enter() {
  full.value = true
  try {
    await rootEl.value?.requestFullscreen?.()
    // Both simulations are wide. Only phones can turn, and only some browsers let us.
    await (screen.orientation as ScreenOrientation & { lock?: (to: string) => Promise<void> }).lock?.('landscape')
  } catch {
    // Covering the page is enough.
  }
}
function leave() {
  full.value = false
  if (document.fullscreenElement) void document.exitFullscreen().catch(() => {})
}
/** Back, Escape and the browser's own way out. */
function onChange() {
  if (!document.fullscreenElement) full.value = false
}
onMounted(() => document.addEventListener('fullscreenchange', onChange))
onBeforeUnmount(() => {
  document.removeEventListener('fullscreenchange', onChange)
  leave()
})
</script>

<style scoped>
.full-screen {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
}
.is-full {
  position: fixed;
  inset: 0;
  z-index: calc(var(--z-sheet) + 1);
  gap: var(--space-3);
  padding: calc(var(--space-4) + var(--safe-top)) calc(var(--space-4) + var(--safe-right))
    calc(var(--space-4) + var(--safe-bottom)) calc(var(--space-4) + var(--safe-left));
  background: var(--bg);
  /* The page behind it stays where it is. */
  touch-action: none;
}
.toggle {
  position: absolute;
  inset-block-start: var(--space-3);
  inset-inline-end: var(--space-3);
  display: grid;
  place-items: center;
  inline-size: 2.75rem;
  block-size: 2.75rem;
  padding: 0;
  border: 0;
  border-radius: 50%;
  background: rgb(0 0 0 / 0.45);
  color: #ffffff;
  font-size: var(--text-lg);
  cursor: pointer;
}
.is-full .toggle {
  inset-block-start: calc(var(--space-5) + var(--safe-top));
  inset-inline-end: calc(var(--space-5) + max(var(--safe-left), var(--safe-right)));
}
</style>
