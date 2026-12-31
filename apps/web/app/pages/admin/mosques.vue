<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import type { ActivityRow, MosqueRow } from '@wsb/data/mosques'
import ActivityEditor from '~/components/organisms/ActivityEditor.vue'
import SuggestionNote from '~/components/atoms/SuggestionNote.vue'
import AdminGate from '~/components/organisms/AdminGate.vue'
import MosqueEditors from '~/components/organisms/MosqueEditors.vue'
import MosqueForm from '~/components/organisms/MosqueForm.vue'
import MosqueHours from '~/components/organisms/MosqueHours.vue'
import MosquePhotoField from '~/components/organisms/MosquePhotoField.vue'
import MosqueSuggestions from '~/components/organisms/MosqueSuggestions.vue'
import { useAdminMosques } from '~/composables/useAdminMosques'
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
const { state, email, role, signIn, signOut, loaded, busy, message, failed, today } = admin
const { mosques, suggestions, mosque, photo, editors, activities } = admin
const editor = ref<InstanceType<typeof ActivityEditor> | null>(null)

/** The suggestion under review: it fills in the form of a new mosque. */
const suggestion = computed(() => {
  const id = queryValue(route.query.suggestion)
  return suggestions.value.find((item) => item.id === id) ?? null
})
const draft = computed<MosqueRow | null>(
  () =>
    mosque.value ??
    (suggestion.value && { ...suggestion.value, lat: null, lng: null, hidden: false }),
)

const review = (id: string) => router.push({ query: { suggestion: id } })
const choose = (id: string) => router.replace({ query: id ? { mosque: id } : {} })

async function saveActivity(activity: ActivityRow, id: string | null) {
  if (await admin.saveActivity(activity, id)) editor.value?.close()
}
function removeActivity(id: string) {
  if (window.confirm(t('admin.mosques.deleteConfirm'))) void admin.removeActivity(id)
}
function removePhoto() {
  if (window.confirm(t('admin.mosques.removePhotoConfirm'))) void admin.removePhoto()
}
function removeSuggestion(id: string) {
  if (window.confirm(t('admin.mosques.deleteSuggestion'))) void admin.removeSuggestion(id)
}
/** So an admin sees at a glance what is still missing. */
const optionName = (item: MosqueRow) =>
  item.hidden
    ? t('admin.mosques.inactiveName', { name: item.name })
    : item.lat === null
      ? t('admin.mosques.noLocationName', { name: item.name })
      : item.name

async function saveMosque(row: MosqueRow) {
  const id = await admin.saveMosque(row, {
    id: mosque.value?.id,
    suggestionId: suggestion.value?.id,
  })
  if (id) await choose(id)
}

useSeoMeta({ title: () => t('mosques.title'), robots: 'noindex' })
</script>

<template>
  <div class="page">
    <header>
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
      <template v-else>
        <div class="choose">
          <label class="field">
            <span>{{ t('admin.mosques.choose') }}</span>
            <select
              :value="selected"
              @change="choose(($event.target as HTMLSelectElement).value)"
            >
              <option value="">{{ t('admin.mosques.none') }}</option>
              <option v-for="item in mosques" :key="item.id" :value="item.id">
                {{ optionName(item) }}
              </option>
              <option v-if="role === 'admin'" :value="NEW">{{ t('admin.mosques.newMosque') }}</option>
            </select>
          </label>
        </div>

        <p v-if="message" class="hint" :class="{ error: failed }" role="status">{{ message }}</p>

        <MosqueSuggestions
          v-if="!selected && !suggestion && suggestions.length"
          class="part"
          :items="suggestions"
          :busy="busy"
          @review="review"
          @remove="removeSuggestion"
        />

        <template v-if="mosque">
          <p v-if="mosque.hidden" class="hint">{{ t('admin.mosques.isInactive') }}</p>
          <ActivityEditor
            :key="mosque.id"
            ref="editor"
            :items="activities"
            :today="today"
            :busy="busy"
            @save="saveActivity"
            @remove="removeActivity"
            @call-off="admin.callOff"
          />
          <MosqueHours
            :key="`hours-${mosque.id}`"
            class="part"
            :hours="mosque"
            :busy="busy"
            @save="admin.saveHours"
          />
          <MosquePhotoField
            class="part"
            :photo="photo"
            :name="mosque.name"
            :busy="busy"
            @pick="admin.setPhoto"
            @remove="removePhoto"
          />
        </template>

        <template v-if="role === 'admin' && (draft || selected === NEW)">
          <section class="part">
            <h2>{{ t('admin.mosques.about') }}</h2>
            <SuggestionNote v-if="suggestion?.note && !mosque" class="from-reader" :note="suggestion.note" />
            <MosqueForm
              :key="selected || suggestion?.id"
              :mosque="draft"
              :adding="!mosque"
              :busy="busy"
              @save="saveMosque"
            />
          </section>
          <MosqueEditors
            v-if="mosque"
            class="part"
            :emails="editors"
            :busy="busy"
            @add="admin.addEditor"
            @remove="admin.removeEditor"
          />
        </template>
      </template>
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
.from-reader {
  margin-block-end: var(--space-4);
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
