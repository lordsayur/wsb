<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import PageShell from '~/components/atoms/PageShell.vue'
import GuideList from '~/components/organisms/GuideList.vue'
import PageHeader from '~/components/organisms/PageHeader.vue'

// specs/web/spec.md — `/help`: every guide in one place, to see again any time.
const { t } = useI18n()

useSeoMeta({ title: () => t('help.title'), description: () => t('help.intro') })
</script>

<template>
  <PageShell>
    <PageHeader :title="t('help.title')" :intro="t('help.intro')" />

    <GuideList />

    <p class="more">
      {{ t('help.stuck') }}
      <NuxtLink :to="{ path: '/feedback', query: { from: '/help' } }">{{ t('help.feedback') }}</NuxtLink>
    </p>
  </PageShell>
</template>

<style scoped>
.more {
  margin: 0;
  color: var(--muted);
}
.more a {
  display: inline-block;
  padding-block: var(--space-3);
  color: var(--accent-text);
  font-weight: 600;
}
</style>
