<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import PageShell from '~/components/atoms/PageShell.vue'
import PageHeader from '~/components/organisms/PageHeader.vue'

// specs/web/spec.md — /privacy: what analytics records, what it never records,
// and how long it is kept. Every claim here is enforced by the core and the
// analytics migration, so the page is a rendering of them, not a promise.
const { t } = useI18n()

const collected = ['collectedPage', 'collectedEvent', 'collectedDevice', 'collectedReferrer', 'collectedMosque', 'collectedEditor', 'collectedAdded']
const notCollected = ['notIdentity', 'notCookies', 'notAddress', 'notPosition', 'notFasting']
const sync = ['syncWhat', 'syncWhere', 'syncStop']

useSeoMeta({
  title: () => t('privacy.title'),
  description: () => t('privacy.intro'),
})
</script>

<template>
  <PageShell>
    <PageHeader
      :title="t('privacy.title')"
      :intro="t('privacy.intro')"
    />

    <section class="section">
      <h2 class="heading">{{ t('privacy.collected') }}</h2>
      <ul class="list">
        <li v-for="key in collected" :key="key">{{ t(`privacy.${key}`) }}</li>
      </ul>
    </section>

    <section class="section">
      <h2 class="heading">{{ t('privacy.notCollected') }}</h2>
      <ul class="list">
        <li v-for="key in notCollected" :key="key">{{ t(`privacy.${key}`) }}</li>
      </ul>
    </section>

    <section class="section">
      <h2 class="heading">{{ t('privacy.sync') }}</h2>
      <ul class="list">
        <li v-for="key in sync" :key="key">{{ t(`privacy.${key}`) }}</li>
      </ul>
    </section>

    <section class="section">
      <h2 class="heading">{{ t('privacy.map') }}</h2>
      <p>{{ t('privacy.mapBody') }}</p>
    </section>

    <section class="section">
      <h2 class="heading">{{ t('privacy.retention') }}</h2>
      <p>{{ t('privacy.retentionBody') }}</p>
      <p class="muted">{{ t('privacy.session') }}</p>
    </section>

  </PageShell>
</template>

<style scoped>
.section {
  display: flex;
  flex-direction: column;
  gap: 0.4rem;
}
.heading {
  margin: 0;
  font-size: 1rem;
}
.list {
  margin: 0;
  padding-inline-start: 1.2rem;
  display: flex;
  flex-direction: column;
  gap: 0.3rem;
  font-size: 0.9rem;
}
.section p {
  margin: 0;
  font-size: 0.9rem;
}
.muted {
  opacity: 0.7;
}
</style>
