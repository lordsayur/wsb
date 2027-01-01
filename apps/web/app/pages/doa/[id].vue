<script setup lang="ts">
import { computed, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { isTextId, kindOf } from '@wsb/data/recitation/text'
import RecitationOutline from '~/components/molecules/RecitationOutline.vue'
import ReaderPage from '~/components/organisms/ReaderPage.vue'
import RecitationText from '~/components/organisms/RecitationText.vue'
import { useOutline } from '~/composables/useOutline'
import { useReader } from '~/composables/useReader'
import { useRecitationTexts } from '~/composables/useRecitationTexts'
import { doaName } from '~/utils/recitation'

// specs/doa/spec.md — `/doa/<id>`: one prayer, read like Yasin and tahlil.
const { t, locale } = useI18n()
const reader = useReader()
const { look, page, progress, saveFailed } = reader
const { doa: all, settled } = useRecitationTexts(reader.begun)

const id = String(useRoute().params.id)
const own = kindOf(id) === 'own'
const index = computed(() => all.value.findIndex((item) => item.id === id))
const doa = computed(() => all.value[index.value])
const next = computed(() => (doa.value ? all.value[index.value + 1] : undefined))
const title = computed(() => (doa.value ? doaName(doa.value, locale.value, t) : t('doa.title')))

// An old or mistyped address: the list has them all. An admin's own is known only once read.
const toList = () => navigateTo('/doa', { replace: true })
if (!isTextId(id) || kindOf(id) === 'part') await toList()
watch([doa, settled], () => {
  if (settled.value && !doa.value) void toList()
})
watch(doa, reader.findPlaces, { flush: 'post' })
const { items: outline, current, jump } = useOutline(reader, () => doa.value?.blocks)

useSeoMeta({ title, description: () => t('doa.intro') })
</script>

<template>
  <ReaderPage
    ref="page"
    :title="title"
    :look="look"
    :own-text="own"
    :save-failed="saveFailed"
    :counted="reader.counted(doa?.blocks ?? [])"
    @clear="reader.clear(doa?.blocks ?? [])"
    @resize="reader.resize"
    @look="reader.setLook"
  >
    <template v-if="outline.length" #outline>
      <RecitationOutline :items="outline" :current="current" @jump="jump" />
    </template>
    <RecitationText
      v-if="doa"
      :blocks="doa.blocks"
      :counts="progress.counts"
      @step="reader.step"
      @reset="reader.reset"
    />
    <p v-else class="wait" role="status">{{ t('state.loading') }}</p>
    <template #end>
      <nav class="more" :aria-label="t('doa.title')">
        <NuxtLink to="/doa">{{ t('doa.all') }}</NuxtLink>
        <NuxtLink v-if="next" :to="`/doa/${next.id}`">{{ t('doa.next', { name: doaName(next, locale, t) }) }}</NuxtLink>
      </nav>
    </template>
  </ReaderPage>
</template>

<style scoped>
.wait {
  margin: 0;
  color: var(--muted);
}
.more {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: var(--space-3);
}
.more a {
  display: inline-flex;
  align-items: center;
  min-block-size: 2.75rem;
  padding: 0 var(--space-4);
  border: 1px solid var(--border);
  border-radius: var(--radius-md);
  background: var(--surface);
  color: var(--fg);
  font-size: var(--text-sm);
  text-decoration: none;
}
</style>
