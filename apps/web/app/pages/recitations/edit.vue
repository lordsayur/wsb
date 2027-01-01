<script setup lang="ts">
import { computed, onMounted, ref, shallowRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { newBlockId } from '@wsb/data/recitation/own'
import type { TextContent } from '@wsb/data/recitation/text'
import PageShell from '~/components/atoms/PageShell.vue'
import PageHeader from '~/components/organisms/PageHeader.vue'
import RecitationEditor from '~/components/organisms/RecitationEditor.vue'
import { useOwnRecitations } from '~/composables/useOwnRecitations'
import { useUnsavedGuard } from '~/composables/useUnsavedGuard'
import { queryValue } from '~/utils/query'
import { loadAyahs } from '~/utils/recitationAyahs'

// specs/recitations/spec.md — `/recitations/edit`: a new recitation, or `?id=` to change one.
const { t } = useI18n()
const id = queryValue(useRoute().query.id) ?? null
const { ready, saveFailed, find, keep, remove } = useOwnRecitations()
const { clear: allSaved } = useUnsavedGuard(() => false)

/** As it was when the page opened: a sync must not change it under the writer. */
const content = shallowRef<TextContent | null>(null)
onMounted(() =>
  watch(ready, (now) => {
    if (!now || content.value) return
    content.value = id
      ? (find(id)?.content ?? null)
      : {
          title: {},
          hidden: false,
          blocks: [{ id: newBlockId(Date.now()), passage: { surah: 1, from: 1, to: 7 }, titled: true }],
        }
    if (!content.value) void navigateTo('/recitations', { replace: true })
  }, { immediate: true }),
)
const title = computed(() => t(id ? 'recitations.change' : 'recitations.new'))

const failed = ref(false)
async function save(value: TextContent) {
  const kept = keep(id, value)
  failed.value = !kept
  if (!kept) return
  allSaved()
  await navigateTo(`/recitations/read?id=${kept}`, { replace: true })
}
async function discard() {
  const name = find(id!)?.content.title.ms ?? ''
  if (!window.confirm(t('recitations.deleteConfirm', { name }))) return
  remove(id!)
  failed.value = saveFailed.value
  if (failed.value) return
  allSaved()
  await navigateTo('/recitations', { replace: true })
}

useSeoMeta({ title, robots: 'noindex' })
</script>

<template>
  <PageShell>
    <PageHeader :title="title" />
    <NuxtLink :to="id ? `/recitations/read?id=${id}` : '/recitations'" class="back">
      <Icon name="lucide:chevron-left" aria-hidden="true" />
      {{ id ? find(id)?.content.title.ms : t('admin.texts.all') }}
    </NuxtLink>
    <p v-if="failed" class="error" role="alert">{{ t('data.error.save') }}</p>
    <RecitationEditor
      v-if="content"
      kind="own"
      personal
      :content="content"
      :booklet="null"
      :removable="!!id"
      :load-ayahs="loadAyahs"
      class="editor"
      @save="save"
      @remove="discard"
    />
    <p v-else role="status">{{ t('state.loading') }}</p>
  </PageShell>
</template>

<style scoped src="../../assets/css/form.css" />
<style scoped>
.back {
  display: inline-flex;
  align-items: center;
  align-self: flex-start;
  gap: var(--space-1);
  min-block-size: 2.75rem;
  color: var(--accent-text);
  font-size: var(--text-sm);
  font-weight: 600;
  text-decoration: none;
}
[dir='rtl'] .back :first-child {
  transform: scaleX(-1);
}
/* As much as the page shell pads its scroller. */
.editor {
  --stay: calc(-1 * (var(--space-6) + var(--safe-bottom)));
}
</style>
