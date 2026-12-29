<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import FeedbackForm from '~/components/organisms/FeedbackForm.vue'
import PageShell from '~/components/atoms/PageShell.vue'
import PageHeader from '~/components/organisms/PageHeader.vue'
import FeedbackList from '~/components/organisms/FeedbackList.vue'
import PageTabs from '~/components/molecules/PageTabs.vue'
import { FEEDBACK_KINDS, TEMPLATE_SECTIONS, feedbackIssuesUrl } from '@wsb/data/feedback'
import { useFeedback, useFeedbackList } from '~/composables/useFeedback'

// specs/feedback/spec.md — /feedback: a reader writes a message and the server
// files it as a GitHub issue. No GitHub account is needed to send. A second tab
// lists the messages already sent.
const { t, locale } = useI18n()
const { busy, sent, sentUrl, error, send, page, version, repo } = useFeedback()

const { items, state: listState, load } = useFeedbackList()
const tab = ref('send')
const tabs = computed(() => [
  { id: 'send', label: t('feedback.tabs.send') },
  { id: 'list', label: t('feedback.tabs.list') },
])
watch(tab, (id) => {
  if (id === 'list' && listState.value !== 'ready') void load()
})

const kinds = computed(() =>
  FEEDBACK_KINDS.map((value) => ({
    value,
    label: t(`feedback.kind.${value}`),
    hint: t(`feedback.hint.${value}`),
    sections: TEMPLATE_SECTIONS[value].map((section) =>
      t(`feedback.section.${section}`),
    ),
  })),
)

// Server upload rejections are codes; the catalogue turns them into sentences.
const attachmentErrors = computed(() => ({
  'Image is too large': t('feedback.attachment.tooLarge'),
  'Unsupported image type': t('feedback.attachment.unsupported'),
  'Too many messages': t('feedback.attachment.tooMany'),
}))

const form = ref<InstanceType<typeof FeedbackForm> | null>(null)

async function submit(draft: Parameters<typeof send>[0]) {
  if (await send(draft)) form.value?.reset()
}

/** Server errors are surfaced as localized text, not raw codes. */
const errorText = computed(() =>
  error.value ? t(`feedback.error.${error.value}`, t('feedback.error.failed')) : '',
)

useSeoMeta({
  title: () => t('feedback.title'),
  description: () => t('feedback.intro'),
  robots: 'noindex',
})
</script>

<template>
  <PageShell>
    <PageHeader
      :title="t('feedback.title')"
      :intro="t('feedback.intro')"
    >
      <PageTabs v-model="tab" :label="t('feedback.title')" :tabs="tabs" />
    </PageHeader>

    <FeedbackList
      v-if="tab === 'list'"
      :state="listState"
      :items="items"
      :all-href="feedbackIssuesUrl(repo)"
      @retry="load"
    />

    <!-- Hidden rather than removed, so a half-written message is kept. -->
    <div v-show="tab === 'send'" class="send">
      <p class="note">{{ t('feedback.githubNote') }}</p>

      <FeedbackForm
        ref="form"
        :kind-label="t('feedback.kindLabel')"
        :kinds="kinds"
        :title-field-label="t('feedback.fields.title')"
        :body-field-label="t('feedback.fields.body')"
        :title-placeholder="t('feedback.fields.titlePlaceholder')"
        :honeypot-label="t('feedback.fields.honeypot')"
        :attachment-label="t('feedback.attachment.attachmentLabel')"
        :attachment-alt="t('feedback.attachment.attachmentAlt')"
        :attach-label="t('feedback.attachment.attachLabel')"
        :uploading-label="t('feedback.attachment.uploadingLabel')"
        :remove-attachment-label="t('feedback.attachment.removeAttachmentLabel')"
        :attachment-error-label="t('feedback.attachment.attachmentErrorLabel')"
        :attachment-errors="attachmentErrors"
        :submit-label="t('feedback.submit')"
        :sent-label="t('feedback.sent')"
        :sent-href="sentUrl"
        :sent-link-label="t('feedback.sentLink')"
        :github-label="t('feedback.githubAction')"
        :github-repo="repo"
        :page="page"
        :version="version"
        :locale="locale"
        :busy="busy"
        :error="errorText"
        :sent="sent"
        @submit="submit"
      />

      <p class="privacy">
        <NuxtLink to="/privacy">{{ t('feedback.privacyLink') }}</NuxtLink>
        <span>{{ t('feedback.privacyNote') }}</span>
      </p>
    </div>
  </PageShell>
</template>

<style scoped>
.send {
  display: flex;
  flex-direction: column;
  gap: inherit;
}
.note {
  margin: 0;
  font-size: 0.9rem;
  opacity: 0.8;
}
.note {
  padding: 0.6rem 0.8rem;
  border-radius: var(--radius-md);
  border: 1px solid var(--border);
  background: var(--surface);
  font-size: 0.85rem;
}
.privacy {
  display: flex;
  flex-wrap: wrap;
  gap: 0.35rem;
  margin: 0;
  font-size: 0.8rem;
  opacity: 0.7;
}
</style>
