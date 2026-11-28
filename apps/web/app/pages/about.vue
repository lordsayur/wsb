<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import PageShell from '~/components/atoms/PageShell.vue'
import PageHeader from '~/components/organisms/PageHeader.vue'
import VersionBadge from '~/components/molecules/VersionBadge.vue'
import SourceNote from '~/components/molecules/SourceNote.vue'
import { MORA_PAGE_URL } from '@wsb/data/mora'
import { APP_VERSION, isBeta, stableVersion } from '~/utils/changelog'

// specs/release/spec.md — /about: what this is, which version is running, and
// where the version history and data live.
const { t } = useI18n()

const beta = isBeta()
const links = [
  { to: '/changelog', label: t('about.changelog') },
  { to: '/notifications', label: t('about.notifications') },
  { to: '/download', label: t('about.platforms') },
  { to: '/feedback', label: t('about.feedback') },
  { to: '/privacy', label: t('about.privacy') },
]

useSeoMeta({
  title: () => t('about.title'),
  description: () => t('about.intro'),
})
</script>

<template>
  <PageShell>
    <PageHeader
      :title="t('about.title')"
      :intro="t('about.intro')"
    >
      <template #badge>
        <VersionBadge
          :version="APP_VERSION"
          :beta="beta"
          :beta-label="t('about.beta')"
        />
      </template>
    </PageHeader>
    <p v-if="beta" class="note">
      {{ t('about.betaNote', { version: stableVersion() }) }}
    </p>

    <nav class="links" :aria-label="t('about.links')">
      <NuxtLink v-for="link in links" :key="link.to" class="link" :to="link.to">
        {{ link.label }}
        <Icon name="lucide:chevron-right" aria-hidden="true" />
      </NuxtLink>
    </nav>

    <section class="section">
      <h2 class="heading">{{ t('about.builtWith') }}</h2>
      <p class="body">{{ t('about.builtWithBody') }}</p>
    </section>

    <SourceNote
      :label="t('source.label')"
      :name="t('source.name')"
      :url="MORA_PAGE_URL"
    />

  </PageShell>
</template>

<style scoped>
.note {
  margin: 0;
  padding: 0.6rem 0.8rem;
  border-radius: var(--radius-md);
  border: 1px solid var(--border);
  background: var(--surface);
  font-size: 0.85rem;
  opacity: 0.85;
}
.links {
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
}
.link {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
  padding: 0.6rem 0.75rem;
  border: 1px solid var(--border);
  border-radius: var(--radius-md);
  background: var(--surface);
  font-size: 0.9rem;
  color: var(--fg);
  text-decoration: none;
}
.section {
  display: flex;
  flex-direction: column;
  gap: 0.3rem;
}
.heading {
  margin: 0;
  font-size: 1rem;
}
.body {
  margin: 0;
  font-size: 0.9rem;
  opacity: 0.8;
}
</style>
