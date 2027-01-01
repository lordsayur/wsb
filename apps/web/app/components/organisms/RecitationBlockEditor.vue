<template>
  <li class="piece" :class="{ open, wrong: !!problem }" :data-piece="block.id">
    <button type="button" class="summary" :aria-expanded="open" @click="emit('toggle')">
      <span class="number">{{ number }}</span>
      <span class="what">
        <span v-if="block.passage" class="verses">
          <Icon name="lucide:lock" :aria-label="t('admin.texts.locked')" />
          {{ name }}
        </span>
        <span v-else-if="!block.text" class="hint">{{ t('admin.texts.emptyPiece') }}</span>
        <span v-if="shown" class="sample" dir="rtl" lang="ar">{{ shown }}</span>
      </span>
      <span v-if="block.repeat" class="times">{{ block.repeat }}×</span>
      <Icon name="lucide:chevron-down" class="chevron" aria-hidden="true" />
    </button>

    <div v-if="open" class="form">
      <template v-if="block.passage">
        <p class="whole" dir="rtl" lang="ar">{{ sample || '…' }}</p>
        <p class="hint">{{ t(partial ? 'admin.texts.partAyah' : 'admin.texts.lockedHint') }}</p>
        <template v-if="!partial">
          <label class="field">
            <span>{{ t('admin.texts.surah') }}</span>
            <select :value="block.passage.surah" @change="setSurah(numberOf($event))">
              <option v-for="sura in SURAS" :key="sura.n" :value="sura.n">{{ sura.n }}. {{ passageName(sura.n, 1, sura.ayahs, locale) }}</option>
            </select>
          </label>
          <div class="pair">
            <label class="field">
              <span>{{ t('admin.texts.fromAyah') }}</span>
              <input type="number" inputmode="numeric" min="1" :max="last" :value="block.passage.from" @change="setFrom(numberOf($event), $event)" />
            </label>
            <label class="field">
              <span>{{ t('admin.texts.toAyah') }}</span>
              <input type="number" inputmode="numeric" min="1" :max="last" :value="block.passage.to" @change="setTo(numberOf($event), $event)" />
            </label>
          </div>
        </template>
      </template>
      <label v-else class="field">
        <span>{{ t('admin.texts.words') }}</span>
        <textarea
          class="arabic"
          dir="rtl"
          lang="ar"
          spellcheck="false"
          autocomplete="off"
          :rows="rows"
          :value="block.text"
          @input="set({ text: ($event.target as HTMLTextAreaElement).value })"
        />
      </label>

      <p v-if="problem" class="error" role="alert">{{ t(`admin.texts.invalid.${problem}`) }}</p>

      <div class="pair">
        <label class="field">
          <span>{{ t('admin.texts.repeat') }}</span>
          <input
            type="number"
            inputmode="numeric"
            min="1"
            :max="REPEAT_MAX"
            :value="block.repeat ?? 1"
            @change="setRepeat(numberOf($event))"
          />
        </label>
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
      <div class="checks">
        <label v-if="number > 1" class="check">
          <input type="checkbox" :checked="block.joined" @change="set({ joined: isOn($event) })" />
          <span>{{ t('admin.texts.joined') }}</span>
        </label>
        <label class="check">
          <input type="checkbox" :checked="block.basmalah" @change="set({ basmalah: isOn($event) })" />
          <span>{{ t('admin.texts.basmalah') }}</span>
        </label>
        <label v-if="block.passage" class="check">
          <input type="checkbox" :checked="block.titled" @change="set({ titled: isOn($event) })" />
          <span>{{ t('admin.texts.titled') }}</span>
        </label>
      </div>

      <div class="actions">
        <button type="button" class="button square" :disabled="number === 1" :aria-label="t('admin.texts.up')" :title="t('admin.texts.up')" @click="emit('move', -1)">
          <Icon name="lucide:arrow-up" aria-hidden="true" />
        </button>
        <button type="button" class="button square" :disabled="number === total" :aria-label="t('admin.texts.down')" :title="t('admin.texts.down')" @click="emit('move', 1)">
          <Icon name="lucide:arrow-down" aria-hidden="true" />
        </button>
        <button type="button" class="button square danger" :disabled="total === 1" :aria-label="t('admin.texts.removePiece')" :title="t('admin.texts.removePiece')" @click="emit('remove')">
          <Icon name="lucide:trash-2" aria-hidden="true" />
        </button>
      </div>
      <div class="actions">
        <button type="button" class="button" @click="emit('add', 'text')">{{ t('admin.texts.wordsBelow') }}</button>
        <button type="button" class="button" @click="emit('add', 'passage')">{{ t('admin.texts.versesBelow') }}</button>
      </div>
    </div>
  </li>
</template>

<script setup lang="ts">
// specs/yasin-tahlil/spec.md (Editing) — organism: one piece of a text, one line until it
// is opened. Ayahs are chosen by number; their words cannot be typed.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { QURAN_INDEX } from '@wsb/data/quran/index'
import { MARKS, NOTES, REPEAT_MAX, type Passage, type TextBlock, type TextProblem } from '@wsb/data/recitation/text'
import { passageName } from '~/utils/recitation'

const props = defineProps<{
  block: TextBlock
  /** Its place in the text, from one. */
  number: number
  total: number
  open?: boolean
  problem?: TextProblem
  /** The words of its ayahs, once they are here. */
  sample?: string
}>()
const emit = defineEmits<{
  toggle: []
  'update:block': [block: TextBlock]
  move: [by: 1 | -1]
  remove: []
  add: [kind: 'text' | 'passage']
}>()

const { t, locale } = useI18n()
const SURAS = QURAN_INDEX.suras
const shown = computed(() => (props.open ? '' : (props.block.text ?? props.sample ?? '')))
const last = computed(() => SURAS[(props.block.passage?.surah ?? 1) - 1]!.ayahs)
const partial = computed(() => !!(props.block.passage?.firstWord ?? props.block.passage?.lastWord))
const name = computed(() => {
  const passage = props.block.passage
  return passage ? passageName(passage.surah, passage.from, passage.to, locale.value) : ''
})
/** ponytail: about 34 letters to a line of a phone; the box scrolls and can be dragged. */
const rows = computed(() => {
  const lines = (props.block.text ?? '').split('\n')
  return Math.min(14, Math.max(2, lines.reduce((sum, line) => sum + Math.ceil((line.length || 1) / 50), 0)))
})

/** An undefined value takes the field away, as it is never kept. */
function set(change: Partial<TextBlock>) {
  const block = { ...props.block, ...change }
  for (const key of Object.keys(change) as (keyof TextBlock)[]) if (block[key] === undefined) delete block[key]
  emit('update:block', block)
}
const valueOf = (event: Event) => (event.target as HTMLSelectElement).value
const isOn = (event: Event) => (event.target as HTMLInputElement).checked || undefined
const numberOf = (event: Event) => Math.trunc(Number(valueOf(event)))
/** Anything but a count is kept for the check to refuse, not quietly changed. */
const setRepeat = (value: number) => set({ repeat: value === 1 ? undefined : value })

const within = (value: number) => Math.min(last.value, Math.max(1, value || 1))
function setPassage(passage: Passage, event?: Event, value?: number) {
  // The same value draws nothing anew, so the box would keep what was typed.
  if (event) (event.target as HTMLInputElement).value = String(value)
  set({ passage })
}
const setSurah = (surah: number) => setPassage({ surah, from: 1, to: 1 })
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
.verses {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  font-size: var(--text-sm);
  font-weight: 600;
}
.sample {
  display: -webkit-box;
  overflow: hidden;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
  line-clamp: 2;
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
