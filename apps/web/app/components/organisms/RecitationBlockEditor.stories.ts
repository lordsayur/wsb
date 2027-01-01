import type { Meta, StoryObj } from '@storybook/vue3'
import { expect, fn, userEvent, within } from '@storybook/test'
import type { RecitationVerse } from '@wsb/core'
import { bundledAyah } from '@wsb/data/recitation'
import { ref } from 'vue'
import type { TextBlock } from '@wsb/data/recitation/text'
import RecitationBlockEditor from './RecitationBlockEditor.vue'

// specs/recitations/spec.md (Blocks) — organism: one block of a recitation.
const versesOf = (surah: number, ...ayahs: number[]): RecitationVerse[] =>
  ayahs.map((ayah) => ({ surah, ayah, text: bundledAyah(surah, ayah)!, ends: true }))
const meta: Meta<typeof RecitationBlockEditor> = {
  title: 'Organisms/RecitationBlockEditor',
  component: RecitationBlockEditor,
  args: {
    block: { id: 'a', text: 'يَا قَاضِيَ ٱلْحَاجَاتِ', repeat: 21 },
    number: 2,
    total: 5,
    open: true,
    'onUpdate:block': fn(),
    onMove: fn(),
    onRemove: fn(),
    onAdd: fn(),
    onToggle: fn(),
  },
  decorators: [() => ({ template: '<ul style="margin:0;padding:0;list-style:none"><story /></ul>' })],
}
export default meta
type Story = StoryObj<typeof RecitationBlockEditor>

export const Closed: Story = {
  args: { open: false },
  play: async ({ canvasElement, args }) => {
    const row = within(canvasElement).getByRole('button')
    await expect(row).toHaveTextContent('21×')
    await userEvent.click(row)
    await expect(args.onToggle).toHaveBeenCalled()
  },
}
export const FreeText: Story = {
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement)
    await userEvent.type(canvas.getByLabelText('Teks'), 'ا')
    await expect(args['onUpdate:block']).toHaveBeenLastCalledWith(expect.objectContaining({ id: 'a', repeat: 21 }))
    await userEvent.type(canvas.getByLabelText('Tajuk (pilihan)'), 'X')
    await expect(args['onUpdate:block']).toHaveBeenLastCalledWith(expect.objectContaining({ title: 'X' }))
    await userEvent.click(canvas.getByRole('radio', { name: 'Tidak diulang' }))
    await expect(args['onUpdate:block']).toHaveBeenLastCalledWith({ id: 'a', text: 'يَا قَاضِيَ ٱلْحَاجَاتِ' })
    await userEvent.click(canvas.getByRole('button', { name: 'Alih ke atas' }))
    await expect(args.onMove).toHaveBeenCalledWith(-1)
    await userEvent.click(canvas.getByRole('button', { name: 'Tambah blok di bawah' }))
    await expect(args.onAdd).toHaveBeenCalled()
  },
}
/** A whole surah comes with its basmalah, and nothing of the text stays behind. */
export const ToQuran: Story = {
  render: (args) => ({
    components: { RecitationBlockEditor },
    setup() {
      const block = ref<TextBlock>(args.block)
      return { args, block, keep: (next: TextBlock) => ((block.value = next), args['onUpdate:block']?.(next)) }
    },
    template: '<RecitationBlockEditor v-bind="args" :block="block" @update:block="keep" />',
  }),
  args: { block: { id: 'a', text: 'Niat' } },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement)
    await userEvent.click(canvas.getByRole('radio', { name: 'Al-Quran' }))
    await userEvent.selectOptions(canvas.getByLabelText('Surah'), '36')
    await expect(args['onUpdate:block']).toHaveBeenLastCalledWith({
      id: 'a',
      passage: { surah: 36, from: 1, to: 83 },
      titled: true,
      basmalah: true,
    })
    await expect(canvas.queryByLabelText('Dari ayat')).toBeNull()
    await userEvent.click(canvas.getByRole('radio', { name: 'Ayat tertentu' }))
    const from = canvas.getByLabelText('Dari ayat')
    await userEvent.clear(from)
    await userEvent.type(from, '58')
    await userEvent.tab()
    await expect(args['onUpdate:block']).toHaveBeenLastCalledWith({ id: 'a', passage: { surah: 36, from: 58, to: 83 }, titled: true })
    // What was typed is still there.
    await userEvent.click(canvas.getByRole('radio', { name: 'Teks bebas' }))
    await expect(canvas.getByLabelText('Teks')).toHaveValue('Niat')
  },
}
/** Only its words are kept, and what the block was comes back. */
export const ToHeading: Story = {
  ...ToQuran,
  args: { block: { id: 'a', title: 'Pagi', text: 'Niat', repeat: 3, joined: true }, headings: true },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement)
    await userEvent.click(canvas.getByRole('radio', { name: 'Tajuk utama' }))
    await expect(args['onUpdate:block']).toHaveBeenLastCalledWith({ id: 'a', text: 'Pagi', section: true })
    await expect(canvas.queryByRole('radio', { name: 'Tidak diulang' })).toBeNull()
    await userEvent.type(canvas.getByRole('textbox'), ' ini')
    await expect(args['onUpdate:block']).toHaveBeenLastCalledWith({ id: 'a', text: 'Pagi ini', section: true })
    await userEvent.click(canvas.getByRole('radio', { name: 'Teks bebas' }))
    await expect(args['onUpdate:block']).toHaveBeenLastCalledWith({ id: 'a', title: 'Pagi', text: 'Niat', repeat: 3, joined: true })
  },
}
export const ClosedHeading: Story = { args: { block: { id: 'a', text: 'Doa pagi', section: true }, open: false, headings: true } }
/** Ayahs are chosen by number; the only box to type in is the title. */
export const Verses: Story = {
  args: {
    block: { id: 'a', passage: { surah: 112, from: 2, to: 3 }, titled: true },
    verses: versesOf(112, 2, 3),
  },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement)
    await expect(canvas.getAllByRole('textbox')).toHaveLength(1)
    // Past the end of the surah stops at its last ayah.
    const to = canvas.getByLabelText('Hingga ayat')
    await userEvent.clear(to)
    await userEvent.type(to, '40')
    await userEvent.tab()
    await expect(args['onUpdate:block']).toHaveBeenLastCalledWith(
      expect.objectContaining({ passage: { surah: 112, from: 2, to: 4 } }),
    )
  },
}
export const RepeatedWords: Story = {
  args: {
    block: { id: 'a', text: 'a b c d', repeats: [{ from: 3, to: 4, repeat: 7 }] },
    personal: true,
  },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement)
    // They stay on their words while the text before them grows.
    const box = canvas.getByLabelText<HTMLTextAreaElement>('Teks')
    await userEvent.type(box, 'x ', { initialSelectionStart: 0, initialSelectionEnd: 0 })
    const moved = (args['onUpdate:block'] as ReturnType<typeof fn>).mock.calls[0]![0] as TextBlock
    await expect(moved).toMatchObject({ text: 'xa b c d', repeats: [{ from: 3, to: 4 }] })
    await expect(canvas.queryByText('Label')).toBeNull()
  },
}
export const PartOfAVerse: Story = {
  args: {
    block: { id: 'a', passage: { surah: 2, from: 286, to: 286, firstWord: 39, lastWord: 43 }, joined: true, repeat: 3 },
    verses: [{ surah: 2, ayah: 286, text: 'وَٱعْفُ عَنَّا وَٱغْفِرْ لَنَا وَٱرْحَمْنَآ', ends: false }],
  },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).queryByLabelText('Dari ayat')).toBeNull()
  },
}
export const Wrong: Story = {
  args: { block: { id: 'a', text: 'Ya Allah' }, problem: 'arabic' },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByRole('alert')).toHaveTextContent('Guna huruf Arab sahaja')
  },
}
export const OnlyOne: Story = {
  args: { number: 1, total: 1 },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    for (const name of ['Alih ke atas', 'Alih ke bawah', 'Padam blok ini']) {
      await expect(canvas.getByRole('button', { name })).toBeDisabled()
    }
  },
}
