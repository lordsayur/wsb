<template>
  <ul class="guides">
    <li v-for="item in items" :key="item.id">
      <NuxtLink class="guide" :to="{ path: item.path, query: { guide: item.id } }">
        <Icon :name="item.icon" class="icon" aria-hidden="true" />
        <span class="what">
          <strong>{{ t(item.name) }}</strong>
          <span class="about">{{ t(`help.about.${item.id}`) }}</span>
        </span>
        <Icon name="lucide:chevron-right" class="chevron" aria-hidden="true" />
      </NuxtLink>
    </li>
  </ul>
</template>

<script setup lang="ts">
// specs/web/spec.md — organism: every guide, each a link that opens its page
// and starts it.
import { useI18n } from 'vue-i18n'
import { GUIDE_PAGES } from '~/utils/guides'

const { t } = useI18n()
const items = Object.entries(GUIDE_PAGES).map(([id, page]) => ({ id, ...page }))
</script>

<style scoped>
.guides {
  margin: 0;
  padding: 0;
  list-style: none;
}
.guide {
  display: flex;
  align-items: center;
  gap: var(--space-5);
  padding-block: var(--space-5);
  border-block-end: 1px solid var(--border);
  color: var(--fg);
  text-decoration: none;
}
.guide:hover strong {
  text-decoration: underline;
  text-underline-offset: 0.2em;
}
.icon {
  flex: none;
  font-size: var(--text-xl);
  color: var(--accent-text);
}
.what {
  flex: 1;
  min-inline-size: 0;
  display: flex;
  flex-direction: column;
  gap: var(--space-1);
}
.about {
  font-size: var(--text-sm);
  color: var(--muted);
}
.chevron {
  flex: none;
  color: var(--muted);
}
.chevron:dir(rtl) {
  scale: -1 1;
}
</style>
