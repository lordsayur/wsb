<template>
  <section class="on-backdrop" :class="`is-${background}`" aria-labelledby="home-moon">
    <div class="body">
      <header>
        <p class="text">{{ t('moon.title') }}</p>
        <h2 id="home-moon" class="title">{{ title }}</h2>
        <p class="when">{{ when }}</p>
        <p v-if="stale" class="text" role="status">{{ t('state.offline') }}</p>
      </header>

      <div v-if="state === 'loading'" role="status">
        <span class="visually-hidden">{{ t('state.loading') }}</span>
        <span class="skeleton" aria-hidden="true" />
      </div>
      <template v-else-if="state === 'unavailable' || !forecast">
        <p class="text">{{ t('moon.unavailable') }}</p>
        <button type="button" class="retry" @click="$emit('retry')">{{ t('action.retry') }}</button>
      </template>
      <template v-else>
        <MoonSky class="sky" low v-bind="forecast.picture" />
        <MoonFacts :facts="forecast.facts" />
        <p class="answer">
          {{ forecast.answer.verdict }}
          <strong>{{ forecast.answer.starts }}</strong>
          <span class="text">{{ forecast.answer.basis }}</span>
        </p>
      </template>

      <slot />
    </div>
  </section>
</template>

<script setup lang="ts">
// specs/moon-sighting/spec.md — organism: the summary's moon page, in the days before a
// sighting evening. The slot holds the link to the mini app.
import { useI18n } from 'vue-i18n'
import type { Sky } from '@wsb/core/moon'
import MoonFacts from '../molecules/MoonFacts.vue'
import MoonSky from '../molecules/MoonSky.vue'
import { DEFAULT_BACKGROUND, type BackgroundStyle } from '~/utils/background'
import type { MoonAnswer, MoonFact, SkyFrame } from '~/utils/moon'

withDefaults(
  defineProps<{
    state: 'loading' | 'ready' | 'unavailable'
    /** The month, named for display. */
    title: string
    /** How near its evening is. */
    when: string
    forecast?: {
      picture: { sky: Sky; frame: SkyFrame; label: string; minimum: string }
      facts: MoonFact[]
      answer: MoonAnswer
    } | null
    /** The calendar is the device's copy and the refresh failed. */
    stale?: boolean
    background?: BackgroundStyle
  }>(),
  { forecast: null, stale: false, background: DEFAULT_BACKGROUND },
)
defineEmits<{ retry: [] }>()

const { t } = useI18n()
</script>

<style scoped>
/* One level in from `on-backdrop`, whose own colours read these names: the
   shared parts then take the backdrop's ink. */
.body {
  --fg: var(--summary-fg);
  --muted: var(--summary-muted);
  --primary: var(--summary-accent);
  --accent-text: var(--summary-accent);
  --border: color-mix(in srgb, var(--summary-fg) 22%, transparent);
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
  /* Clear of the page dots at the side. */
  padding-inline-end: var(--space-3);
  color: var(--fg);
  text-align: start;
}
.title {
  margin: 0;
  /* The longest month and its year stay on one line of a phone. */
  font-size: min(var(--text-display), 9.4vw);
  font-weight: 750;
  line-height: 1.1;
  letter-spacing: -0.025em;
}
.title:lang(ar),
.title:lang(ms-Arab) {
  letter-spacing: 0;
}
.text,
.when,
.answer {
  margin: 0;
}
.text {
  color: var(--muted);
}
.when {
  margin-block-start: var(--space-1);
  color: var(--accent-text);
  font-weight: 600;
}
.sky {
  max-inline-size: 26rem;
}
.answer > * {
  display: block;
}
.answer strong {
  margin-block-start: var(--space-2);
}
.skeleton {
  display: block;
  block-size: 12rem;
  border-radius: var(--radius-lg);
  background: color-mix(in srgb, var(--summary-fg) 14%, transparent);
}
.retry {
  align-self: flex-start;
  min-block-size: 2.75rem;
  padding: 0 var(--space-5);
  border: 1px solid var(--summary-muted);
  border-radius: var(--radius-md);
  background: transparent;
  color: inherit;
  font: inherit;
  font-weight: 600;
  cursor: pointer;
}
</style>
