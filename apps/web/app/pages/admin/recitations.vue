<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import { type TextContent } from '@wsb/data/recitation/text'
import SaveNotice from '~/components/molecules/SaveNotice.vue'
import AdminGate from '~/components/organisms/AdminGate.vue'
import RecitationEditor from '~/components/organisms/RecitationEditor.vue'
import RecitationTextList, { type TextState } from '~/components/organisms/RecitationTextList.vue'
import { useAdminTexts, type AdminText } from '~/composables/useAdminTexts'
import { useUnsavedGuard } from '~/composables/useUnsavedGuard'
import { queryValue } from '~/utils/query'
import { doaName } from '~/utils/recitation'
import { loadAyahs } from '~/utils/recitationAyahs'

// specs/yasin-tahlil/spec.md (Editing) — `/admin/recitations`: every text, and its editor.
definePageMeta({ layout: 'admin' })

const NEW = 'new'
const { t, locale } = useI18n()
const route = useRoute()
const router = useRouter()
const admin = useAdminTexts()
const { state, email, signIn, signOut, loaded, texts, busy, message, failed } = admin

const chosen = computed(() => queryValue(route.query.text) ?? '')
const text = computed(() => texts.value.find(({ id }) => id === chosen.value) ?? null)
const adding = computed(() => chosen.value === NEW)

const nameOf = ({ id, kind, draft, published }: AdminText) =>
  kind === 'part'
    ? t(`recitation.parts.${id}`)
    : doaName({ id, title: (draft ?? published)?.title ?? {} }, locale.value, t)
function statesOf({ kind, draft, published }: AdminText): TextState[] {
  const live: TextState | '' = published ? (published.hidden ? 'hidden' : kind === 'own' ? 'live' : 'edited') : kind === 'own' ? '' : 'booklet'
  return [...(live ? [live] : []), ...(draft ? (['draft'] as const) : [])]
}
const rowsOf = (part: boolean) =>
  texts.value
    .filter(({ kind }) => (kind === 'part') === part)
    .map((item) => ({ id: item.id, name: nameOf(item), states: statesOf(item) }))
const groups = computed(() => [
  { title: t('recitation.title'), items: rowsOf(true) },
  { title: t('doa.title'), items: rowsOf(false) },
])
const heading = computed(() =>
  adding.value ? t('admin.texts.newDoa') : text.value ? nameOf(text.value) : t('admin.texts.title'),
)

/** A new doa opens with the basmalah, as all the others do. */
const EMPTY: TextContent = { title: {}, hidden: false, blocks: [{ id: 'first', text: '', basmalah: true }] }
const fresh = ref(EMPTY)
watch(adding, (now) => {
  // Counts are kept by this id, so each new doa has its own.
  if (now) fresh.value = { ...EMPTY, blocks: [{ ...EMPTY.blocks[0]!, id: `n${Date.now().toString(36)}` }] }
}, { immediate: true })
const content = computed(() =>
  text.value ? (text.value.draft ?? text.value.published ?? text.value.booklet ?? EMPTY) : fresh.value,
)

// --- The list, and back to it ---

const { clear: allSaved } = useUnsavedGuard((to, from) => to.query.text !== from.query.text)
const title = ref<HTMLElement | null>(null)
const page = ref<HTMLElement | null>(null)
let left = { top: 0, id: '' }
const scroller = () => page.value?.closest('.content')

function open(id: string) {
  left = { top: scroller()?.scrollTop ?? 0, id }
  void router.push({ query: { text: id } })
}
function toList() {
  if (window.history.state?.back === route.path) router.back()
  else void router.push({ query: {} })
}
watch(chosen, async (now, before) => {
  // Someone else may have changed it, which a refused save has just told.
  if (failed.value) void admin.load()
  // A new doa got its address; nothing else has changed.
  if (before === NEW && now) return
  admin.clearMessage()
  await nextTick()
  if (now) {
    scroller()?.scrollTo(0, 0)
    title.value?.focus({ preventScroll: true })
    return
  }
  scroller()?.scrollTo(0, left.top)
  page.value?.querySelector<HTMLElement>(`[data-text="${left.id}"]`)?.focus({ preventScroll: true })
})
watch(state, (now) => {
  if (now === 'ready' && !loaded.value) void admin.load()
}, { immediate: true })

// --- Changes ---

async function save(value: TextContent): Promise<string | null> {
  const id = await admin.save(text.value?.id ?? null, value)
  if (!id) return null
  allSaved()
  // From here on it is that doa, so that a second save does not make another.
  if (adding.value) await router.replace({ query: { text: id } })
  return id
}
async function publish(value: TextContent | null) {
  const id = value ? await save(value) : text.value!.id
  if (id) await admin.publish(id)
}
async function discard() {
  const old = text.value
  if (!old || !window.confirm(t('admin.texts.discardConfirm'))) return
  const done = await admin.discard(old.id)
  if (!done) return
  allSaved()
  // An own doa that was never published was only its draft.
  if (old.kind === 'own' && !old.published) toList()
}
async function remove() {
  if (!text.value || !window.confirm(t('admin.texts.deleteConfirm', { name: heading.value }))) return
  if (!(await admin.remove(text.value.id))) return
  allSaved()
  toList()
}

useSeoMeta({ title: () => t('admin.texts.title'), robots: 'noindex' })
</script>

<template>
  <div ref="page" class="page">
    <AdminGate
      :state="state"
      :email="email"
      :loading-text="t('state.loading')"
      :sign-in-hint="t('admin.texts.signInHint')"
      :sign-in-label="t('admin.signIn')"
      :forbidden-text="t('admin.forbidden')"
      :sign-out-label="t('admin.signOut')"
      @sign-in="signIn"
      @sign-out="signOut"
    >
      <p v-if="!loaded && failed" class="error" role="alert">{{ message }}</p>
      <p v-else-if="!loaded" role="status">{{ t('state.loading') }}</p>

      <template v-else-if="text || adding">
        <header class="top">
          <button type="button" class="link" @click="toList">
            <Icon name="lucide:chevron-left" class="back" aria-hidden="true" />
            {{ t('admin.texts.all') }}
          </button>
          <h1 ref="title" tabindex="-1">{{ heading }}</h1>
          <p v-if="text" class="hint">{{ statesOf(text).map((item) => t(`admin.texts.state.${item}`)).join(' · ') }}</p>
        </header>
        <RecitationEditor
          :key="chosen"
          :kind="text?.kind ?? 'own'"
          :content="content"
          :booklet="text?.booklet ?? null"
          :has-draft="!!text?.draft"
          :removable="text?.kind === 'own'"
          :busy="busy"
          :load-ayahs="loadAyahs"
          @save="save"
          @publish="publish"
          @discard="discard"
          @remove="remove"
        />
      </template>

      <template v-else>
        <header class="top">
          <h1>{{ t('admin.texts.title') }}</h1>
          <p class="hint">{{ t('admin.texts.intro') }}</p>
        </header>
        <RecitationTextList v-for="group in groups" :key="group.title" v-bind="group" @open="open" />
        <div class="actions">
          <button type="button" class="button main" @click="open(NEW)">{{ t('admin.texts.newDoa') }}</button>
        </div>
      </template>
      <SaveNotice v-if="loaded" :message="message" :failed="failed" @close="admin.clearMessage" />
    </AdminGate>
  </div>
</template>

<style scoped src="../../assets/css/form.css" />
<style scoped>
.page {
  display: flex;
  flex-direction: column;
  gap: var(--space-5);
  max-inline-size: 42rem;
}
.top {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: var(--space-1);
}
h1 {
  margin: 0;
  font-size: var(--text-2xl);
  overflow-wrap: anywhere;
}
h1:focus {
  outline: none;
}
.link {
  display: inline-flex;
  align-items: center;
  gap: var(--space-1);
  min-block-size: 2.75rem;
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--accent-text);
  font: inherit;
  font-size: var(--text-sm);
  font-weight: 600;
  cursor: pointer;
}
[dir='rtl'] .back {
  transform: scaleX(-1);
}
</style>
