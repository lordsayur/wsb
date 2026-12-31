<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import PageShell from '~/components/atoms/PageShell.vue'
import MosqueSuggestForm from '~/components/organisms/MosqueSuggestForm.vue'
import PageHeader from '~/components/organisms/PageHeader.vue'
import { useMosques } from '~/composables/useMosques'
import { usePosition } from '~/composables/usePosition'
import { useSuggest } from '~/composables/useSuggest'
import { similarMosques } from '~/utils/mosques'

// specs/mosques/spec.md — `/mosques/add`: a reader suggests a missing mosque, and
// may ask to manage it.
const { t } = useI18n()
const { mosques, format } = useMosques()

const name = ref('')
const similar = computed(() => similarMosques(mosques.value, name.value, format.value))
const { state, send } = useSuggest()
const { position } = usePosition()

useSeoMeta({ title: () => t('mosques.add.title'), description: () => t('mosques.add.intro') })
</script>

<template>
  <PageShell>
    <PageHeader :title="t('mosques.add.title')" :intro="t('mosques.add.intro')" />
    <MosqueSuggestForm
      :state="state"
      :similar="similar"
      :reader="position"
      :others="mosques"
      @name="name = $event"
      @send="send"
      @again="state = 'idle'"
    />
  </PageShell>
</template>
