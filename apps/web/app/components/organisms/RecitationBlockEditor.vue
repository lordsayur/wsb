<template>
  <li class="piece" :class="{ open, wrong: !!problem }" :data-piece="block.id">
    <button type="button" class="summary" :aria-expanded="open" @click="emit('toggle')">
      <span class="number">{{ number }}</span>
      <span class="what">
        <strong v-if="block.title" class="name">{{ block.title }}</strong>
        <span v-if="block.passage" :class="block.title ? 'hint' : 'name'">{{ name }}</span>
        <span v-else-if="block.section && block.text" class="section" dir="auto">{{ block.text }}</span>
        <span v-else-if="!block.text" class="hint">{{ t('admin.texts.emptyPiece') }}</span>
        <span v-if="shown" class="sample" dir="auto">{{ shown }}</span>
      </span>
      <span v-if="times" class="times">{{ times }}</span>
      <Icon name="lucide:chevron-down" class="chevron" aria-hidden="true" />
    </button>

    <div v-if="open" class="form">
      <label v-if="!block.section" class="field">
        <span>{{ t('admin.texts.blockTitle') }}</span>
        <input type="text" dir="auto" :maxlength="TITLE_MAX" :value="block.title" @input="set({ title: valueOf($event) || undefined })" />
      </label>

      <template v-if="partial">
        <p class="whole" dir="rtl" lang="ar">{{ sample || '…' }}</p>
        <p class="hint">{{ t('admin.texts.partAyah') }}</p>
      </template>
      <template v-else>
        <SegmentChoice :label="t('admin.texts.type')" :model-value="type" :options="types" @update:model-value="setType" />
        <template v-if="block.passage">
          <label class="field">
            <span>{{ t('admin.texts.surah') }}</span>
            <select :value="block.passage.surah" @change="setSurah(numberOf($event))">
              <option v-for="sura in SURAS" :key="sura.n" :value="sura.n">{{ sura.n }}. {{ passageName(sura.n, 1, sura.ayahs, locale) }}</option>
            </select>
          </label>
          <SegmentChoice :label="t('admin.texts.extent')" :model-value="extent" :options="extents" @update:model-value="setExtent" />
          <div v-if="extent === 'range'" class="pair">
            <label class="field">
              <span>{{ t('admin.texts.fromAyah') }}</span>
              <input type="number" inputmode="numeric" min="1" :max="last" :value="block.passage.from" @change="setFrom(numberOf($event), $event)" />
            </label>
            <label class="field">
              <span>{{ t('admin.texts.toAyah') }}</span>
              <input type="number" inputmode="numeric" min="1" :max="last" :value="block.passage.to" @change="setTo(numberOf($event), $event)" />
            </label>
          </div>
          <p v-if="mode !== 'words'" class="whole" dir="rtl" lang="ar">{{ sample || '…' }}</p>
        </template>
        <template v-else-if="block.section">
          <label class="field">
            <span>{{ t('admin.texts.heading') }}</span>
            <input type="text" dir="auto" :maxlength="TITLE_MAX" :value="block.text" @input="set({ text: valueOf($event) })" />
          </label>
          <p class="hint">{{ t('admin.texts.headingHint') }}</p>
        </template>
        <label v-else class="field">
          <span>{{ t('admin.texts.words') }}</span>
          <textarea
            class="arabic"
            dir="auto"
            spellcheck="false"
            autocomplete="off"
            :rows="rows"
            :value="block.text"
            @input="setText(valueOf($event))"
          />
        </label>
      </template>

      <SegmentChoice v-if="!block.section" :label="t('admin.texts.repeats')" :model-value="mode" :options="modes" @update:model-value="setMode" />
      <label v-if="mode === 'block'" class="field times-field">
        <span>{{ t('admin.texts.repeat') }}</span>
        <input type="number" inputmode="numeric" min="1" :max="REPEAT_MAX" :value="block.repeat" @change="set({ repeat: numberOf($event) })" />
      </label>
      <template v-else-if="mode === 'words'">
        <RepeatPicker
          v-if="words.length"
          :words="words"
          :repeats="block.repeats ?? []"
          @update:repeats="set({ repeats: $event })"
        />
        <p v-else class="hint">{{ block.passage ? '…' : t('admin.texts.wordsFirst') }}</p>
      </template>

      <p v-if="problem" class="error" role="alert">{{ t(`admin.texts.invalid.${problem}`) }}</p>

      <details v-if="!block.section">
        <summary>{{ t('admin.texts.more') }}</summary>
        <div class="checks">
          <label v-if="block.passage" class="check">
            <input type="checkbox" :checked="block.titled" @change="set({ titled: isOn($event) })" />
            <span>{{ t('admin.texts.titled') }}</span>
          </label>
          <label class="check">
            <input type="checkbox" :checked="block.basmalah" @change="set({ basmalah: isOn($event) })" />
            <span>{{ t('admin.texts.basmalah') }}</span>
          </label>
          <label v-if="number > 1" class="check">
            <input type="checkbox" :checked="block.joined" @change="set({ joined: isOn($event) })" />
            <span>{{ t('admin.texts.joined') }}</span>
          </label>
        </div>
        <!-- What the booklet's own texts need. -->
        <div v-if="!personal" class="pair">
          <label class="field">
            <span>{{ t('admin.texts.note') }}</span>
            <select :value="block.note ?? ''" @change="set({ note: (valueOf($event) || undefined) as TextBlock['note'] })">
              <option value="">{{ t('admin.texts.noNote') }}</option>
              <option v-for="note in NOTES" :key="note" :value="note">{{ t(`recitation.${note}`) }}</option>
            </select>
          </label>
          <label v-if="block.passage" class="field">
            <span>{{ t('admin.texts.marks') }}</span>
            <select :value="block.marks ?? ''" @change="set({ marks: (valueOf($event) || undefined) as TextBlock['marks'] })">
              <option value="">{{ t('admin.texts.markNumber') }}</option>
              <option v-for="mark in MARKS" :key="mark" :value="mark">{{ t(`admin.texts.mark.${mark}`) }}</option>
            </select>
          </label>
        </div>
      </details>

      <div class="actions">
        <button type="button" class="button square" :disabled="number === 1" :aria-label="t('admin.texts.up')" :title="t('admin.texts.up')" @click="emit('move', -1)">
          <Icon name="lucide:arrow-up" aria-hidden="true" />
        </button>
        <button type="button" class="button square" :disabled="number === total" :aria-label="t('admin.texts.down')" :title="t('admin.texts.down')" @click="emit('move', 1)">
          <Icon name="lucide:arrow-down" aria-hidden="true" />
        </button>
        <button v-if="number < total" type="button" class="button" @click="emit('add')">{{ t('admin.texts.addBelow') }}</button>
        <button type="button" class="button square danger" :disabled="total === 1" :aria-label="t('admin.texts.removePiece')" :title="t('admin.texts.removePiece')" @click="emit('remove')">
          <Icon name="lucide:trash-2" aria-hidden="true" />
        </button>
      </div>
    </div>
  </li>
</template>

<script setup lang="ts">
// specs/recitations/spec.md (Blocks) — organism: one block of a recitation, a reader's or an
// admin's, one line until it is opened. Ayahs are chosen by number; their words cannot be
// typed.
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { moveRepeats, type RecitationVerse } from '@wsb/core'
import { QURAN_INDEX } from '@wsb/data/quran/index'
import {
  MARKS,
  NOTES,
  REPEAT_MAX,
  TITLE_MAX,
  textWords,
  tidyText,
  type Passage,
  type TextBlock,
  type TextProblem,
} from '@wsb/data/recitation/text'
import RepeatPicker from '../molecules/RepeatPicker.vue'
import SegmentChoice from '../molecules/SegmentChoice.vue'
import { opensWithBasmalah, passageName, passageNote } from '~/utils/recitation'

const props = defineProps<{
  block: TextBlock
  /** Its place in the text, from one. */
  number: number
  total: number
  open?: boolean
  problem?: TextProblem
  /** Its ayahs with their words, once they are here. */
  verses?: readonly RecitationVerse[]
  /** A reader's own, without what only the booklet needs. */
  personal?: boolean
  /** May be a heading; the booklet's parts have an outline of their own. */
  headings?: boolean
}>()
const emit = defineEmits<{
  toggle: []
  'update:block': [block: TextBlock]
  move: [by: 1 | -1]
  remove: []
  add: []
}>()

const { t, locale } = useI18n()
const SURAS = QURAN_INDEX.suras
const sample = computed(() => props.verses?.map(({ text }) => text).join(' ۞ ') ?? '')
const shown = computed(() => (props.open || props.block.section ? '' : (props.block.text ?? sample.value)))
const last = computed(() => lastOf(props.block.passage?.surah ?? 1))
const lastOf = (surah: number) => SURAS[surah - 1]!.ayahs
const partial = computed(() => !!(props.block.passage?.firstWord ?? props.block.passage?.lastWord))
const name = computed(() => (props.block.passage ? passageNote(props.block.passage, locale.value, t) : ''))
const times = computed(() => {
  const all = props.block.repeats?.map(({ repeat }) => repeat) ?? (props.block.repeat ? [props.block.repeat] : [])
  return all.slice(0, 2).map((count) => `${count}×`).join(' ') + (all.length > 2 ? ' …' : '')
})
/** ponytail: about 34 letters to a line of a phone; the box scrolls and can be dragged. */
const rows = computed(() => {
  const lines = (props.block.text ?? '').split('\n')
  return Math.min(14, Math.max(2, lines.reduce((sum, line) => sum + Math.ceil((line.length || 1) / 50), 0)))
})

/** An undefined value takes the field away, as it is never kept. */
function set(change: Partial<TextBlock>) {
  put({ ...props.block, ...change })
}
function put(block: TextBlock) {
  for (const key of Object.keys(block) as (keyof TextBlock)[]) if (block[key] === undefined) delete block[key]
  emit('update:block', block)
}
const valueOf = (event: Event) => (event.target as HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement).value
const isOn = (event: Event) => (event.target as HTMLInputElement).checked || undefined
const numberOf = (event: Event) => Math.trunc(Number(valueOf(event)))

// --- Quran, free text or a heading ---

type Type = 'quran' | 'text' | 'heading'
const typeOf = ({ passage, section }: TextBlock): Type => (passage ? 'quran' : section ? 'heading' : 'text')
const type = computed(() => typeOf(props.block))
const types = computed(() => [
  { value: 'quran' as const, label: t('admin.texts.quran') },
  { value: 'text' as const, label: t('admin.texts.freeText') },
  ...(props.headings ? [{ value: 'heading' as const, label: t('admin.texts.heading') }] : []),
])
/** What the other types held, so that a look at them loses nothing. */
const held: Partial<Record<Type, TextBlock>> = {}
/** What Quran and free text have in common. */
let shared: Partial<TextBlock> = {}
function setType(to: Type) {
  const { block } = props
  const { id, title, repeat, joined, note } = block
  held[type.value] = block
  if (type.value !== 'heading') shared = { title, repeat, joined, note }
  const fresh: Record<Type, TextBlock> = {
    quran: { id, passage: { surah: 1, from: 1, to: lastOf(1) }, titled: true },
    text: { id, text: '' },
    heading: { id, text: title ?? '', section: true },
  }
  const next: TextBlock = { ...(held[to] ?? fresh[to]), ...(to === 'heading' ? {} : shared) }
  // Its repeated words came back, and a block has one or the other.
  if (next.repeats) delete next.repeat
  put(next)
}

function setText(text: string) {
  const { text: before = '', repeats } = props.block
  set({ text, ...(repeats?.length ? { repeats: moveRepeats(repeats, textWords(before), textWords(text)) } : {}) })
}

// --- Which ayahs ---

const ranged = ref(false)
const extent = computed(() => {
  const { from, to } = props.block.passage ?? { from: 1, to: 1 }
  return ranged.value || from > 1 || to < last.value ? 'range' : 'whole'
})
const extents = computed(() => [
  { value: 'whole' as const, label: t('admin.texts.wholeSurah') },
  { value: 'range' as const, label: t('admin.texts.someVerses') },
])
function setExtent(to: 'whole' | 'range') {
  ranged.value = to === 'range'
  if (to === 'whole') setPassage({ surah: props.block.passage!.surah, from: 1, to: last.value })
}

const within = (value: number) => Math.min(last.value, Math.max(1, value || 1))
/** Other ayahs have other words, so nothing among them repeats any more. */
function setPassage(passage: Passage, event?: Event, value?: number) {
  // The same value draws nothing anew, so the box would keep what was typed.
  if (event) (event.target as HTMLInputElement).value = String(value)
  const old = props.block.passage!
  if (old.surah === passage.surah && old.from === passage.from && old.to === passage.to) return
  set({
    passage,
    ...(old.surah !== passage.surah || old.from !== passage.from ? { basmalah: opensWithBasmalah(passage) } : {}),
    ...(props.block.repeats ? { repeats: [] } : {}),
  })
}
const setSurah = (surah: number) => setPassage({ surah, from: 1, to: lastOf(surah) })
function setFrom(value: number, event: Event) {
  const { surah, to } = props.block.passage!
  const from = within(value)
  setPassage({ surah, from, to: Math.max(from, to) }, event, from)
}
function setTo(value: number, event: Event) {
  const { surah, from } = props.block.passage!
  const to = Math.max(from, within(value))
  setPassage({ surah, from, to }, event, to)
}

// --- What is repeated ---

type Mode = 'once' | 'block' | 'words'
const mode = computed<Mode>(() => (props.block.repeats ? 'words' : props.block.repeat === undefined ? 'once' : 'block'))
const modes = computed(() => [
  { value: 'once' as const, label: t('admin.texts.once') },
  { value: 'block' as const, label: t('admin.texts.wholeBlock') },
  { value: 'words' as const, label: t('admin.texts.someWords') },
])
const setMode = (to: Mode) =>
  set({ repeat: to === 'block' ? 3 : undefined, repeats: to === 'words' ? [] : undefined })
const words = computed(() => {
  if (mode.value !== 'words') return []
  if (!props.block.passage) {
    return tidyText(props.block.text ?? '')
      .split('\n')
      .flatMap((line) => textWords(line).map((text, i, all) => ({ text, br: i === all.length - 1 })))
  }
  return (props.verses ?? []).flatMap(({ text, ayah, ends }) =>
    text.split(' ').map((word, i, all) => ({ text: word, ...(ends && i === all.length - 1 ? { ayah } : {}) })),
  )
})
</script>

<style scoped src="../../assets/css/form.css" />
<style scoped>
.piece {
  border: 1px solid var(--border);
  border-radius: var(--radius-md);
  background: var(--surface);
}
.piece.wrong {
  border-color: var(--danger);
}
.summary {
  display: flex;
  align-items: center;
  gap: var(--space-3);
  inline-size: 100%;
  min-block-size: 3rem;
  padding: var(--space-3) var(--space-4);
  border: 0;
  background: transparent;
  color: var(--fg);
  font: inherit;
  text-align: start;
  cursor: pointer;
}
.number {
  flex: none;
  min-inline-size: 1.5rem;
  color: var(--muted);
  font-size: var(--text-xs);
  font-variant-numeric: tabular-nums;
}
.what {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: var(--space-1);
  min-inline-size: 0;
}
.name {
  font-size: var(--text-sm);
  font-weight: 600;
  overflow-wrap: anywhere;
}
/* Stands out among the blocks it heads. */
.section {
  font-size: var(--text-lg);
  font-weight: 800;
  overflow-wrap: anywhere;
}
.sample {
  display: -webkit-box;
  overflow: hidden;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
  line-clamp: 2;
  unicode-bidi: plaintext;
  white-space: pre-line;
}
.sample,
.whole,
.field .arabic {
  font-family: 'Noto Naskh Arabic', system-ui, sans-serif;
  line-height: 2;
}
.sample {
  font-size: 1.1rem;
}
.whole {
  max-block-size: 14rem;
  overflow-y: auto;
  margin: 0;
  font-size: 1.35rem;
}
.field .arabic {
  font-size: 1.35rem;
  resize: vertical;
}
.times {
  flex: none;
  color: var(--accent-text);
  font-size: var(--text-sm);
  font-weight: 600;
}
.chevron {
  flex: none;
  color: var(--muted);
}
.open .chevron {
  rotate: 180deg;
}
.form {
  padding: 0 var(--space-4) var(--space-4);
}
.times-field {
  max-inline-size: 9rem;
}
.form summary {
  min-block-size: 2.75rem;
  align-content: center;
  color: var(--accent-text);
  font-size: var(--text-sm);
  font-weight: 600;
  cursor: pointer;
}
.checks {
  display: flex;
  flex-direction: column;
  font-size: var(--text-sm);
}
.button.square {
  inline-size: 2.75rem;
  padding: 0;
}
.button.danger {
  margin-inline-start: auto;
}
</style>
