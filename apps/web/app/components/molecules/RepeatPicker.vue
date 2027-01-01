<template>
  <div class="repeat-picker">
    <p :id="hint" class="hint" role="status">
      {{ t(pending ? 'admin.texts.pickLast' : 'admin.texts.pickFirst') }}
      <template v-if="!pending && words.some(({ ayah }) => ayah)">{{ t('admin.texts.pickNumber') }}</template>
    </p>
    <p
      ref="text"
      class="words"
      dir="auto"
      role="group"
      :aria-describedby="hint"
      :aria-label="t('admin.texts.someWords')"
      @click="onClick"
      @keydown="onKeydown"
    >
      <template v-for="(word, index) in words" :key="index"
        ><span
          role="button"
          :data-word="index + 1"
          :tabindex="index + 1 === cursor ? 0 : -1"
          :class="{ repeated: owner[index], pending: pending === index + 1 }"
          :aria-pressed="!!owner[index] || pending === index + 1"
          >{{ word.text }}</span
        ><span
          v-if="word.ayah"
          role="button"
          class="mark"
          tabindex="-1"
          :data-ayah="index + 1"
          :aria-label="t('admin.texts.wholeAyah', { ayah: word.ayah })"
          >&nbsp;﴿{{ arabic(word.ayah) }}﴾</span
        >{{ word.br ? '\n' : ' ' }}</template
      >
    </p>
    <ul v-if="repeats.length">
      <li v-for="(item, index) in repeats" :key="item.from">
        <span class="sample" dir="auto">{{ sampleOf(item) }}</span>
        <input
          type="number"
          inputmode="numeric"
          min="2"
          :max="REPEAT_MAX"
          :value="item.repeat"
          :aria-label="t('admin.texts.repeat')"
          @change="setRepeat(index, $event)"
        />
        <button type="button" :aria-label="t('admin.texts.removeRepeat')" :title="t('admin.texts.removeRepeat')" @click="drop(index)">
          <Icon name="lucide:x" aria-hidden="true" />
        </button>
      </li>
    </ul>
  </div>
</template>

<script setup lang="ts">
// specs/recitations/spec.md — molecule: choose the words that are repeated. Two taps, first
// word and last, because a phone loses a text selection as soon as a button is tapped.
import { computed, nextTick, ref, useId, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { addRepeat, type RepeatedWords } from '@wsb/core'
import { REPEAT_MAX } from '@wsb/data/recitation/text'

const props = defineProps<{
  /** `ayah` is the number of the ayah that ends with this word; after `br` comes a new line. */
  words: readonly { text: string; ayah?: number; br?: boolean }[]
  repeats: readonly RepeatedWords[]
}>()
const emit = defineEmits<{ 'update:repeats': [repeats: RepeatedWords[]] }>()

const { t } = useI18n()
const hint = useId()
const text = ref<HTMLElement | null>(null)
/** The first word tapped, counted from one; zero while there is none. */
const pending = ref(0)
/** The one word the Tab key stops at. */
const cursor = ref(1)
watch(
  () => props.words.map((word) => word.text).join(' '),
  () => {
    pending.value = 0
    cursor.value = 1
  },
)

/** By word, whether it repeats. */
const owner = computed(() => {
  const all: boolean[] = new Array(props.words.length).fill(false)
  for (const { from, to } of props.repeats) all.fill(true, from - 1, to)
  return all
})
const arabic = (value: number) => new Intl.NumberFormat('ar-u-nu-arab').format(value)
const sampleOf = ({ from, to }: RepeatedWords) =>
  props.words.slice(from - 1, to).map((word) => word.text).join(' ')

function add(a: number, b: number) {
  pending.value = 0
  emit('update:repeats', addRepeat(props.repeats, { from: Math.min(a, b), to: Math.max(a, b), repeat: 3 }))
}
function pick(word: number) {
  cursor.value = word
  if (pending.value) add(pending.value, word)
  else pending.value = word
}
/** The number stands for its whole ayah, also as the end of what was begun. */
function pickAyah(last: number) {
  let first = last
  while (first > 1 && !props.words[first - 2]!.ayah) first -= 1
  add(pending.value || first, last)
}
function onClick(event: MouseEvent) {
  const { dataset } = event.target as HTMLElement
  if (dataset.word) pick(Number(dataset.word))
  else if (dataset.ayah) pickAyah(Number(dataset.ayah))
}

function onKeydown(event: KeyboardEvent) {
  const { dataset } = event.target as HTMLElement
  if (!dataset.word) return
  if (event.key === 'Escape' && pending.value) pending.value = 0
  else if (event.key === 'Enter' || event.key === ' ') pick(Number(dataset.word))
  else {
    const rtl = getComputedStyle(text.value!).direction === 'rtl' ? -1 : 1
    const by = { ArrowRight: rtl, ArrowLeft: -rtl, ArrowDown: 1, ArrowUp: -1 }[event.key]
    if (!by) return
    cursor.value = Math.min(props.words.length, Math.max(1, cursor.value + by))
    void nextTick(() => text.value?.querySelector<HTMLElement>(`[data-word="${cursor.value}"]`)?.focus())
  }
  event.preventDefault()
}

const drop = (index: number) => emit('update:repeats', props.repeats.filter((_, i) => i !== index))
/** Anything but a count is kept for the check to refuse, not quietly changed. */
const setRepeat = (index: number, event: Event) =>
  emit(
    'update:repeats',
    props.repeats.map((item, i) =>
      i === index ? { ...item, repeat: Math.trunc(Number((event.target as HTMLInputElement).value)) } : item,
    ),
  )
</script>

<style scoped>
.repeat-picker {
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
}
.hint {
  margin: 0;
  color: var(--muted);
  font-size: var(--text-sm);
}
.words {
  max-block-size: 18rem;
  overflow-y: auto;
  margin: 0;
  padding: var(--space-3) var(--space-4);
  border: 1px solid var(--border);
  border-radius: var(--radius-md);
  background: var(--surface-2);
  font-family: 'Noto Naskh Arabic', system-ui, sans-serif;
  font-size: 1.35rem;
  /* Lines far enough apart for a finger. */
  line-height: 2.2;
  text-align: start;
  unicode-bidi: plaintext;
  white-space: pre-line;
}
.words [role='button'] {
  padding-block: var(--space-1);
  border-radius: var(--radius-sm);
  cursor: pointer;
  touch-action: manipulation;
}
.words .repeated {
  background: color-mix(in srgb, var(--accent-text) 18%, transparent);
}
.words .pending {
  background: var(--primary);
  color: var(--primary-fg);
}
.mark {
  color: var(--accent-text);
  font-size: 0.8em;
  white-space: nowrap;
}
ul {
  margin: 0;
  padding: 0;
  list-style: none;
}
li {
  display: flex;
  align-items: center;
  gap: var(--space-3);
}
.sample {
  flex: 1;
  min-inline-size: 0;
  overflow: hidden;
  font-family: 'Noto Naskh Arabic', system-ui, sans-serif;
  font-size: 1.1rem;
  line-height: 2;
  text-overflow: ellipsis;
  white-space: nowrap;
}
input {
  inline-size: 5rem;
  min-block-size: 2.75rem;
  padding: 0 var(--space-3);
  border: 1px solid var(--border);
  border-radius: var(--radius-md);
  background: var(--surface-2);
  color: var(--fg);
  font: inherit;
  font-size: 1rem;
}
li button {
  display: grid;
  place-items: center;
  inline-size: 2.75rem;
  block-size: 2.75rem;
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--muted);
  cursor: pointer;
}
</style>
