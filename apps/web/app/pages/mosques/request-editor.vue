<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import PageShell from '~/components/atoms/PageShell.vue'
import EditorRequestForm from '~/components/organisms/EditorRequestForm.vue'
import PageHeader from '~/components/organisms/PageHeader.vue'
import { useMosques } from '~/composables/useMosques'
import { useSuggest } from '~/composables/useSuggest'
import { mosquePath } from '~/utils/mosques'
import { queryValue } from '~/utils/query'

// specs/mosques/spec.md — `/mosques/request-editor?mosque=<slug>`: its imam or
// owner asks to manage it.
const { t } = useI18n()
const route = useRoute()
const { mosques, state: loading, load } = useMosques()
const { state, send } = useSuggest()

const options = computed(() =>
  mosques.value
    .filter(({ active }) => active)
    .map((mosque) => ({
      id: mosque.id,
      name: mosque.name,
      to: mosquePath(mosque),
      owner: mosque.privatelyOwned ? ('private' as const) : ('government' as const),
    }))
    .sort((a, b) => a.name.localeCompare(b.name)),
)
const chosen = computed(() => {
  const slug = queryValue(route.query.mosque)
  return mosques.value.find((mosque) => mosque.slug === slug)?.id ?? ''
})

useSeoMeta({
  title: () => t('mosques.editor.title'),
  description: () => t('mosques.editor.intro'),
  robots: 'noindex',
})
</script>

<template>
  <PageShell>
    <PageHeader :title="t('mosques.editor.title')" :intro="t('mosques.editor.intro')" />
    <EditorRequestForm v-if="options.length" :state="state" :mosques="options" :chosen="chosen" @send="send" />
    <p v-else-if="loading === 'loading'" role="status">{{ t('state.loading') }}</p>
    <div v-else>
      <p>{{ t('mosques.unavailable') }}</p>
      <button type="button" class="button" @click="load">{{ t('action.retry') }}</button>
    </div>
  </PageShell>
</template>

<style scoped src="../../assets/css/form.css" />
