<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import AdminGate from '~/components/organisms/AdminGate.vue'
import MoonSightingPanel from '~/components/organisms/MoonSightingPanel.vue'
import { useMoonSighting } from '~/composables/useMoonSighting'

// specs/web/spec.md — admin moon sighting: record whether the crescent was seen.
definePageMeta({ layout: 'admin' })

const { t } = useI18n()
const { state, email, signIn, signOut, items, loaded, busy, message, failed, answer } =
  useMoonSighting()

useSeoMeta({ title: () => t('admin.moon.title'), robots: 'noindex' })
</script>

<template>
  <div class="page">
    <header>
      <h1 class="title">{{ t('admin.moon.title') }}</h1>
      <p class="intro">{{ t('admin.moon.intro') }}</p>
    </header>

    <AdminGate
      :state="state"
      :email="email"
      :loading-text="t('state.loading')"
      :sign-in-hint="t('admin.signInHint')"
      :sign-in-label="t('admin.signIn')"
      :forbidden-text="t('admin.forbidden')"
      :sign-out-label="t('admin.signOut')"
      @sign-in="signIn"
      @sign-out="signOut"
    >
      <p v-if="message" class="message" :class="{ failed }" role="status">
        {{ message }}
      </p>
      <MoonSightingPanel v-if="loaded" :items="items" :busy="busy" @answer="answer" />
      <p v-else-if="!message" class="intro">{{ t('state.loading') }}</p>
    </AdminGate>
  </div>
</template>

<style scoped>
.page {
  display: flex;
  flex-direction: column;
  gap: var(--space-5);
}
.title {
  margin: 0;
  font-size: var(--text-2xl);
}
.intro,
.message {
  margin: 0;
  font-size: var(--text-sm);
}
.intro {
  color: var(--muted);
}
.message.failed {
  color: var(--danger);
}
</style>
