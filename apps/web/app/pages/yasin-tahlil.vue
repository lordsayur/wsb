<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import type { RecitationPartId } from '@wsb/core'
import { QURAN_ATTRIBUTION } from '@wsb/data/quran'
import { RECITATION } from '@wsb/data/recitation'
import GuideButton from '~/components/atoms/GuideButton.vue'
import RecitationOutline from '~/components/molecules/RecitationOutline.vue'
import ReaderPage from '~/components/organisms/ReaderPage.vue'
import RecitationSection from '~/components/organisms/RecitationSection.vue'
import { useGuide } from '~/composables/useGuide'
import { useReader } from '~/composables/useReader'
import { useRecitationTexts } from '~/composables/useRecitationTexts'
import { findPlace, passageName } from '~/utils/recitation'

// specs/yasin-tahlil/spec.md — `/yasin-tahlil`: one page read from top to bottom. The
// header and the outline stay in reach; every repetition is counted where it stands.
const { t, locale } = useI18n()
const reader = useReader()
const { look, page, progress, saveFailed } = reader
const { parts: texts } = useRecitationTexts(reader.begun)
watch(texts, reader.findPlaces, { flush: 'post' })

const blocks = computed(() => texts.value.flatMap((part) => part.blocks))
const counted = computed(() => reader.counted(blocks.value))

// --- The place being read ---

const current = ref<RecitationPartId>('yasin')
const parts = RECITATION.map(({ id }) => id)
let box: HTMLElement | null = null
let sections: HTMLElement[] = []

let frame = 0
let saving: ReturnType<typeof setTimeout> | undefined
function onScroll() {
  if (frame) return
  frame = requestAnimationFrame(() => {
    frame = 0
    const place = reader.placeNow()
    const atEnd = box && box.scrollTop + box.clientHeight >= box.scrollHeight - 2
    const line = reader.readingLine()
    const begun = sections.filter((section) => section.getBoundingClientRect().top <= line)
    current.value = parts[atEnd ? parts.length - 1 : Math.max(0, begun.length - 1)]!
    clearTimeout(saving)
    saving = setTimeout(() => reader.update({ place: place?.dataset.place ?? '' }), 400)
  })
}

function jump(id: RecitationPartId) {
  const title = document.getElementById(`part-${id}`)
  if (!title) return
  if (id === parts[0]) box?.scrollTo({ top: 0 })
  else reader.scrollTo(title, 16)
  title.focus({ preventScroll: true })
}

/** Where the last visit stopped; it stays on offer until taken. */
const resume = ref('')
const resumeName = computed(() => {
  const found = findPlace(texts.value, resume.value)
  if (!found) return ''
  const part = t(`recitation.parts.${found.part}`)
  if (!found.verse) return part
  const { surah, ayah } = found.verse
  const verse = passageName(surah, ayah, ayah, locale.value)
  return surah === 36 ? verse : `${part}, ${verse}`
})
function goOn() {
  const element = reader.places().find(({ dataset }) => dataset.place === resume.value)
  resume.value = ''
  // The offer is above the text, so it has to be gone before the distance is right.
  void nextTick(() => element && reader.scrollTo(element, 8))
}

function startAgain() {
  if (!window.confirm(t('recitation.againConfirm'))) return
  resume.value = ''
  reader.clear(blocks.value)
  reader.update({ place: '' })
  jump('yasin')
}

onMounted(() => {
  box = reader.scroller()
  sections = [...(box?.querySelectorAll<HTMLElement>('[data-part]') ?? [])]
  if (progress.value.place !== reader.places()[0]?.dataset.place) resume.value = progress.value.place
  box?.addEventListener('scroll', onScroll, { passive: true })
})
onBeforeUnmount(() => {
  box?.removeEventListener('scroll', onScroll)
  cancelAnimationFrame(frame)
  clearTimeout(saving)
})

const { start: startGuide } = useGuide('recitation', { ready: () => true })

useSeoMeta({
  title: () => t('recitation.title'),
  description: () => t('recitation.intro'),
})
</script>

<template>
  <ReaderPage
    ref="page"
    :title="t('recitation.title')"
    :intro="t('recitation.intro')"
    :look="look"
    :save-failed="saveFailed"
    :counted="counted"
    @clear="reader.clear(blocks)"
    @resize="reader.resize"
    @look="reader.setLook"
  >
    <template #actions><GuideButton @click="startGuide" /></template>
    <template #outline><RecitationOutline :parts="parts" :current="current" @jump="jump" /></template>

    <div v-if="resumeName" class="resume">
      <button type="button" class="go" @click="goOn">
        <Icon name="lucide:arrow-down" aria-hidden="true" />
        {{ t('recitation.resume', { place: resumeName }) }}
      </button>
    </div>

    <RecitationSection
      v-for="part in texts"
      :key="part.id"
      :part="part"
      :counts="progress.counts"
      @step="reader.step"
      @reset="reader.reset"
    />

    <template #end>
      <button v-if="counted" type="button" class="again" @click="startAgain">{{ t('recitation.again') }}</button>
    </template>
    <template #sources>
      {{ t('recitation.quran') }}:
      <a :href="QURAN_ATTRIBUTION.url" target="_blank" rel="noopener noreferrer">{{ QURAN_ATTRIBUTION.source }}</a>
    </template>
  </ReaderPage>
</template>

<style scoped>
.resume {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-3);
}
.resume button,
.again {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: var(--space-3);
  min-block-size: 2.75rem;
  padding: 0 var(--space-4);
  border: 1px solid var(--border);
  border-radius: var(--radius-md);
  background: var(--surface);
  color: var(--fg);
  font: inherit;
  font-size: var(--text-sm);
  cursor: pointer;
}
.resume .go {
  flex: 1 1 auto;
  border-color: transparent;
  background: var(--accent-text);
  color: var(--bg);
  font-weight: 600;
}
</style>
