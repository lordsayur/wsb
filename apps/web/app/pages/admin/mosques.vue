<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import type { MosqueExtras } from '~/components/organisms/MosqueForm.vue'
import type { ActivityRow, MosqueRow } from '@wsb/data/mosques'
import type { ImageChange } from '~/components/organisms/ActivityForm.vue'
import ActivityEditor from '~/components/organisms/ActivityEditor.vue'
import PageTabs from '~/components/molecules/PageTabs.vue'
import SaveNotice from '~/components/molecules/SaveNotice.vue'
import SuggestionNote from '~/components/atoms/SuggestionNote.vue'
import AdminGate from '~/components/organisms/AdminGate.vue'
import EditorRequests from '~/components/organisms/EditorRequests.vue'
import MosqueEditors from '~/components/organisms/MosqueEditors.vue'
import MosqueForm from '~/components/organisms/MosqueForm.vue'
import MosqueHours from '~/components/organisms/MosqueHours.vue'
import MosqueOwner from '~/components/organisms/MosqueOwner.vue'
import MosquePhotoField from '~/components/organisms/MosquePhotoField.vue'
import MosquePicker from '~/components/organisms/MosquePicker.vue'
import MosqueSuggestions from '~/components/organisms/MosqueSuggestions.vue'
import { useAdminMosques } from '~/composables/useAdminMosques'
import { useUnsavedGuard } from '~/composables/useUnsavedGuard'
import { copyText } from '~/utils/clipboard'
import { editorPath, GAPS, mosquePath, type Gap } from '~/utils/mosques'
import { queryValue } from '~/utils/query'

// specs/mosques/spec.md — `/admin/mosques`: a mosque's activities and photo, and
// for the main admins its details and who looks after it.
definePageMeta({ layout: 'admin' })

const NEW = 'new'

const { t } = useI18n()
const route = useRoute()
const router = useRouter()
const chosen = computed<string>(() => queryValue(route.query.mosque) ?? '')
/** The only mosque of an editor needs no choosing. */
const selected = computed<string>(() =>
  chosen.value || (role.value === 'editor' && mosques.value.length === 1 ? mosques.value[0]!.id : ''),
)
const admin = useAdminMosques(() => selected.value)
const { state, email, role, signOut, loaded, busy, message, failed, today } = admin
const { mosques, suggestions, requests, mosque, photo, editors, mayManage, activities } = admin
const editor = ref<InstanceType<typeof ActivityEditor> | null>(null)

/** The suggestion under review: it fills in the form of a new mosque. */
const suggestion = computed(() => {
  const id = queryValue(route.query.suggestion)
  return suggestions.value.find((item) => item.id === id) ?? null
})
const draft = computed(() => suggestion.value && { ...suggestion.value, hidden: false })
/** The link to its photo, which only an admin gets. */
const suggestedPhoto = ref('')
watch(
  () => (suggestion.value?.photo_path ? suggestion.value.id : ''),
  async (id) => {
    suggestedPhoto.value = ''
    const link = id && (await admin.suggestedPhoto(id))
    if (link && id === suggestion.value?.id) suggestedPhoto.value = link
  },
  { immediate: true },
)
/** For the map to pin one on. */
const others = computed(() =>
  mosques.value
    .filter(({ id }) => id !== mosque.value?.id)
    .map(({ id, name, lat, lng, hidden }) => ({
      id,
      name,
      active: !hidden,
      position: lat === null || lng === null ? null : { lat, lng },
    })),
)

// --- The list, and the way back to it as it was left ---

const PATH = route.path
const search = ref(queryValue(route.query.q) ?? '')
const show = ref<Gap | ''>(GAPS.find((gap) => gap === queryValue(route.query.show)) ?? '')
const listQuery = () => ({ q: search.value || undefined, show: show.value || undefined })
/** Something other than the list is on show. */
const opened = computed(() => !!mosque.value || !!suggestion.value || selected.value === NEW)
const onlyMosque = computed(() => role.value === 'editor' && mosques.value.length === 1)

const page = ref<HTMLElement | null>(null)
const title = ref<HTMLElement | null>(null)
const scroller = () => page.value?.closest('.content')
let left = { top: 0, id: '' }

const { clear: allSaved } = useUnsavedGuard(
  (to, from) => to.query.mosque !== from.query.mosque || to.query.suggestion !== from.query.suggestion,
)

/** The list's own address first keeps the search, so Back finds it again. */
async function open(query: { mosque?: string; suggestion?: string; tab?: string }) {
  left = { top: scroller()?.scrollTop ?? 0, id: query.mosque ?? '' }
  await router.replace({ query: listQuery() })
  await router.push({ query: { ...listQuery(), ...query } })
}
function toList() {
  const back = String(window.history.state?.back ?? '')
  // Not a second list on top of the first, or Back would lead into the mosque again.
  if (back.startsWith(PATH) && !/[?&](mosque|suggestion)=/.test(back)) router.back()
  else void router.push({ query: listQuery() })
}
watch(opened, async (now) => {
  await nextTick()
  if (now) {
    scroller()?.scrollTo(0, 0)
    title.value?.focus({ preventScroll: true })
    return
  }
  scroller()?.scrollTo(0, left.top)
  page.value?.querySelector<HTMLElement>(`[data-mosque="${left.id}"]`)?.focus({ preventScroll: true })
})

// --- The link for its editors ---

/** Only ever shown in a browser, behind the sign-in. */
const linkOf = (row: { id: string }) => window.location.origin + editorPath(row)
async function copyLink(row: { id: string }) {
  const link = linkOf(row)
  try {
    await copyText(link)
    admin.report(t('admin.mosques.linkCopied'), true)
  } catch {
    admin.report(t('admin.mosques.linkBlocked', { link }), false)
  }
}

// Google returns to the bare page, so the mosque of a link waits in this tab.
const WAITING = 'wsb.admin.mosque'
function signIn() {
  try {
    if (chosen.value) sessionStorage.setItem(WAITING, chosen.value)
    else sessionStorage.removeItem(WAITING)
  } catch {
    // No storage: they choose their mosque from the list.
  }
  return admin.signIn()
}
// Not before the session is read: until then the address holds Google's answer.
watch(
  state,
  (now) => {
    if (import.meta.server || now === 'loading') return
    try {
      const id = sessionStorage.getItem(WAITING)
      sessionStorage.removeItem(WAITING)
      if (id && !chosen.value) void router.replace({ query: { mosque: id } })
    } catch {
      // As above.
    }
  },
  { immediate: true },
)

// --- One mosque, in parts ---

const tabs = computed(() => [
  { id: 'activities', label: t('mosques.activities') },
  { id: 'details', label: t('admin.mosques.tabDetails') },
  ...(mayManage.value ? [{ id: 'editors', label: t('admin.mosques.editors') }] : []),
])
// Kept beside the address, which follows a moment later: a quick second tap counts too.
const chosenTab = ref(queryValue(route.query.tab))
watch(selected, () => (chosenTab.value = queryValue(route.query.tab)))
const tab = computed({
  get: () => tabs.value.find(({ id }) => id === chosenTab.value)?.id ?? 'activities',
  set: (id) => {
    chosenTab.value = id
    void router.replace({ query: { ...route.query, tab: id } })
  },
})
/** Who asks to manage the chosen mosque. */
const waiting = computed(() =>
  requests.value
    .filter((item) => item.mosque_id === selected.value)
    .map((item) => ({ ...item, mosque: undefined })),
)
const heading = computed(
  () => mosque.value?.name ?? suggestion.value?.name ?? t('admin.mosques.newMosque'),
)

async function saveActivity(activity: ActivityRow, id: string | null, image: ImageChange) {
  if (await admin.saveActivity(activity, id, image)) editor.value?.close()
}
function removeActivity(id: string) {
  if (window.confirm(t('admin.mosques.deleteConfirm'))) void admin.removeActivity(id)
}
function removePhoto() {
  if (window.confirm(t('admin.mosques.removePhotoConfirm'))) void admin.removePhoto()
}
function removeSuggestion(id: string) {
  const asks = suggestions.value.find((item) => item.id === id)?.request
  const question = asks ? 'admin.mosques.deleteSuggestionAsk' : 'admin.mosques.deleteSuggestion'
  if (window.confirm(t(question))) void admin.removeSuggestion(id)
}
async function approve(id: string) {
  const request = requests.value.find((item) => item.id === id)
  if (!request || !window.confirm(t('admin.mosques.approveConfirm', { name: request.name }))) return
  if (!(await admin.setImam(request.email, true, request.mosque_id!))) return
  // Their email with the link is sent from there.
  if (request.mosque_id !== selected.value) await open({ mosque: request.mosque_id!, tab: 'editors' })
}
async function openProof(id: string, index: number) {
  // At once, or the browser takes it for a pop-up; the page in it gets no hold of this one.
  const tab = window.open('', '_blank')
  if (tab) tab.opener = null
  const link = await admin.proofLink(id, index)
  if (tab && link) return tab.location.replace(link)
  tab?.close()
  admin.report(t('admin.failed'), false)
}
function decline(id: string) {
  if (window.confirm(t('admin.mosques.declineConfirm'))) void admin.removeRequest(id)
}
async function saveMosque(row: MosqueRow, extras?: MosqueExtras) {
  const asks = !!suggestion.value?.request
  const id = await admin.saveMosque(row, {
    id: mosque.value?.id,
    suggestionId: suggestion.value?.id,
  }, extras)
  // A new one takes the place of its empty form, so Back does not return to that.
  if (id && id !== mosque.value?.id) {
    allSaved()
    left.id = id
    await router.replace({ query: { ...listQuery(), mosque: id, tab: asks ? 'editors' : 'details' } })
  }
}

useSeoMeta({ title: () => t('mosques.title'), robots: 'noindex' })
</script>

<template>
  <div ref="page" class="page">
    <header v-if="!opened">
      <h1 class="heading">{{ t('mosques.title') }}</h1>
      <p class="hint">{{ t('admin.mosques.intro') }}</p>
    </header>

    <AdminGate
      :state="state"
      :email="email"
      :loading-text="t('state.loading')"
      :sign-in-hint="t('admin.mosques.signInHint')"
      :sign-in-label="t('admin.signIn')"
      :forbidden-text="t('admin.forbidden')"
      :sign-out-label="t('admin.signOut')"
      @sign-in="signIn"
      @sign-out="signOut"
    >
      <p v-if="!loaded" class="hint" role="status">{{ failed ? message : t('state.loading') }}</p>
      <template v-else-if="!opened">
        <EditorRequests
          v-if="requests.length"
          :items="requests"
          :busy="busy"
          @approve="approve"
          @decline="decline"
          @open="openProof"
        />
        <MosqueSuggestions
          v-if="suggestions.length"
          :class="{ part: requests.length }"
          :items="suggestions"
          :busy="busy"
          @review="open({ suggestion: $event })"
          @remove="removeSuggestion"
          @open="openProof"
        />
        <MosquePicker
          v-model:query="search"
          v-model:show="show"
          :class="{ part: suggestions.length || requests.length }"
          :items="mosques"
          :can-add="role === 'admin'"
          @choose="open({ mosque: $event })"
          @add="open({ mosque: NEW })"
        />
      </template>
      <template v-else>
        <header class="top">
          <button v-if="!onlyMosque" type="button" class="link" @click="toList">
            <Icon name="lucide:chevron-left" class="back" aria-hidden="true" />
            {{ t('mosques.all') }}
          </button>
          <h1 ref="title" class="heading" tabindex="-1">{{ heading }}</h1>
          <p v-if="mosque?.hidden" class="hint">{{ t('admin.mosques.isInactive') }}</p>
          <div v-if="mosque" class="links">
            <NuxtLink :to="mosquePath(mosque)" class="link">
              {{ t('admin.mosques.viewPage') }}
            </NuxtLink>
            <button type="button" class="link" @click="copyLink(mosque)">
              <Icon name="lucide:copy" aria-hidden="true" />
              {{ t('admin.mosques.copyLink') }}
            </button>
          </div>
        </header>

        <template v-if="mosque">
          <PageTabs v-model="tab" class="tabs" :label="heading" :tabs="tabs" />
          <!-- Hidden, not gone: what was typed in a part stays. -->
          <ActivityEditor
            v-show="tab === 'activities'"
            :key="mosque.id"
            ref="editor"
            :items="activities"
            :today="today"
            :busy="busy"
            @save="saveActivity"
            @remove="removeActivity"
            @call-off="admin.callOff"
          />
          <div v-show="tab === 'details'" :key="`details-${mosque.id}`" class="parts">
            <MosquePhotoField
              :photo="photo"
              :name="mosque.name"
              :busy="busy"
              @pick="admin.setPhoto"
              @remove="removePhoto"
            />
            <MosqueHours class="part" :hours="mosque" :busy="busy" @save="admin.saveHours" />
            <MosqueOwner
              class="part"
              :privately-owned="mosque.privately_owned"
              :busy="busy"
              @save="admin.saveOwner"
            />
            <section v-if="role === 'admin'" class="part">
              <h2>{{ t('admin.mosques.about') }}</h2>
              <MosqueForm :mosque="mosque" :others="others" :busy="busy" @save="saveMosque" />
            </section>
          </div>
          <EditorRequests
            v-if="waiting.length"
            v-show="tab === 'editors'"
            :items="waiting"
            :busy="busy"
            @approve="approve"
            @decline="decline"
            @open="openProof"
          />
          <MosqueEditors
            v-if="mayManage"
            v-show="tab === 'editors'"
            :key="`editors-${mosque.id}`"
            :editors="editors"
            :admin="role === 'admin'"
            :name="mosque.name"
            :link="linkOf(mosque)"
            :busy="busy"
            @add="admin.addEditor"
            @imam="admin.setImam"
            @remove="admin.removeEditor"
          />
        </template>
        <template v-else-if="role === 'admin'">
          <SuggestionNote v-if="suggestion?.note" :note="suggestion.note" />
          <MosqueForm
            :key="suggestion?.id ?? NEW"
            :mosque="draft"
            :others="others"
            adding
            :with-photo="!!suggestion?.photo_path"
            :photo="suggestedPhoto"
            :busy="busy"
            @save="saveMosque"
          />
        </template>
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
.heading {
  margin: 0;
  font-size: var(--text-2xl);
}
.heading:focus {
  outline: none;
}
.heading {
  overflow-wrap: anywhere;
}
.top {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
}
.links {
  display: flex;
  flex-wrap: wrap;
  column-gap: var(--space-5);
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
  text-underline-offset: 0.2em;
  cursor: pointer;
}
[dir='rtl'] .back {
  transform: scaleX(-1);
}
.tabs :deep(button) {
  block-size: 2.75rem;
}
.parts {
  display: flex;
  flex-direction: column;
  gap: var(--space-6);
}
.part {
  padding-block-start: var(--space-6);
  border-block-start: 1px solid var(--border);
}
h2 {
  margin: 0 0 var(--space-4);
  font-size: var(--text-xl);
}
</style>
