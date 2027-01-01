<template>
  <div class="recitation-text">
    <div v-for="group in paragraphs(blocks)" :key="group[0]!.id" class="paragraph">
      <h3 v-if="group[0]!.heading">{{ headingOf(group[0]!.heading) }}</h3>
      <p v-if="group[0]!.note" class="for">{{ t(`recitation.${group[0]!.note}`) }}</p>
      <div :class="{ repeated: isPassage(group), passage: isPassage(group) }" v-on="isPassage(group) ? taps(group[0]!) : {}">
        <AyahText v-if="group[0]!.basmalah" class="ruled centred" :text="basmalah" />
        <AyahText class="ruled" :class="{ centred: alone(group) }">
          <template v-for="block in group" :key="block.id">
            <!-- Each `data-place` is somewhere the reader can come back to. -->
            <span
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
              <span v-else :data-place="block.id">{{ block.text }}</span></span
            ><template v-if="inSentence(block)"
              >&nbsp;<InlineTasbih
                :target="block.repeat!"
                :count="countOf(block)"
                @step="emit('step', block, $event)"
                @reset="emit('reset', block)"
            /></template>
            {{ ' ' }}
          </template>
        </AyahText>
      </div>

      <p v-for="block in group.filter((item) => item.repeat && !inSentence(item))" :key="block.id" class="after">
        <InlineTasbih
          :target="block.repeat!"
          :count="countOf(block)"
          @step="emit('step', block, $event)"
          @reset="emit('reset', block)"
        />
      </p>
    </div>
  </div>
</template>

<script setup lang="ts">
// specs/yasin-tahlil/spec.md — organism: Arabic text by paragraph, on ruled lines. A
// repeated sentence has its counter after its last word; a repeated passage below it. A tap
// on the words counts too; the counter is what a keyboard and a screen reader use.
import { useI18n } from 'vue-i18n'
import { paragraphs, repeatDone, type RecitationBlock } from '@wsb/core'
import { RECITATION_VERSES } from '@wsb/data/recitation/verses'
import AyahText from '../atoms/AyahText.vue'
import InlineTasbih from '../molecules/InlineTasbih.vue'
import { HOLD_MS, SLACK } from '~/utils/press'
import { passageName } from '~/utils/recitation'

const props = defineProps<{ blocks: readonly RecitationBlock[]; counts: Readonly<Record<string, number>> }>()
const emit = defineEmits<{ step: [block: RecitationBlock, by: 1 | -1]; reset: [block: RecitationBlock] }>()

const { t, locale } = useI18n()
const basmalah = RECITATION_VERSES['1:1']
const headingOf = ({ surah, from, to }: NonNullable<RecitationBlock['heading']>) =>
  passageName(surah, from, to, locale.value)
/** An admin may have lowered the target since. */
const countOf = ({ id, repeat = 0 }: RecitationBlock) => Math.min(props.counts[id] ?? 0, repeat)
/** What has a title of its own is a passage, not a sentence. */
const inSentence = ({ repeat, heading }: RecitationBlock) => repeat !== undefined && !heading
/** A repeated passage is tinted as one panel, its basmalah included. */
const isPassage = ([first, next]: RecitationBlock[]) => !next && !!first?.repeat && !!first.heading
/** A short text on its own lines: a repeated sentence, or one line for each phrase. */
const alone = ([first, next]: RecitationBlock[]) =>
  !next && !!first && (inSentence(first) || !!first.text?.includes('\n'))
/** The marks belong to the Arabic text, so their digits do too. */
const arabic = (value: number) => new Intl.NumberFormat('ar-u-nu-arab').format(value)

// --- Tapping the words ---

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
    if (event.timeStamp - pressed.at >= HOLD_MS || moved > SLACK) return
    if (repeatDone(block.repeat!, countOf(block))) return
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
h3,
.for {
  margin: 0;
  color: var(--accent-text);
  font-size: var(--text-sm);
  font-weight: 600;
}
h3 {
  text-align: center;
}
/* One rule under each line, like a page to write on; it moves with the text's size. */
.ruled {
  background-image: linear-gradient(to top, var(--rule, var(--border)) 1px, transparent 1px);
  background-size: 100% 1lh;
  white-space: pre-line;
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
