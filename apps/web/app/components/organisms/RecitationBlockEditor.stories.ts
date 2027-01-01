import type { Meta, StoryObj } from '@storybook/vue3'
import { expect, fn, userEvent, within } from '@storybook/test'
import RecitationBlockEditor from './RecitationBlockEditor.vue'

// specs/yasin-tahlil/spec.md (Editing) — organism: one piece of a text.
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
export const Words: Story = {
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement)
    await userEvent.type(canvas.getByLabelText('Teks Arab'), 'ا')
    await expect(args['onUpdate:block']).toHaveBeenLastCalledWith(expect.objectContaining({ id: 'a', repeat: 21 }))
    // Once is no repetition, so the field goes.
    const times = canvas.getByLabelText('Bilangan bacaan')
    await userEvent.clear(times)
    await userEvent.type(times, '1')
    await userEvent.tab()
    await expect(args['onUpdate:block']).toHaveBeenLastCalledWith({ id: 'a', text: 'يَا قَاضِيَ ٱلْحَاجَاتِ' })
    await userEvent.click(canvas.getByRole('button', { name: 'Alih ke atas' }))
    await expect(args.onMove).toHaveBeenCalledWith(-1)
    await userEvent.click(canvas.getByRole('button', { name: 'Tambah ayat di bawah' }))
    await expect(args.onAdd).toHaveBeenCalledWith('passage')
  },
}
/** Ayahs are chosen by number; there is no box to type them in. */
export const Verses: Story = {
  args: {
    block: { id: 'a', passage: { surah: 112, from: 2, to: 3 }, titled: true },
    sample: 'ٱللَّهُ ٱلصَّمَدُ ۞ لَمْ يَلِدْ وَلَمْ يُولَدْ',
  },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement)
    await expect(canvas.queryByRole('textbox')).toBeNull()
    await expect(canvas.getByLabelText('Dikunci')).toBeVisible()
    const change = async (label: string, value: string) => {
      const box = canvas.getByLabelText(label)
      await userEvent.clear(box)
      await userEvent.type(box, value)
      await userEvent.tab()
    }
    // Past the end of the surah stops at its last ayah.
    await change('Hingga ayat', '40')
    await expect(args['onUpdate:block']).toHaveBeenLastCalledWith(
      expect.objectContaining({ passage: { surah: 112, from: 2, to: 4 } }),
    )
    await userEvent.selectOptions(canvas.getByLabelText('Surah'), '36')
    await expect(args['onUpdate:block']).toHaveBeenLastCalledWith(
      expect.objectContaining({ passage: { surah: 36, from: 1, to: 1 } }),
    )
  },
}
export const PartOfAVerse: Story = {
  args: {
    block: { id: 'a', passage: { surah: 2, from: 286, to: 286, firstWord: 39, lastWord: 43 }, joined: true, repeat: 3 },
    sample: 'وَٱعْفُ عَنَّا وَٱغْفِرْ لَنَا وَٱرْحَمْنَآ',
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
    for (const name of ['Alih ke atas', 'Alih ke bawah', 'Padam bahagian ini']) {
      await expect(canvas.getByRole('button', { name })).toBeDisabled()
    }
  },
}
