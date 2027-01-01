<script setup lang="ts">
import { computed, onMounted, ref, shallowRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { QURAN_ATTRIBUTION } from '@wsb/data/quran'
import { sameRecitation, unpackRecitation } from '@wsb/data/recitation/own'
import type { TextContent } from '@wsb/data/recitation/text'
import RecitationOutline from '~/components/molecules/RecitationOutline.vue'
import SaveNotice from '~/components/molecules/SaveNotice.vue'
import ReaderPage from '~/components/organisms/ReaderPage.vue'
import RecitationText from '~/components/organisms/RecitationText.vue'
import { useOwnRecitations } from '~/composables/useOwnRecitations'
import { useOutline } from '~/composables/useOutline'
import { useReader } from '~/composables/useReader'
import { useTextBlocks } from '~/composables/useTextBlocks'
import { isStandaloneDisplay } from '~/utils/pwaInstall'
import { copyRecitation } from '~/utils/recitationShare'

// specs/recitations/spec.md (Sharing) — `/recitations/shared#…`: what someone sent, to read
// and to keep. All of it is in the address, so the server has nothing to show.
const { t } = useI18n()
const route = useRoute()
const reader = useReader()
const { look, page, progress } = reader
const { all, ready, saveFailed, keep } = useOwnRecitations()

const content = shallowRef<TextContent | null>(null)
const opened = ref(false)
async function open() {
  content.value = await unpackRecitation(route.hash.slice(1), Date.now())
  opened.value = true
}
/** What is kept in the browser is not in the installed app, on an iPhone at least. */
const inBrowser = ref(false)
onMounted(() => {
  inBrowser.value = !isStandaloneDisplay(
    (query) => window.matchMedia(query).matches,
    (navigator as Navigator & { standalone?: boolean }).standalone,
  )
})
const copied = ref('')
const copyFailed = ref(false)
async function copy() {
  try {
    await copyRecitation(content.value!, t('recitations.message'))
    copyFailed.value = false
    copied.value = t('recitations.copied')
  } catch {
    copyFailed.value = true
    copied.value = t('recitations.shareFailed')
  }
}
onMounted(() => watch(() => route.hash, open, { immediate: true }))

const title = computed(() => content.value?.title.ms ?? t('recitations.sharedTitle'))
const { blocks, state, load } = useTextBlocks(() => content.value)
watch(blocks, reader.findPlaces, { flush: 'post' })
const { items: outline, current, jump } = useOutline(reader, () => blocks.value)
const quran = computed(() => content.value?.blocks.some(({ passage }) => passage))

const kept = computed(() => content.value && all.value.find((item) => sameRecitation(item.content, content.value!)))
function save() {
  const id = keep(null, content.value!)
  if (id) void navigateTo(`/recitations/read?id=${id}`, { replace: true })
}

useSeoMeta({ title, robots: 'noindex' })
</script>

<template>
  <ReaderPage
    ref="page"
    :title="title"
    :look="look"
    own-text
    :counted="reader.counted(blocks ?? [])"
    @clear="reader.clear(blocks ?? [])"
    @resize="reader.resize"
    @look="reader.setLook"
  >
    <template v-if="outline.length" #outline>
      <RecitationOutline :items="outline" :current="current" @jump="jump" />
    </template>
    <p v-if="!opened" role="status">{{ t('state.loading') }}</p>
    <p v-else-if="!content" role="alert">{{ t('recitations.wrongLink') }}</p>
    <template v-else>
      <div class="sent">
        <p class="hint">{{ t('recitations.unchecked') }}</p>
        <NuxtLink v-if="kept" :to="`/recitations/read?id=${kept.id}`" class="button">{{ t('recitations.alreadyKept') }}</NuxtLink>
        <button v-else type="button" class="button main" :disabled="!ready" @click="save">{{ t('recitations.keep') }}</button>
        <template v-if="inBrowser && !kept">
          <p class="hint">{{ t('recitations.inApp') }}</p>
          <button type="button" class="button" @click="copy">
            <Icon name="lucide:copy" aria-hidden="true" />
            {{ t('recitations.copyText') }}
          </button>
        </template>
        <p v-if="saveFailed" class="error" role="alert">{{ t('data.error.save') }}</p>
      </div>
      <RecitationText
        v-if="blocks"
        :blocks="blocks"
        :counts="progress.counts"
        @step="reader.step"
        @reset="reader.reset"
      />
      <div v-else-if="state === 'offline'" role="alert">
        <p>{{ t('admin.texts.noAyahs') }}</p>
        <button type="button" class="button" @click="load">{{ t('action.retry') }}</button>
      </div>
      <p v-else-if="state === 'ready'" role="alert">{{ t('recitations.wrongLink') }}</p>
      <p v-else role="status">{{ t('state.loading') }}</p>
    </template>
    <SaveNotice :message="copied" :failed="copyFailed" @close="copied = ''" />
    <template #end><NuxtLink to="/recitations" class="button">{{ t('admin.texts.all') }}</NuxtLink></template>
    <template v-if="quran" #sources>
      {{ t('recitation.quran') }}:
      <a :href="QURAN_ATTRIBUTION.url" target="_blank" rel="noopener noreferrer">{{ QURAN_ATTRIBUTION.source }}</a>
    </template>
  </ReaderPage>
</template>

<style scoped src="../../assets/css/form.css" />
<style scoped>
.button {
  text-decoration: none;
}
.sent {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: var(--space-3);
}
</style>
