<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import type { MiniAppId } from '@wsb/data/menu'
import SaveNotice from '~/components/molecules/SaveNotice.vue'
import AdminGate from '~/components/organisms/AdminGate.vue'
import MiniAppSwitches from '~/components/organisms/MiniAppSwitches.vue'
import { callAdmin, useAdminAuth } from '~/composables/useAdminAuth'
import { keepHiddenApps } from '~/composables/useHiddenApps'
import { supabaseClient } from '~/utils/supabase'

// specs/web/spec.md — `/admin/menu`: which mini apps readers find in the menu.
definePageMeta({ layout: 'admin' })

const { t } = useI18n()
const { state, email, signIn, signOut } = useAdminAuth()
const client = supabaseClient()

const hidden = ref<MiniAppId[] | null>(null)
const busy = ref<MiniAppId | null>(null)
const message = ref('')
const failed = ref(false)
function report(text: string, ok: boolean) {
  message.value = text
  failed.value = !ok
}

/** False when it failed, which has then been said. */
async function ask(body: Record<string, unknown>): Promise<boolean> {
  try {
    if (!client) throw new Error('No client')
    const result = (await callAdmin(client, body)) as { hidden?: MiniAppId[]; error?: string }
    if (!result.hidden) {
      report(t(result.error === 'unauthorized' ? 'admin.unauthorized' : 'admin.failed'), false)
      return false
    }
    hidden.value = result.hidden
    // This device's own menu follows at once.
    keepHiddenApps(result.hidden)
    return true
  } catch {
    report(t('admin.failed'), false)
    return false
  }
}

async function set(id: MiniAppId, shown: boolean) {
  busy.value = id
  report('', true)
  if (await ask({ action: 'menu.set', id, shown })) report(t('admin.mosques.saved'), true)
  busy.value = null
}

watch(state, (now) => {
  if (now === 'ready' && !hidden.value) void ask({ action: 'menu.list' })
}, { immediate: true })

useSeoMeta({ title: () => t('admin.menu.title'), robots: 'noindex' })
</script>

<template>
  <div class="page">
    <header>
      <h1>{{ t('admin.menu.title') }}</h1>
      <p>{{ t('admin.menu.intro') }}</p>
    </header>
    <AdminGate
      :state="state"
      :email="email"
      :loading-text="t('state.loading')"
      :sign-in-hint="t('admin.menu.signInHint')"
      :sign-in-label="t('admin.signIn')"
      :forbidden-text="t('admin.forbidden')"
      :sign-out-label="t('admin.signOut')"
      @sign-in="signIn"
      @sign-out="signOut"
    >
      <MiniAppSwitches v-if="hidden" :hidden="hidden" :busy="busy" @set="set" />
      <p v-else-if="!failed" role="status">{{ t('state.loading') }}</p>
      <SaveNotice :message="message" :failed="failed" @close="report('', true)" />
    </AdminGate>
  </div>
</template>

<style scoped>
.page {
  display: flex;
  flex-direction: column;
  gap: var(--space-5);
  max-inline-size: 42rem;
}
h1,
p {
  margin: 0;
}
h1 {
  font-size: var(--text-2xl);
}
header p {
  margin-block-start: var(--space-1);
  color: var(--muted);
  font-size: var(--text-sm);
}
</style>
