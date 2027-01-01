<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { QURAN_ATTRIBUTION } from '@wsb/data/quran'
import RecitationOutline from '~/components/molecules/RecitationOutline.vue'
import SaveNotice from '~/components/molecules/SaveNotice.vue'
import ReaderPage from '~/components/organisms/ReaderPage.vue'
import RecitationText from '~/components/organisms/RecitationText.vue'
import { useOwnRecitations } from '~/composables/useOwnRecitations'
import { useOutline } from '~/composables/useOutline'
import { useReader } from '~/composables/useReader'
import { useTextBlocks } from '~/composables/useTextBlocks'
import { queryValue } from '~/utils/query'
import { copyRecitation, shareRecitation } from '~/utils/recitationShare'

// specs/recitations/spec.md — `/recitations/read?id=`: one of the reader's own, read like
// Yasin and tahlil. The id is in the query, so analytics never has it.
const { t } = useI18n()
const reader = useReader()
const { look, page, progress, saveFailed } = reader
const { ready, find } = useOwnRecitations()

const route = useRoute()
const id = computed(() => queryValue(route.query.id) ?? '')
const item = computed(() => find(id.value))
const title = computed(() => item.value?.content.title.ms ?? t('recitations.title'))
const { blocks, state, load } = useTextBlocks(() => item.value?.content)
const quran = computed(() => item.value?.content.blocks.some(({ passage }) => passage))
watch([ready, item], () => {
  // Deleted, also on another device while this page is open, or an old address.
  if (ready.value && !item.value) void navigateTo('/recitations', { replace: true })
})
watch(blocks, reader.findPlaces, { flush: 'post' })
const { items: outline, current, jump } = useOutline(reader, () => blocks.value)

const message = ref('')
const failed = ref(false)
async function share(asText: boolean) {
  try {
    const { content } = item.value!
    const hint = t('recitations.message')
    const how = asText ? (await copyRecitation(content, hint), 'copied') : await shareRecitation(content, hint)
    failed.value = false
    message.value = how === 'copied' || how === 'saved' ? t(`recitations.${how}`) : ''
  } catch {
    failed.value = true
    message.value = t('recitations.shareFailed')
  }
}

useSeoMeta({ title, robots: 'noindex' })
</script>

<template>
  <ReaderPage
    ref="page"
    :title="title"
    :look="look"
    own-text
    :save-failed="saveFailed"
    :counted="reader.counted(blocks ?? [])"
    @clear="reader.clear(blocks ?? [])"
    @resize="reader.resize"
    @look="reader.setLook"
  >
    <template v-if="outline.length" #outline>
      <RecitationOutline :items="outline" :current="current" @jump="jump" />
    </template>
    <div v-if="item" class="actions">
      <button type="button" class="button" @click="share(false)">
        <Icon name="lucide:share-2" aria-hidden="true" />
        {{ t('recitations.share') }}
      </button>
      <button type="button" class="button" @click="share(true)">
        <Icon name="lucide:copy" aria-hidden="true" />
        {{ t('recitations.copyText') }}
      </button>
      <NuxtLink :to="`/recitations/edit?id=${id}`" class="button">
        <Icon name="lucide:pencil" aria-hidden="true" />
        {{ t('admin.texts.edit') }}
      </NuxtLink>
    </div>
    <RecitationText
      v-if="item && blocks"
      :blocks="blocks"
      :counts="progress.counts"
      @step="reader.step"
      @reset="reader.reset"
    />
    <div v-else-if="state === 'offline'" role="alert">
      <p>{{ t('admin.texts.noAyahs') }}</p>
      <button type="button" class="button" @click="load">{{ t('action.retry') }}</button>
    </div>
    <p v-else-if="item && state === 'ready'" role="alert">{{ t('admin.texts.invalid.shape') }}</p>
    <p v-else role="status">{{ t('state.loading') }}</p>
    <SaveNotice :message="message" :failed="failed" @close="message = ''" />
    <template #end><NuxtLink to="/recitations" class="button">{{ t('admin.texts.all') }}</NuxtLink></template>
    <template v-if="quran" #sources>
      {{ t('recitation.quran') }}:
      <a :href="QURAN_ATTRIBUTION.url" target="_blank" rel="noopener noreferrer">{{ QURAN_ATTRIBUTION.source }}</a>
    </template>
  </ReaderPage>
</template>

<style scoped src="../../assets/css/form.css" />
<style scoped>
.actions {
  gap: var(--space-3);
}
.button {
  text-decoration: none;
}
</style>
