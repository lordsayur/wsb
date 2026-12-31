<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import { HONEYPOT_FIELD } from '@wsb/data/feedback'
import type { Suggestion } from '@wsb/data/mosques'
import PageShell from '~/components/atoms/PageShell.vue'
import MosqueSuggestForm from '~/components/organisms/MosqueSuggestForm.vue'
import PageHeader from '~/components/organisms/PageHeader.vue'
import { useMosques } from '~/composables/useMosques'
import { similarMosques } from '~/utils/mosques'

// specs/mosques/spec.md — `/mosques/add`: a reader suggests a missing mosque.
const { t } = useI18n()
const { supabaseUrl, supabaseAnonKey } = useRuntimeConfig().public
const { mosques, format } = useMosques()

const name = ref('')
const similar = computed(() => similarMosques(mosques.value, name.value, format.value))
const state = ref<'idle' | 'busy' | 'sent' | 'failed' | 'full'>('idle')

async function send(suggestion: Suggestion, trap: string) {
  state.value = 'busy'
  try {
    const { ok, status } = await fetch(`${supabaseUrl}/functions/v1/suggest`, {
      method: 'POST',
      headers: {
        apikey: supabaseAnonKey,
        Authorization: `Bearer ${supabaseAnonKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ ...suggestion, [HONEYPOT_FIELD]: trap }),
    })
    state.value = ok ? 'sent' : status === 429 ? 'full' : 'failed'
  } catch {
    state.value = 'failed'
  }
}

useSeoMeta({ title: () => t('mosques.add.title'), description: () => t('mosques.add.intro') })
</script>

<template>
  <PageShell>
    <PageHeader :title="t('mosques.add.title')" :intro="t('mosques.add.intro')" />
    <MosqueSuggestForm
      :state="state"
      :similar="similar"
      @name="name = $event"
      @send="send"
      @again="state = 'idle'"
    />
  </PageShell>
</template>
