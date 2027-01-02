<template>
  <div class="recitation-text">
    <div v-for="group in paragraphs(blocks)" :key="group[0]!.id" class="paragraph">
      <h2 v-if="group[0]!.section" :data-section="group[0]!.id" tabindex="-1" dir="auto">{{ group[0]!.text }}</h2>
      <template v-else>
        <h3 v-if="nameOf(group[0]!)" dir="auto">{{ nameOf(group[0]!) }}</h3>
        <p v-if="group[0]!.heading" class="which">{{ passageNote(group[0]!.heading, locale, t, !!group[0]!.title) }}</p>
        <p v-if="group[0]!.note" class="for">{{ t(`recitation.${group[0]!.note}`) }}</p>
        <component
          :is="switched && isPassage(group) ? 'label' : 'div'"
          :for="switched && isPassage(group) ? switchId(group[0]!) : undefined"
          :class="{ repeated: isPassage(group), passage: isPassage(group) }"
          v-on="isPassage(group) ? taps(group[0]!) : {}"
        >
          <AyahText v-if="group[0]!.basmalah" class="ruled centred" :text="basmalah" />
          <AyahText class="ruled" :class="{ centred: alone(group) }" :script="scriptOf(group)">
            <template v-for="block in group" :key="block.id">
              <!-- Each `data-place` is somewhere the reader can come back to. -->
              <component
                :is="switched && block.repeat && !isPassage(group) ? 'label' : 'span'"
                :for="switched && block.repeat && !isPassage(group) ? switchId(block) : undefined"
                :class="{ repeated: block.repeat && !isPassage(group) }"
                v-on="block.repeat && !isPassage(group) ? taps(block) : {}"
              >
                <template v-if="block.verses">
                  <template v-for="verse in block.verses" :key="verse.ayah">
                    <span :data-place="`${block.id}:${verse.ayah}`">{{ verse.text }}</span
                    ><span v-if="verse.ends && !block.marks" class="mark">&nbsp;﴿{{ arabic(verse.ayah) }}﴾</span
                    >{{ block.marks === 'star' ? ' ۞ ' : ' ' }}
                  </template>
                </template>
                <span v-else :data-place="block.id"
                  ><template v-for="(line, i) in linesOf(block.text, scriptOf(group) === 'mixed')" :key="i"
                    ><span :class="{ translation: line.other }">{{ line.text }}</span></template
                  ></span
                ></component
              ><template v-if="block.repeat && !isPassage(group)"
                ><input
                  v-if="switched"
                  :id="switchId(block)"
                  v-bind="{ '^switch': '' }"
                  type="checkbox"
                  class="visually-hidden"
                  tabindex="-1"
                  aria-hidden="true"
                />&nbsp;<InlineTasbih
                  :target="block.repeat!"
                  :count="countOf(block)"
                  @step="emit('step', block, $event)"
                  @reset="emit('reset', block)"
              /></template>
              {{ ' ' }}
            </template>
          </AyahText>
        </component>
        <input
          v-if="switched && isPassage(group)"
          :id="switchId(group[0]!)"
          v-bind="{ '^switch': '' }"
          type="checkbox"
          class="visually-hidden"
          tabindex="-1"
          aria-hidden="true"
        />

        <p v-for="block in isPassage(group) ? group : []" :key="block.id" class="after">
          <InlineTasbih
            :target="block.repeat!"
            :count="countOf(block)"
            @step="emit('step', block, $event)"
            @reset="emit('reset', block)"
          />
        </p>
      </template>
    </div>
  </div>
</template>

<script setup lang="ts">
// specs/yasin-tahlil/spec.md — organism: Arabic text by paragraph, on ruled lines. A
// repeated sentence has its counter after its last word; a repeated passage below it. A tap
// on the words counts too; the counter is what a keyboard and a screen reader use.
// On an iPhone the words are the label of a hidden switch, for its tick; see `ticksBySwitch`.
import { onMounted, ref, useId } from 'vue'
import { useI18n } from 'vue-i18n'
import { paragraphs, repeatDone, type RecitationBlock } from '@wsb/core'
import { QURAN_INDEX } from '@wsb/data/quran/index'
import { RECITATION_VERSES } from '@wsb/data/recitation/verses'
import AyahText from '../atoms/AyahText.vue'
import InlineTasbih from '../molecules/InlineTasbih.vue'
import { ticksBySwitch } from '~/utils/haptics'
import { HOLD_MS, SLACK } from '~/utils/press'
import { passageName, passageNote } from '~/utils/recitation'

const props = defineProps<{ blocks: readonly RecitationBlock[]; counts: Readonly<Record<string, number>> }>()
const emit = defineEmits<{ step: [block: RecitationBlock, by: 1 | -1]; reset: [block: RecitationBlock] }>()

const { t, locale } = useI18n()
const basmalah = RECITATION_VERSES['1:1']
/** The title given to it, else the surah. */
const nameOf = ({ title, heading }: RecitationBlock) =>
  title ?? (heading && passageName(heading.surah, 1, QURAN_INDEX.suras[heading.surah - 1]!.ayahs, locale.value))
const ARABIC = /\p{Script=Arabic}/u
/** Each line with its line break; one without Arabic among Arabic ones is set smaller. */
const linesOf = (text = '', mixed: boolean) =>
  mixed
    ? text.split(/(?<=\n)/).map((line) => ({ text: line, other: !ARABIC.test(line) }))
    : [{ text, other: false }]
function scriptOf(group: RecitationBlock[]) {
  const text = group.map((block) => (block.verses ? 'ا' : block.text)).join(' ')
  const other = /(?!\p{Script=Arabic})\p{L}/u.test(text)
  return !other ? 'arabic' : ARABIC.test(text) ? 'mixed' : 'other'
}
/** An admin may have lowered the target since. */
const countOf = ({ id, repeat = 0 }: RecitationBlock) => Math.min(props.counts[id] ?? 0, repeat)
/**
 * What has a title of its own is a passage, not a sentence: tinted as one panel, its
 * basmalah included, with the counter below it.
 */
const isPassage = ([first, next]: RecitationBlock[]) =>
  !next && !!first?.repeat && !!(first.heading ?? first.title)
/** A short text on its own lines: a repeated sentence, or one line for each phrase. */
const alone = (group: RecitationBlock[]) => {
  // Repeated words split a block into pieces, `id` and `id.5`; it is still one text.
  const [id] = group[0]!.id.split('.')
  if (group.some((block) => block.id.split('.')[0] !== id)) return false
  return (group.length === 1 && !!group[0]!.repeat && !isPassage(group)) || group.some(({ text }) => text?.includes('\n'))
}
/** The marks belong to the Arabic text, so their digits do too. */
const arabic = (value: number) => new Intl.NumberFormat('ar-u-nu-arab').format(value)

// --- Tapping the words ---

const switched = ref(false)
onMounted(() => {
  switched.value = ticksBySwitch()
})
const uid = useId()
const switchId = ({ id }: RecitationBlock) => `${uid}-${id}`

let pressed = { at: 0, x: 0, y: 0 }
/** A hold is for selecting text and a moving finger scrolls, so neither counts. */
const taps = (block: RecitationBlock) => ({
  pointerdown: (event: PointerEvent) => {
    pressed = { at: event.timeStamp, x: event.clientX, y: event.clientY }
  },
  // The second of two quick taps would select a word.
  mousedown: (event: MouseEvent) => {
    if (event.detail > 1) event.preventDefault()
  },
  click: (event: MouseEvent) => {
    const moved = Math.hypot(event.clientX - pressed.x, event.clientY - pressed.y)
    const held = event.timeStamp - pressed.at >= HOLD_MS || moved > SLACK
    // What does not count must not flip the switch either.
    if (held || repeatDone(block.repeat!, countOf(block))) return event.preventDefault()
    flash(event.currentTarget as HTMLElement)
    emit('step', block, 1)
  },
})
function flash(element: HTMLElement) {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
  element.animate(
    [{ backgroundColor: 'color-mix(in srgb, var(--accent-text) 32%, transparent)' }, {}],
    { duration: 260, easing: 'ease-out' },
  )
}
</script>

<style scoped>
.recitation-text {
  display: flex;
  flex-direction: column;
  gap: var(--space-6);
}
.paragraph {
  display: flex;
  flex-direction: column;
}
h2 {
  margin: 0;
  font-size: var(--text-xl);
  font-weight: 800;
  text-align: center;
  overflow-wrap: anywhere;
}
h2:focus {
  outline: none;
}
.paragraph + .paragraph:has(> h2) {
  padding-block-start: var(--space-6);
  border-block-start: 1px solid var(--border);
}
h3,
.for {
  margin: 0;
  color: var(--accent-text);
  font-size: var(--text-sm);
  font-weight: 600;
}
h3,
.which {
  text-align: center;
}
.which {
  margin: 0;
  color: var(--muted);
  font-size: var(--text-xs);
}
.which::first-letter {
  text-transform: uppercase;
}
/* One rule under each line, like a page to write on; it moves with the text's size. */
.ruled {
  background-image: linear-gradient(to top, var(--rule, var(--border)) 1px, transparent 1px);
  background-size: 100% 1lh;
  white-space: pre-line;
}
.mixed .translation {
  font-family: system-ui, sans-serif;
  font-size: 0.65em;
}
.centred {
  text-align: center;
}
.repeated {
  border-radius: var(--radius-sm);
  background: color-mix(in srgb, var(--accent-text) 11%, transparent);
  -webkit-box-decoration-break: clone;
  box-decoration-break: clone;
  /* An iPhone sends no click to plain text without it. */
  cursor: pointer;
  touch-action: manipulation;
  -webkit-tap-highlight-color: transparent;
}
/* Room beside the words that takes none from them. */
.passage {
  /* A label on an iPhone. */
  display: block;
  --rule: color-mix(in srgb, var(--accent-text) 28%, transparent);
  margin-block-start: var(--space-2);
  margin-inline: calc(var(--space-3) * -1);
  padding-inline: var(--space-3);
}
/* The letters hang low in their line; the counter belongs beside them. */
.ruled .inline-tasbih {
  inset-block-start: calc(var(--ayah-size, 1.7rem) * 0.2);
}
.mark {
  color: var(--accent-text);
  font-size: 0.8em;
  white-space: nowrap;
}
.after {
  margin: var(--space-4) 0 0;
  text-align: center;
}
</style>
