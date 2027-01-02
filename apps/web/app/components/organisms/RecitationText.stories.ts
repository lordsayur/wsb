import type { Meta, StoryObj } from '@storybook/vue3'
import { expect, fireEvent, fn, userEvent, within } from '@storybook/test'
import { RECITATION, bundledAyah } from '@wsb/data/recitation'
import { DOA } from '@wsb/data/recitation/doa'
import { toBlocks, type TextBlock } from '@wsb/data/recitation/text'
import RecitationText from './RecitationText.vue'
import { PAPER_IDS, paperStyle, type PaperChoice } from '~/utils/paper'

// specs/yasin-tahlil/spec.md — organism: text on ruled lines, on every paper.
const on = (paper: PaperChoice, own = '') => () => ({
  setup: () => ({ style: { ...paperStyle(paper, own), background: 'var(--bg)', color: 'var(--fg)', padding: '1rem', maxWidth: '390px' } }),
  template: '<div :style="style"><story /></div>',
})
const doaYasin = RECITATION[1]!.blocks
const meta: Meta<typeof RecitationText> = {
  title: 'Organisms/RecitationText',
  component: RecitationText,
  args: { blocks: doaYasin, counts: {}, onStep: fn(), onReset: fn() },
  decorators: [on('sepia')],
}
export default meta
type Story = StoryObj<typeof RecitationText>

/** The repeated sentences stay inside their paragraph. */
export const Sentence: Story = {
  play: async ({ canvasElement }) => {
    const texts = canvasElement.querySelectorAll('.ayah-text:has(.repeated)')
    await expect(texts).toHaveLength(1)
    await expect(within(texts[0] as HTMLElement).getAllByRole('button')).toHaveLength(2)
    // A counter never makes its line taller than the others.
    const line = parseFloat(getComputedStyle(texts[0]!).lineHeight)
    const lines = texts[0]!.getBoundingClientRect().height / line
    await expect(Math.abs(lines - Math.round(lines))).toBeLessThan(0.02)
  },
}
export const Passage: Story = {
  args: { blocks: RECITATION[2]!.blocks.filter(({ heading }) => heading?.surah === 112) },
  play: async ({ canvasElement }) => {
    await expect(canvasElement.querySelector('.after .inline-tasbih')).toBeVisible()
    // Tinted whole, with its basmalah, and its lines stay as wide as the others.
    await expect(canvasElement.querySelectorAll('.passage .ayah-text')).toHaveLength(2)
  },
}
const textsOf = (canvasElement: HTMLElement) => canvasElement.querySelectorAll<HTMLElement>('.repeated')
export const TapTheWords: Story = {
  args: { counts: { 'doaYasin-2.205': 3 } },
  play: async ({ canvasElement, args }) => {
    const [first, full] = textsOf(canvasElement)
    await userEvent.click(first!)
    await expect(args.onStep).toHaveBeenCalledTimes(1)
    await expect(args.onStep).toHaveBeenLastCalledWith(expect.objectContaining({ id: 'doaYasin-2.133' }), 1)
    // At its target, and words that do not repeat.
    await userEvent.click(full!)
    await userEvent.click(canvasElement.querySelector('[data-place="doaYasin-1"]')!)
    // A finger that moved, and one that stayed.
    fireEvent.pointerDown(first!, { clientX: 10, clientY: 10 })
    fireEvent.click(first!, { clientX: 10, clientY: 40 })
    fireEvent.pointerDown(first!, { clientX: 10, clientY: 10 })
    await new Promise((done) => setTimeout(done, 500))
    fireEvent.click(first!, { clientX: 10, clientY: 10 })
    await expect(args.onStep).toHaveBeenCalledTimes(1)
    // The counter itself counts once, not twice.
    await userEvent.click(within(canvasElement).getAllByRole('button')[0]!)
    await expect(args.onStep).toHaveBeenCalledTimes(2)
  },
}
export const TapThePassage: Story = {
  args: Passage.args,
  play: async ({ canvasElement, args }) => {
    for (const line of canvasElement.querySelectorAll('.passage .ayah-text')) await userEvent.click(line)
    await expect(args.onStep).toHaveBeenCalledTimes(2)
  },
}
/** No vibration, a finger and a native switch, as on an iPhone; see `ticksBySwitch`. */
function iPhone() {
  const fakes = [
    [navigator, 'vibrate', undefined],
    [navigator, 'maxTouchPoints', 5],
    [HTMLInputElement.prototype, 'switch', false],
  ] as const
  const kept = fakes.map(([on, key]) => Object.getOwnPropertyDescriptor(on, key))
  for (const [on, key, value] of fakes) Object.defineProperty(on, key, { value, configurable: true })
  return () =>
    fakes.forEach(([on, key], i) => {
      if (kept[i]) Object.defineProperty(on, key, kept[i])
      else delete (on as unknown as Record<string, unknown>)[key]
    })
}
/** The words flip a hidden switch, for its tick, only when the tap counts. */
export const TapTheWordsOnIPhone: Story = {
  args: TapTheWords.args,
  beforeEach: iPhone,
  play: async ({ canvasElement, args }) => {
    const [first, full] = textsOf(canvasElement)
    const switchOf = (words: HTMLElement) => (words as HTMLLabelElement).control as HTMLInputElement
    await expect(switchOf(first!)).toHaveAttribute('switch')
    await userEvent.click(first!)
    await expect(args.onStep).toHaveBeenCalledTimes(1)
    await expect(switchOf(first!)).toBeChecked()
    // At its target, and a finger that moved.
    await userEvent.click(full!)
    await expect(switchOf(full!)).not.toBeChecked()
    fireEvent.pointerDown(first!, { clientX: 10, clientY: 10 })
    fireEvent.click(first!, { clientX: 10, clientY: 40 })
    await expect(args.onStep).toHaveBeenCalledTimes(1)
    await expect(switchOf(first!)).toBeChecked()
  },
}
export const TapThePassageOnIPhone: Story = {
  args: Passage.args,
  beforeEach: iPhone,
  play: async ({ canvasElement, args }) => {
    const [passage] = textsOf(canvasElement)
    await expect(getComputedStyle(passage!).display).toBe('block')
    await userEvent.click(passage!.querySelector('.ayah-text')!)
    await expect(args.onStep).toHaveBeenCalledTimes(1)
    await expect((passage as HTMLLabelElement).control).toBeChecked()
  },
}
// specs/recitations/spec.md — what a reader put together.
const mine: TextBlock[] = [
  { id: 'a', title: 'Pembuka', passage: { surah: 112, from: 1, to: 4 }, titled: true, basmalah: true, repeats: [{ from: 5, to: 6, repeat: 3 }] },
  { id: 'b', title: 'Niat', text: 'Sengaja aku membaca wirid ini kerana Allah Taala.', repeat: 3 },
  { id: 'c', text: 'سُبْحَانَ ٱللَّهِ\nٱلْحَمْدُ لِلَّهِ\nMaha Suci Allah', repeats: [{ from: 3, to: 4, repeat: 33 }] },
]
export const OwnRecitation: Story = {
  args: { blocks: toBlocks(mine, bundledAyah)! },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement)
    await expect(canvas.getByRole('heading', { name: 'Pembuka' })).toBeVisible()
    await expect(canvas.getByText('Surah Al-Ikhlas · ayat 1–4')).toBeVisible()
    // Inside the surah the counter stands after its words; a titled block has it below.
    const [verse, , line] = textsOf(canvasElement)
    await expect(canvasElement.querySelectorAll('.after')).toHaveLength(1)
    await userEvent.click(verse!)
    await expect(args.onStep).toHaveBeenLastCalledWith(expect.objectContaining({ id: 'a.5', repeat: 3 }), 1)
    await userEvent.click(line!.querySelector('[data-place]')!)
    await expect(args.onStep).toHaveBeenLastCalledWith(expect.objectContaining({ id: 'c.3', repeat: 33 }), 1)
    await expect(canvasElement.querySelector('.ayah-text.other')).toHaveAttribute('dir', 'auto')
  },
}
/** A heading stands by itself, also before a block that carries on a paragraph. */
export const Headings: Story = {
  args: {
    blocks: toBlocks(
      [{ id: 'h', text: 'Pagi', section: true }, { ...mine[1]!, joined: true }, { id: 'i', text: 'دعاء', section: true }, mine[2]!],
      bundledAyah,
    )!,
  },
  play: async ({ canvasElement }) => {
    const headings = within(canvasElement).getAllByRole('heading', { level: 2 })
    await expect(headings.map((item) => item.textContent)).toEqual(['Pagi', 'دعاء'])
    await expect(canvasElement.querySelectorAll('.paragraph')).toHaveLength(4)
  },
}
export const OnePhrasePerLine: Story = { args: { blocks: DOA[0]!.blocks } }
export const SomeoneElsesNeed: Story = {
  args: { blocks: DOA[6]!.blocks },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByText(/Bagi hajat orang lain/)).toBeVisible()
  },
}
export const Papers: Story = {
  render: (args) => ({
    components: { RecitationText },
    setup: () => ({
      args,
      styles: [...PAPER_IDS.map((id) => paperStyle(id, '')), paperStyle('own', '#24405a')].map((style) => ({
        ...style,
        background: 'var(--bg)',
        color: 'var(--fg)',
        padding: '1rem',
      })),
    }),
    template: '<div v-for="(style, i) in styles" :key="i" :style="style"><RecitationText v-bind="args" /></div>',
  }),
  args: { blocks: doaYasin.slice(2, 3), counts: { 'doaYasin-2.133': 2 } },
}
