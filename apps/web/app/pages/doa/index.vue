<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import PageShell from '~/components/atoms/PageShell.vue'
import PageHeader from '~/components/organisms/PageHeader.vue'
import { useRecitationTexts } from '~/composables/useRecitationTexts'
import { doaName } from '~/utils/recitation'

// specs/doa/spec.md — `/doa`: the booklet's twelve prayers in its order, then the admins' own.
const { t, locale } = useI18n()
const { doa } = useRecitationTexts()

useSeoMeta({ title: () => t('doa.title'), description: () => t('doa.intro') })
</script>

<template>
  <PageShell>
    <PageHeader :title="t('doa.title')" :intro="t('doa.intro')" />

    <ul class="doa-list">
      <li v-for="item in doa" :key="item.id">
        <NuxtLink :to="`/doa/${item.id}`">
          <span>{{ doaName(item, locale, t) }}</span>
          <Icon name="lucide:chevron-right" class="chevron" aria-hidden="true" />
        </NuxtLink>
      </li>
    </ul>
  </PageShell>
</template>

<style scoped>
.doa-list {
  margin: 0;
  padding: 0;
  list-style: none;
}
li + li {
  border-block-start: 1px solid var(--border);
}
a {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-4);
  min-block-size: 3.25rem;
  padding: var(--space-3) var(--space-2);
  border-radius: var(--radius-sm);
  color: var(--fg);
  font-weight: 600;
  text-decoration: none;
}
a:hover {
  background: var(--surface-alt);
}
.chevron {
  flex: none;
  color: var(--muted);
}
[dir='rtl'] .chevron {
  scale: -1 1;
}
</style>
