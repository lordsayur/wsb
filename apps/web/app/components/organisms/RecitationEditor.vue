<template>
  <div class="form">
    <div v-if="previewing" class="paper" :style="PAPER">
      <p v-if="!preview" role="status">{{ t(loadFailed ? 'admin.texts.noAyahs' : 'state.loading') }}</p>
      <RecitationText v-else :blocks="preview" :counts="{}" />
    </div>

    <template v-else>
      <label v-if="personal" class="field">
        <span>{{ t('recitations.name') }}</span>
        <input v-model="text.title.ms" type="text" dir="auto" :maxlength="TITLE_MAX" />
      </label>
      <!-- The booklet's names are seldom what is changed, so the text comes first. -->
      <details v-else-if="kind !== 'part'" :open="kind === 'own' || content.hidden">
        <summary>{{ t('admin.texts.names') }}</summary>
        <div class="names">
          <p class="hint">{{ t(kind === 'own' ? 'admin.texts.nameHint' : 'admin.texts.bookletNameHint') }}</p>
          <div class="pair">
            <label v-for="item in TEXT_LOCALES" :key="item" class="field">
              <span>{{ t(`admin.texts.locale.${item}`) }}</span>
              <input
                v-model="text.title[item]"
                type="text"
                :maxlength="TITLE_MAX"
                :dir="item === 'ar' || item === 'ms-Arab' ? 'rtl' : 'ltr'"
                :lang="item"
              />
            </label>
          </div>
          <label class="check">
            <input v-model="text.hidden" type="checkbox" />
            <span>{{ t('admin.texts.hide') }}</span>
          </label>
        </div>
      </details>

      <section class="pieces">
        <h2>{{ t('admin.texts.pieces') }}</h2>
        <p class="hint">{{ t('admin.texts.piecesHint') }}</p>
        <ol ref="list">
          <RecitationBlockEditor
            v-for="(block, index) in text.blocks"
            :key="block.id"
            :block="block"
            :number="index + 1"
            :total="text.blocks.length"
            :open="open === block.id"
            :problem="problem?.block === block.id ? problem.error : undefined"
            :verses="versesIn(block)"
            :personal="personal"
            :headings="kind !== 'part'"
            @toggle="open = open === block.id ? '' : block.id"
            @update:block="text.blocks[index] = $event"
            @move="move(index, $event)"
            @remove="remove(index)"
            @add="add(index + 1)"
          />
        </ol>
        <div class="actions">
          <button type="button" class="button" @click="add(text.blocks.length)">
            <Icon name="lucide:plus" aria-hidden="true" />
            {{ t('admin.texts.addBlock') }}
          </button>
        </div>
      </section>

      <div v-if="hasDraft || booklet || removable" class="actions rest">
        <button v-if="booklet" type="button" class="button" :disabled="busy || atBooklet" @click="restore">
          {{ t('admin.texts.restore') }}
        </button>
        <button v-if="hasDraft" type="button" class="button" :disabled="busy" @click="emit('discard')">
          {{ t('admin.texts.discard') }}
        </button>
        <button v-if="removable" type="button" class="button danger" :disabled="busy" @click="emit('remove')">
          {{ t(personal ? 'recitations.delete' : 'admin.texts.delete') }}
        </button>
      </div>
    </template>

    <p v-if="problem && !problem.block" class="error" role="alert">{{ t(personal && problem.error === 'title' ? 'recitations.nameNeeded' : `admin.texts.invalid.${problem.error}`) }}</p>
    <div class="actions stay">
      <button type="button" class="button" :aria-pressed="previewing" @click="togglePreview">
        {{ t(previewing ? 'admin.texts.edit' : 'admin.texts.preview') }}
      </button>
      <button type="button" class="button" :class="{ main: personal }" :disabled="busy || !dirty" @click="send('save')">
        {{ t(personal ? 'recitations.save' : 'admin.texts.save') }}
      </button>
      <button v-if="!personal" type="button" class="button main" :disabled="busy || (!dirty && !hasDraft)" @click="send('publish')">
        {{ t(saving ? 'admin.mosques.saving' : 'admin.texts.publish') }}
      </button>
    </div>
  </div>
</template>

<script setup lang="ts">
// specs/recitations/spec.md (Blocks) — organism: one recitation as a list of blocks, to
// change and to look at as it will be read. An admin keeps a draft and publishes it
// (specs/yasin-tahlil/spec.md, Editing); a reader simply saves.
import { computed, nextTick, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { QURAN_INDEX } from '@wsb/data/quran/index'
import { bundledAyah } from '@wsb/data/recitation'
import { newBlockId } from '@wsb/data/recitation/own'
import {
  TEXT_LOCALES,
  TITLE_MAX,
  ayahsIn,
  toBlocks,
  validateText,
  type TextBlock,
  type TextContent,
  type TextKind,
  type TextProblem,
} from '@wsb/data/recitation/text'
import RecitationBlockEditor from './RecitationBlockEditor.vue'
import RecitationText from './RecitationText.vue'
import { useAdminForm } from '~/composables/useUnsavedGuard'
import { paperStyle } from '~/utils/paper'

const props = defineProps<{
  kind: TextKind
  content: TextContent
  booklet: TextContent | null
  /** A draft is kept, so there is something to publish or to discard. */
  hasDraft?: boolean
  /** An admin's own doa that is already kept. */
  removable?: boolean
  busy?: boolean
  /** A reader's own: one name, and no draft. */
  personal?: boolean
  /** The ayahs that the bundle lacks, by `"surah:ayah"`. */
  loadAyahs: (blocks: readonly TextBlock[]) => Promise<Record<string, string>>
}>()
const emit = defineEmits<{
  save: [content: TextContent]
  /** Null when the draft that is kept is what should go out. */
  publish: [content: TextContent | null]
  discard: []
  remove: []
}>()

const { t } = useI18n()
const PAPER = { ...paperStyle('sepia', ''), '--ayah-size': '1.7rem' }

const copy = (content: TextContent): TextContent => JSON.parse(JSON.stringify(content))
/** Without the empty names that an emptied box leaves, and in one order of fields. */
const plain = ({ title, hidden, blocks }: TextContent) =>
  JSON.stringify([
    TEXT_LOCALES.map((item) => title[item]?.trim() ?? ''),
    hidden,
    blocks.map((block) => Object.entries(block).sort(([a], [b]) => a.localeCompare(b))),
  ])
const text = ref(copy(props.content))
const dirty = computed(() => plain(text.value) !== plain(props.content))
const atBooklet = computed(() => !!props.booklet && plain(text.value) === plain(props.booklet))
const { saving } = useAdminForm(() => dirty.value, () => props.busy)
// Saved, discarded or published: what is kept now is what to go on from.
watch(
  () => plain(props.content),
  () => (text.value = copy(props.content)),
)

// --- The pieces ---

const open = ref(props.content.blocks.length === 1 ? props.content.blocks[0]!.id : '')
const list = ref<HTMLElement | null>(null)
async function show(id: string) {
  open.value = id
  await nextTick()
  const piece = list.value?.querySelector<HTMLElement>(`[data-piece="${id}"]`)
  piece?.scrollIntoView({ block: 'nearest' })
  piece?.querySelector<HTMLElement>('textarea, select, .form input')?.focus({ preventScroll: true })
}
function add(at: number) {
  const id = newBlockId(Date.now())
  text.value.blocks.splice(at, 0, { id, passage: { surah: 1, from: 1, to: 7 }, titled: true })
  void show(id)
}
function move(index: number, by: 1 | -1) {
  const [piece] = text.value.blocks.splice(index, 1)
  text.value.blocks.splice(index + by, 0, piece!)
  void nextTick(() =>
    list.value?.querySelector(`[data-piece="${piece!.id}"]`)?.scrollIntoView({ block: 'nearest' }),
  )
}
function remove(index: number) {
  if (!window.confirm(t('admin.texts.removeConfirm'))) return
  text.value.blocks.splice(index, 1)
  open.value = ''
}
function restore() {
  if (!props.booklet || !window.confirm(t('admin.texts.restoreConfirm'))) return
  text.value = copy(props.booklet)
  open.value = ''
}

// --- The ayahs, whose words come from the corpus ---

const ayahs = ref<Record<string, string>>({})
const loadFailed = ref(false)
const lookup = (surah: number, ayah: number) => bundledAyah(surah, ayah) ?? ayahs.value[`${surah}:${ayah}`]
const wanted = computed(() => text.value.blocks.filter(({ passage }) => passage))
watch(
  () => ayahsIn(wanted.value).filter(({ surah, ayah }) => !lookup(surah, ayah)).length,
  async (missing) => {
    if (!missing) return
    try {
      ayahs.value = { ...ayahs.value, ...(await props.loadAyahs(wanted.value)) }
      loadFailed.value = false
    } catch {
      loadFailed.value = true
    }
  },
  { immediate: true },
)
const versesIn = (block: TextBlock) =>
  block.passage && toBlocks([{ id: block.id, passage: block.passage }], lookup)?.[0]?.verses

// --- As a reader will see it, and out it goes ---

const problem = ref<{ error: TextProblem; block?: string } | null>(null)
function checked(): TextContent | null {
  const result = validateText(text.value, props.kind, QURAN_INDEX)
  problem.value = result.ok ? null : { error: result.error, block: result.block }
  if (result.ok) return result.value
  previewing.value = false
  if (result.block) void show(result.block)
  return null
}
watch(text, () => (problem.value = null), { deep: true })

const previewing = ref(false)
const preview = computed(() => toBlocks(text.value.blocks, lookup))
function togglePreview() {
  if (previewing.value) previewing.value = false
  else if (checked()) previewing.value = true
}

function send(action: 'save' | 'publish') {
  const content = checked()
  if (!content) return
  // Tidied as it will be kept, which may leave nothing to save.
  text.value = copy(content)
  if (action === 'save') {
    if (dirty.value) emit('save', content)
    return
  }
  if (!window.confirm(t('admin.texts.publishConfirm'))) return
  saving.value = true
  emit('publish', dirty.value || !props.hasDraft ? content : null)
}
</script>

<style scoped src="../../assets/css/form.css" />
<style scoped>
.names {
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
}
summary {
  min-block-size: 2.75rem;
  align-content: center;
  cursor: pointer;
}
summary,
h2 {
  margin: 0;
  padding: 0;
  font-size: var(--text-lg);
  font-weight: 700;
}
.pieces {
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
}
ol {
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
  margin: 0;
  padding: 0;
  list-style: none;
}
.rest {
  padding-block-start: var(--space-5);
  border-block-start: 1px solid var(--border);
}
.paper {
  padding: var(--space-5) var(--space-4);
  border: 1px solid var(--border);
  border-radius: var(--radius-md);
  background: var(--bg);
  color: var(--fg);
}
</style>
