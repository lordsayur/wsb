<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import PageShell from '~/components/atoms/PageShell.vue'
import SyncStatus from '~/components/molecules/SyncStatus.vue'
import PageHeader from '~/components/organisms/PageHeader.vue'
import RecitationList from '~/components/organisms/RecitationList.vue'
import { useCloud } from '~/composables/useCloud'
import { useOwnRecitations } from '~/composables/useOwnRecitations'
import { useRecitationTexts } from '~/composables/useRecitationTexts'
import { doaName } from '~/utils/recitation'
import { SHARED_PATH, codeIn } from '~/utils/recitationShare'

// specs/recitations/spec.md — `/recitations`: the reader's own, then the app's.
const { t, locale } = useI18n()
const { status, ready: cloudReady } = useCloud()
const { all, ready } = useOwnRecitations()
const { doa } = useRecitationTexts()

const own = computed(() =>
  all.value.map(({ id, content }) => ({ to: `/recitations/read?id=${id}`, name: content.title.ms ?? '' })),
)
const app = computed(() => [
  { to: '/yasin-tahlil', name: t('recitation.title') },
  ...doa.value.map((item) => ({ to: `/doa/${item.id}`, name: doaName(item, locale.value, t) })),
])

/** A long recitation is shared as a small file with its link in it. */
const wrongFile = ref(false)
async function openFile(event: Event) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  if (!file) return
  const code = file.size < 2_000_000 ? codeIn(await file.text()) : null
  wrongFile.value = !code
  if (code) await navigateTo(`${SHARED_PATH}#${code}`)
}

useSeoMeta({ title: () => t('recitations.title'), description: () => t('recitations.intro') })
</script>

<template>
  <PageShell>
    <PageHeader :title="t('recitations.title')" :intro="t('recitations.intro')">
      <template v-if="status" #badge>
        <NuxtLink to="/your-data" class="sync-link"><SyncStatus :status="status" /></NuxtLink>
      </template>
    </PageHeader>

    <div class="own">
      <RecitationList
        :title="t('recitations.own')"
        :items="own"
        :empty="t(ready ? 'recitations.empty' : 'state.loading')"
      />
      <div class="actions">
        <NuxtLink to="/recitations/edit" class="button main">
          <Icon name="lucide:plus" aria-hidden="true" />
          {{ t('recitations.new') }}
        </NuxtLink>
        <label class="button pick">
          <input type="file" class="visually-hidden" accept=".txt,text/plain" @change="openFile" />
          {{ t('recitations.openFile') }}
        </label>
      </div>
      <p v-if="wrongFile" class="error" role="alert">{{ t('recitations.wrongFile') }}</p>
      <p v-if="cloudReady && !status" class="hint">
        {{ t('recitations.onDevice') }}
        <NuxtLink to="/your-data">{{ t('cloud.title') }}</NuxtLink>
      </p>
    </div>

    <RecitationList :title="t('recitations.app')" :items="app" />
  </PageShell>
</template>

<style scoped src="../../assets/css/form.css" />
<style scoped>
.own {
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
  padding-block-end: var(--space-4);
}
.button {
  text-decoration: none;
}
.pick:focus-within {
  outline: 2px solid var(--accent-text);
  outline-offset: 2px;
}
.hint a {
  color: var(--accent-text);
}
</style>
